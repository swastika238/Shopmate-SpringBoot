"""Collaborative Filtering recommendation algorithm for ShopMate.

Reuses interaction weighting and event loading from ``app.algorithms.popularity``
to construct a sparse user-item interaction matrix, trains a TF-IDF weighted
item-based cosine collaborative filtering model, and handles sparse interaction
histories and cold-start users cleanly.
"""

from __future__ import annotations

from pathlib import Path
from typing import Iterable

import joblib
import numpy as np
import pandas as pd
from scipy.sparse import csr_matrix
from sklearn.preprocessing import normalize

from app.algorithms.popularity import (
    EVENTS_PATH,
    EVENT_WEIGHTS,
    calculate_event_counts,
    calculate_popularity_score,
    load_events,
    normalize_counts,
)

BASE_DIR = Path(__file__).resolve().parents[2]
MODEL_PATH = BASE_DIR / "app" / "data" / "processed" / "collaborative_model.joblib"


class CollaborativeFilteringRecommender:
    """Sparse TF-IDF Item-Based Collaborative Filtering recommender.

    Builds a sparse CSR user-item interaction matrix from implicit e-commerce
    events (``view``, ``addtocart``, ``transaction``), weights item columns
    by inverse user frequency (IDF), and computes exact cosine co-occurrence
    scores for fast personalized ranking and user fold-in.
    """

    def __init__(
        self,
        min_user_interactions: int = 2,
        min_item_interactions: int = 2,
        event_weights: dict[str, float] | None = None,
    ) -> None:
        if min_user_interactions < 1 or min_item_interactions < 1:
            raise ValueError(
                "min_user_interactions and min_item_interactions must be >= 1"
            )

        self.min_user_interactions = min_user_interactions
        self.min_item_interactions = min_item_interactions
        self.event_weights = dict(event_weights or EVENT_WEIGHTS)

        self.user_item_matrix: csr_matrix | None = None
        self.item_matrix_norm: csr_matrix | None = None
        self.item_matrix_norm_T: csr_matrix | None = None
        self.idf_weights: np.ndarray | None = None

        self.user_ids: np.ndarray = np.array([], dtype=object)
        self.item_ids: np.ndarray = np.array([], dtype=object)
        self.user_to_idx: dict[str, int] = {}
        self.item_to_idx: dict[str, int] = {}

        # Maps str(user_id) -> list[(str(item_id), float(score))] sorted desc
        self.user_histories: dict[str, list[tuple[str, float]]] = {}

        # Training-only popularity fallback computed via popularity.py helpers
        self.popular_fallback: list[tuple[str, float]] = []
        self.is_fitted: bool = False

    def get_user_seen_items(self, user_id: str | int) -> set[str]:
        """Return the set of item IDs a user has interacted with in training."""
        return {pid for pid, _ in self.user_histories.get(str(user_id), ())}

    def fit(self, events: pd.DataFrame) -> "CollaborativeFilteringRecommender":
        """Fit the collaborative filtering model on interaction events."""
        required_columns = {"visitorid", "itemid", "event"}
        missing_columns = required_columns - set(events.columns)
        if missing_columns:
            raise ValueError(f"Missing columns: {missing_columns}")

        filtered = events[events["event"].isin(self.event_weights.keys())].copy()
        if filtered.empty:
            raise ValueError("No valid interaction events found for training.")

        filtered["user_id"] = filtered["visitorid"].astype(str)
        filtered["product_id"] = filtered["itemid"].astype(str)
        filtered["weight"] = (
            filtered["event"].map(self.event_weights).astype(np.float32)
        )

        # Compute training-only popularity fallback using existing popularity.py logic
        pop_counts = calculate_event_counts(filtered)
        pop_norm = normalize_counts(pop_counts)
        pop_df = calculate_popularity_score(pop_counts, pop_norm)
        self.popular_fallback = [
            (str(row.product_id), float(row.popularity_score))
            for row in pop_df.itertuples(index=False)
        ]

        # Aggregate implicit feedback per (user, item) with log1p damping
        ui = (
            filtered.groupby(["user_id", "product_id"], as_index=False)["weight"]
            .sum()
        )
        ui["score"] = np.log1p(ui["weight"]).astype(np.float32)

        # Store full training interaction history via fast sorted-array scan
        ui_sorted = ui.sort_values(
            ["user_id", "score", "product_id"], ascending=[True, False, True]
        )
        u_arr = ui_sorted["user_id"].to_numpy()
        p_arr = ui_sorted["product_id"].to_numpy()
        s_arr = ui_sorted["score"].astype(float).to_numpy()

        self.user_histories = {}
        if len(u_arr) > 0:
            boundaries = np.flatnonzero(u_arr[1:] != u_arr[:-1]) + 1
            starts = np.concatenate(([0], boundaries))
            ends = np.concatenate((boundaries, [len(u_arr)]))
            for start, end in zip(starts, ends):
                uid = str(u_arr[start])
                self.user_histories[uid] = list(
                    zip(p_arr[start:end].tolist(), s_arr[start:end].tolist())
                )

        # Filter sparse tail when constructing the core collaborative matrix
        user_counts = ui.groupby("user_id")["product_id"].count()
        item_counts = ui.groupby("product_id")["user_id"].count()

        active_users = user_counts[
            user_counts >= self.min_user_interactions
        ].index
        active_items = item_counts[
            item_counts >= self.min_item_interactions
        ].index

        core = ui[
            ui["user_id"].isin(active_users)
            & ui["product_id"].isin(active_items)
        ]

        # Graceful fallback if dataset is very small (e.g., tiny unit tests)
        if core.empty:
            core = ui

        user_cat = pd.Categorical(core["user_id"])
        item_cat = pd.Categorical(core["product_id"])

        self.user_ids = user_cat.categories.to_numpy()
        self.item_ids = item_cat.categories.to_numpy()
        self.user_to_idx = {uid: idx for idx, uid in enumerate(self.user_ids)}
        self.item_to_idx = {iid: idx for idx, iid in enumerate(self.item_ids)}

        self.user_item_matrix = csr_matrix(
            (
                core["score"].to_numpy(dtype=np.float32),
                (user_cat.codes, item_cat.codes),
            ),
            shape=(len(self.user_ids), len(self.item_ids)),
            dtype=np.float32,
        )

        # IDF item weighting + L2 column normalization for cosine similarity
        item_df = np.asarray((self.user_item_matrix > 0).sum(axis=0)).ravel()
        n_core_users = max(self.user_item_matrix.shape[0], 1)
        self.idf_weights = np.log1p(
            n_core_users / (1.0 + item_df)
        ).astype(np.float32)

        tfidf_matrix = self.user_item_matrix.multiply(self.idf_weights)
        self.item_matrix_norm = normalize(tfidf_matrix, norm="l2", axis=0).tocsr()
        self.item_matrix_norm_T = self.item_matrix_norm.T.tocsr()

        self.is_fitted = True
        return self

    def _build_query_matrix(self, user_ids: list[str]) -> csr_matrix:
        """Build a normalized sparse query matrix for a batch of user IDs."""
        rows: list[int] = []
        cols: list[int] = []
        vals: list[float] = []

        for row_idx, uid in enumerate(user_ids):
            for pid, score in self.user_histories.get(uid, ()):
                item_idx = self.item_to_idx.get(pid)
                if item_idx is not None:
                    rows.append(row_idx)
                    cols.append(item_idx)
                    vals.append(score)

        query = csr_matrix(
            (vals, (rows, cols)),
            shape=(len(user_ids), len(self.item_ids)),
            dtype=np.float32,
        )
        weighted = query.multiply(self.idf_weights)
        return normalize(weighted, norm="l2", axis=1).tocsr()

    def recommend_scores(
        self,
        user_id: str | int,
        top_n: int = 10,
        exclude_seen: bool = True,
        fallback_to_popular: bool = True,
    ) -> list[tuple[str, float]]:
        """Generate ranked ``(product_id, score)`` recommendations for one user."""
        if top_n < 1:
            raise ValueError("top_n must be at least 1")
        if not self.is_fitted:
            raise RuntimeError("Model must be fitted before generating recommendations.")

        uid = str(user_id)
        return self.recommend_batch(
            [uid],
            top_n=top_n,
            exclude_seen=exclude_seen,
            fallback_to_popular=fallback_to_popular,
        )[uid]

    def recommend_batch(
        self,
        user_ids: Iterable[str | int],
        top_n: int = 10,
        exclude_seen: bool = True,
        fallback_to_popular: bool = True,
    ) -> dict[str, list[tuple[str, float]]]:
        """Generate ranked ``(product_id, score)`` recommendations for many users."""
        if top_n < 1:
            raise ValueError("top_n must be at least 1")
        if not self.is_fitted or self.item_matrix_norm is None or self.item_matrix_norm_T is None:
            raise RuntimeError("Model must be fitted before generating recommendations.")

        uid_list = [str(uid) for uid in user_ids]
        if not uid_list:
            return {}

        query_norm = self._build_query_matrix(uid_list)
        # Item-KNN cosine co-occurrence scores: (Q_norm @ R_norm^T) @ R_norm
        sim_scores = (query_norm @ self.item_matrix_norm_T) @ self.item_matrix_norm

        results: dict[str, list[tuple[str, float]]] = {}
        for row_idx, uid in enumerate(uid_list):
            seen = self.get_user_seen_items(uid) if exclude_seen else set()
            row = sim_scores.getrow(row_idx)
            recs: list[tuple[str, float]] = []
            added: set[str] = set()

            if row.nnz > 0:
                order = np.argsort(row.data)[::-1]
                for pos in order:
                    score = float(row.data[pos])
                    if score <= 0.0:
                        break
                    pid = str(self.item_ids[row.indices[pos]])
                    if pid in seen or pid in added:
                        continue
                    recs.append((pid, score))
                    added.add(pid)
                    if len(recs) >= top_n:
                        break

            if fallback_to_popular and len(recs) < top_n:
                had_cf_recs = bool(recs)
                for pid, pop_score in self.popular_fallback:
                    if pid in seen or pid in added:
                        continue
                    # Scale fallback below any real positive CF scores if mixed
                    recs.append((pid, pop_score * 1e-6 if had_cf_recs else pop_score))
                    added.add(pid)
                    if len(recs) >= top_n:
                        break

            results[uid] = recs

        return results

    def recommend(
        self,
        user_id: str | int,
        top_n: int = 10,
        exclude_seen: bool = True,
        fallback_to_popular: bool = True,
    ) -> pd.DataFrame:
        """Return recommendations for ``user_id`` as a structured DataFrame."""
        uid = str(user_id)
        pure_cf = self.recommend_scores(
            uid,
            top_n=top_n,
            exclude_seen=exclude_seen,
            fallback_to_popular=False,
        )
        pure_cf_ids = {pid for pid, _ in pure_cf}

        scored = self.recommend_scores(
            uid,
            top_n=top_n,
            exclude_seen=exclude_seen,
            fallback_to_popular=fallback_to_popular,
        )

        rows = [
            {
                "product_id": pid,
                "cf_score": score,
                "source": "collaborative" if pid in pure_cf_ids else "popularity_fallback",
            }
            for pid, score in scored
        ]
        return pd.DataFrame(rows, columns=["product_id", "cf_score", "source"])

    def get_matrix_stats(self) -> dict[str, int | float]:
        """Return summary statistics of the trained user-item interaction matrix."""
        if not self.is_fitted or self.user_item_matrix is None:
            return {"fitted": 0}
        n_users, n_items = self.user_item_matrix.shape
        nnz = int(self.user_item_matrix.nnz)
        total_cells = n_users * n_items
        sparsity = 1.0 - (nnz / total_cells) if total_cells > 0 else 1.0
        return {
            "core_users": int(n_users),
            "core_items": int(n_items),
            "core_interactions": nnz,
            "total_known_users": len(self.user_histories),
            "sparsity": float(sparsity),
        }

    def save(self, path: Path | str = MODEL_PATH) -> Path:
        """Persist the fitted collaborative filtering model with joblib."""
        if not self.is_fitted:
            raise RuntimeError("Cannot save an unfitted model.")
        target = Path(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(self, target, compress=1)
        return target

    @classmethod
    def load(cls, path: Path | str = MODEL_PATH) -> "CollaborativeFilteringRecommender":
        """Load a persisted collaborative filtering model."""
        model = joblib.load(Path(path))
        if not isinstance(model, cls):
            raise TypeError(f"Expected {cls.__name__}, got {type(model).__name__}")
        return model


def recommend_collaborative_products(
    user_id: str | int,
    events_path: Path | str = EVENTS_PATH,
    top_n: int = 10,
    model: CollaborativeFilteringRecommender | None = None,
    exclude_seen: bool = True,
    fallback_to_popular: bool = True,
) -> pd.DataFrame:
    """Convenience function matching the style of existing algorithm modules."""
    if model is None:
        events = load_events(events_path)
        model = CollaborativeFilteringRecommender()
        model.fit(events)

    return model.recommend(
        user_id=user_id,
        top_n=top_n,
        exclude_seen=exclude_seen,
        fallback_to_popular=fallback_to_popular,
    )


if __name__ == "__main__":
    events_df = load_events(EVENTS_PATH)
    print("Events loaded:", len(events_df))

    recommender = CollaborativeFilteringRecommender(
        min_user_interactions=2,
        min_item_interactions=2,
    )
    recommender.fit(events_df)
    stats = recommender.get_matrix_stats()
    print("Collaborative Filtering matrix stats:", stats)

    saved_path = recommender.save(MODEL_PATH)
    print("Model saved:", saved_path)

    sample_user = next(iter(recommender.user_to_idx.keys()))
    print(f"\nTOP 10 COLLABORATIVE RECOMMENDATIONS FOR USER {sample_user}")
    print(recommender.recommend(sample_user, top_n=10).to_string(index=False))

    print("\nCOLD-START FALLBACK RECOMMENDATIONS FOR NEW USER 'new_customer_9999999'")
    print(
        recommender.recommend("new_customer_9999999", top_n=5).to_string(index=False)
    )
