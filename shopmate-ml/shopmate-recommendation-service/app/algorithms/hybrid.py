"""Hybrid Recommendation Engine for ShopMate.

Combines all three recommendation approaches while reusing the existing
implementations without duplication:
1. Popularity-Based Filtering (``app.algorithms.popularity``)
2. Content-Based Filtering (``app.algorithms.content_based``)
3. Collaborative Filtering (``app.algorithms.collaborative``)
"""

from __future__ import annotations

from pathlib import Path
from typing import Iterable

import numpy as np
import pandas as pd

from app.algorithms.collaborative import CollaborativeFilteringRecommender
from app.algorithms.content_based import (
    CATEGORIES_PATH,
    load_product_categories,
    recommend_similar_products,
)
from app.algorithms.popularity import (
    EVENTS_PATH,
    EVENT_WEIGHTS,
    calculate_event_counts,
    calculate_popularity_score,
    load_events,
    normalize_counts,
)

DEFAULT_HYBRID_WEIGHTS: dict[str, float] = {
    "collaborative": 0.60,
    "content_based": 0.25,
    "popularity": 0.15,
}


def min_max_normalize_scores(score_map: dict[str, float]) -> dict[str, float]:
    """Normalize a dictionary of candidate scores to the [0.0, 1.0] range."""
    if not score_map:
        return {}

    values = list(score_map.values())
    min_val = min(values)
    max_val = max(values)

    if max_val == min_val:
        fill_value = 1.0 if max_val > 0.0 else 0.0
        return {pid: fill_value for pid in score_map}

    span = max_val - min_val
    return {pid: (val - min_val) / span for pid, val in score_map.items()}


class ContentBasedUserRecommender:
    """User-level adapter around ``app.algorithms.content_based.recommend_similar_products``.

    Aggregates item-to-item category recommendations from ``content_based.py``
    across a customer's weighted interaction history.
    """

    def __init__(
        self,
        max_seed_items: int = 5,
        per_seed_candidates: int = 20,
    ) -> None:
        if max_seed_items < 1 or per_seed_candidates < 1:
            raise ValueError("max_seed_items and per_seed_candidates must be >= 1")

        self.max_seed_items = max_seed_items
        self.per_seed_candidates = per_seed_candidates

        self.product_categories: pd.DataFrame | None = None
        self.item_to_category: dict[str, str] = {}
        self.category_slices: dict[str, pd.DataFrame] = {}
        self.user_histories: dict[str, list[tuple[str, float]]] = {}
        self.is_fitted: bool = False

    def fit(
        self,
        events: pd.DataFrame,
        product_categories: pd.DataFrame | None = None,
    ) -> "ContentBasedUserRecommender":
        """Index category slices and build user interaction profiles from events."""
        if product_categories is None:
            product_categories = load_product_categories()

        cats = product_categories.copy()
        cats["product_id"] = cats["product_id"].astype(str)
        cats["category_id"] = cats["category_id"].astype(str)

        self.product_categories = cats
        self.item_to_category = dict(zip(cats["product_id"], cats["category_id"]))
        # Passing the exact category slice into recommend_similar_products
        # returns identical items to passing the full DataFrame, at ~200x speed.
        self.category_slices = {
            cat_id: group.reset_index(drop=True)
            for cat_id, group in cats.groupby("category_id", sort=False)
        }

        filtered = events[events["event"].isin(EVENT_WEIGHTS.keys())].copy()
        if filtered.empty:
            self.user_histories = {}
            self.is_fitted = True
            return self

        filtered["user_id"] = filtered["visitorid"].astype(str)
        filtered["product_id"] = filtered["itemid"].astype(str)
        filtered["weight"] = filtered["event"].map(EVENT_WEIGHTS).astype(float)

        ui = (
            filtered.groupby(["user_id", "product_id"], as_index=False)["weight"]
            .sum()
            .sort_values(["user_id", "weight", "product_id"], ascending=[True, False, True])
        )

        u_arr = ui["user_id"].to_numpy()
        p_arr = ui["product_id"].to_numpy()
        w_arr = ui["weight"].to_numpy()

        self.user_histories = {}
        if len(u_arr) > 0:
            boundaries = np.flatnonzero(u_arr[1:] != u_arr[:-1]) + 1
            starts = np.concatenate(([0], boundaries))
            ends = np.concatenate((boundaries, [len(u_arr)]))
            for start, end in zip(starts, ends):
                uid = str(u_arr[start])
                self.user_histories[uid] = list(
                    zip(p_arr[start:end].tolist(), w_arr[start:end].tolist())
                )

        self.is_fitted = True
        return self

    def recommend_scores(
        self,
        user_id: str | int,
        top_n: int = 10,
        exclude_seen: bool = True,
    ) -> list[tuple[str, float]]:
        """Recommend products for ``user_id`` using ``recommend_similar_products``."""
        if top_n < 1:
            raise ValueError("top_n must be at least 1")
        if not self.is_fitted:
            raise RuntimeError("ContentBasedUserRecommender must be fitted first.")

        uid = str(user_id)
        history = self.user_histories.get(uid, [])
        if not history:
            return []

        seen = {pid for pid, _ in history} if exclude_seen else set()
        candidate_scores: dict[str, float] = {}

        for seed_pid, weight in history[: self.max_seed_items]:
            cat_id = self.item_to_category.get(seed_pid)
            if cat_id is None:
                continue
            cat_slice = self.category_slices.get(cat_id)
            if cat_slice is None or len(cat_slice) <= 1:
                continue

            similar_ids = recommend_similar_products(
                product_id=seed_pid,
                product_categories=cat_slice,
                top_n=self.per_seed_candidates,
            )
            for rank, sim_pid in enumerate(similar_ids):
                if sim_pid in seen:
                    continue
                candidate_scores[sim_pid] = (
                    candidate_scores.get(sim_pid, 0.0) + weight / (rank + 1.0)
                )

        ranked = sorted(
            candidate_scores.items(),
            key=lambda item: (-item[1], item[0]),
        )
        return ranked[:top_n]

    def recommend(
        self,
        user_id: str | int,
        top_n: int = 10,
        exclude_seen: bool = True,
    ) -> pd.DataFrame:
        """Return scored content-based recommendations as a DataFrame."""
        scored = self.recommend_scores(
            user_id=user_id,
            top_n=top_n,
            exclude_seen=exclude_seen,
        )
        return pd.DataFrame(
            [{"product_id": pid, "cb_score": score} for pid, score in scored],
            columns=["product_id", "cb_score"],
        )


class HybridRecommender:
    """Hybrid e-commerce recommender combining Popularity, Content-Based, and CF."""

    def __init__(
        self,
        weights: dict[str, float] | None = None,
        min_history_for_personalization: int = 1,
        candidate_pool_size: int = 50,
        min_user_interactions: int = 2,
        min_item_interactions: int = 2,
        max_cb_seed_items: int = 5,
        per_seed_cb_candidates: int = 20,
    ) -> None:
        if min_history_for_personalization < 1:
            raise ValueError("min_history_for_personalization must be >= 1")
        if candidate_pool_size < 1:
            raise ValueError("candidate_pool_size must be >= 1")

        self.weights = self._validate_and_normalize_weights(
            weights or DEFAULT_HYBRID_WEIGHTS
        )
        self.min_history_for_personalization = min_history_for_personalization
        self.candidate_pool_size = candidate_pool_size

        self.collaborative_model = CollaborativeFilteringRecommender(
            min_user_interactions=min_user_interactions,
            min_item_interactions=min_item_interactions,
        )
        self.content_based_model = ContentBasedUserRecommender(
            max_seed_items=max_cb_seed_items,
            per_seed_candidates=per_seed_cb_candidates,
        )

        self.popularity_ranking: list[tuple[str, float]] = []
        self.popularity_score_map: dict[str, float] = {}
        self.is_fitted: bool = False

    @staticmethod
    def _validate_and_normalize_weights(
        weights: dict[str, float],
    ) -> dict[str, float]:
        allowed_keys = {"collaborative", "content_based", "popularity"}
        unknown = set(weights.keys()) - allowed_keys
        if unknown:
            raise ValueError(f"Unknown weight keys: {unknown}")

        normalized = {key: float(weights.get(key, 0.0)) for key in allowed_keys}
        if any(val < 0.0 for val in normalized.values()):
            raise ValueError("All hybrid weights must be non-negative.")

        total = sum(normalized.values())
        if total <= 0.0:
            raise ValueError("At least one hybrid weight must be positive.")

        return {key: val / total for key, val in normalized.items()}

    def set_weights(self, weights: dict[str, float]) -> None:
        """Update and normalize algorithm blending weights."""
        self.weights = self._validate_and_normalize_weights(weights)

    def fit(
        self,
        events: pd.DataFrame,
        product_categories: pd.DataFrame | None = None,
        collaborative_model: CollaborativeFilteringRecommender | None = None,
    ) -> "HybridRecommender":
        """Fit Popularity, Content-Based, and Collaborative Filtering components."""
        # 1. Popularity-Based component (reusing popularity.py functions)
        pop_counts = calculate_event_counts(events)
        pop_norm = normalize_counts(pop_counts)
        pop_df = calculate_popularity_score(pop_counts, pop_norm)

        self.popularity_ranking = [
            (str(row.product_id), float(row.popularity_score))
            for row in pop_df.itertuples(index=False)
        ]
        self.popularity_score_map = dict(self.popularity_ranking)

        # 2. Content-Based component (reusing content_based.py functions)
        self.content_based_model.fit(events, product_categories=product_categories)

        # 3. Collaborative Filtering component
        if collaborative_model is not None:
            self.collaborative_model = collaborative_model
        else:
            self.collaborative_model.fit(events)

        self.is_fitted = True
        return self

    def _merge_user_candidates(
        self,
        uid: str,
        cf_candidates: list[tuple[str, float]],
        cb_candidates: list[tuple[str, float]],
        top_n: int,
        exclude_seen: bool,
    ) -> tuple[list[dict], bool]:
        """Normalize, combine, deduplicate, and rank candidates for one user."""
        user_seen = self.collaborative_model.get_user_seen_items(uid)
        seen = user_seen if exclude_seen else set()
        history_len = len(user_seen)

        cf_raw = {pid: score for pid, score in cf_candidates if pid not in seen}
        cb_raw = {pid: score for pid, score in cb_candidates if pid not in seen}

        has_sufficient_history = history_len >= self.min_history_for_personalization
        has_personalized_signal = bool(cf_raw or cb_raw)

        # Fallback to Popularity when user history or personalized signals are absent
        if not has_sufficient_history or not has_personalized_signal:
            pop_candidates: dict[str, float] = {}
            for pid, pop_score in self.popularity_ranking:
                if pid in seen:
                    continue
                pop_candidates[pid] = pop_score
                if len(pop_candidates) >= top_n:
                    break

            rows = [
                {
                    "product_id": pid,
                    "hybrid_score": float(pop_candidates[pid]),
                    "collaborative_score": 0.0,
                    "content_based_score": 0.0,
                    "popularity_score": float(pop_candidates[pid]),
                    "sources": "popularity_fallback",
                    "fallback_used": True,
                }
                for pid in pop_candidates
            ]
            rows.sort(key=lambda r: (-r["hybrid_score"], r["product_id"]))
            return rows[:top_n], True

        # Build Popularity candidate pool (unseen items)
        pop_raw: dict[str, float] = {}
        for pid, pop_score in self.popularity_ranking:
            if pid in seen:
                continue
            pop_raw[pid] = pop_score
            if len(pop_raw) >= self.candidate_pool_size:
                break

        # Also score CF/CB candidates on Popularity so popular personalized items get boosted
        all_candidate_ids = set(cf_raw.keys()) | set(cb_raw.keys()) | set(pop_raw.keys())
        for pid in all_candidate_ids:
            if pid not in pop_raw and pid in self.popularity_score_map:
                pop_raw[pid] = self.popularity_score_map[pid]

        cf_norm = min_max_normalize_scores(cf_raw)
        cb_norm = min_max_normalize_scores(cb_raw)
        pop_norm = min_max_normalize_scores(pop_raw)

        w_cf = self.weights["collaborative"]
        w_cb = self.weights["content_based"]
        w_pop = self.weights["popularity"]

        merged_rows: list[dict] = []
        for pid in all_candidate_ids:
            if pid in seen:
                continue
            s_cf = cf_norm.get(pid, 0.0)
            s_cb = cb_norm.get(pid, 0.0)
            s_pop = pop_norm.get(pid, 0.0)

            hybrid_score = w_cf * s_cf + w_cb * s_cb + w_pop * s_pop
            sources = []
            if pid in cf_norm:
                sources.append("collaborative")
            if pid in cb_norm:
                sources.append("content_based")
            if pid in pop_norm:
                sources.append("popularity")

            merged_rows.append(
                {
                    "product_id": pid,
                    "hybrid_score": float(hybrid_score),
                    "collaborative_score": float(s_cf),
                    "content_based_score": float(s_cb),
                    "popularity_score": float(s_pop),
                    "sources": ",".join(sources),
                    "fallback_used": False,
                }
            )

        merged_rows.sort(
            key=lambda r: (
                -r["hybrid_score"],
                -r["collaborative_score"],
                -r["content_based_score"],
                -r["popularity_score"],
                r["product_id"],
            )
        )
        return merged_rows[:top_n], False

    def recommend(
        self,
        user_id: str | int,
        top_n: int = 10,
        exclude_seen: bool = True,
    ) -> pd.DataFrame:
        """Generate ranked hybrid recommendations for a single customer ID."""
        if top_n < 1:
            raise ValueError("top_n must be at least 1")
        if not self.is_fitted:
            raise RuntimeError("HybridRecommender must be fitted before recommending.")

        uid = str(user_id)
        pool_n = max(top_n, self.candidate_pool_size)

        cf_candidates = self.collaborative_model.recommend_scores(
            uid,
            top_n=pool_n,
            exclude_seen=exclude_seen,
            fallback_to_popular=False,
        )
        cb_candidates = self.content_based_model.recommend_scores(
            uid,
            top_n=pool_n,
            exclude_seen=exclude_seen,
        )

        rows, _ = self._merge_user_candidates(
            uid=uid,
            cf_candidates=cf_candidates,
            cb_candidates=cb_candidates,
            top_n=top_n,
            exclude_seen=exclude_seen,
        )
        return pd.DataFrame(
            rows,
            columns=[
                "product_id",
                "hybrid_score",
                "collaborative_score",
                "content_based_score",
                "popularity_score",
                "sources",
                "fallback_used",
            ],
        )

    def recommend_scores(
        self,
        user_id: str | int,
        top_n: int = 10,
        exclude_seen: bool = True,
    ) -> list[tuple[str, float]]:
        """Return ``(product_id, hybrid_score)`` pairs for one user."""
        df = self.recommend(user_id=user_id, top_n=top_n, exclude_seen=exclude_seen)
        return list(zip(df["product_id"].tolist(), df["hybrid_score"].tolist()))

    def recommend_batch(
        self,
        user_ids: Iterable[str | int],
        top_n: int = 10,
        exclude_seen: bool = True,
    ) -> dict[str, list[tuple[str, float]]]:
        """Generate hybrid recommendations efficiently for a batch of users."""
        if top_n < 1:
            raise ValueError("top_n must be at least 1")
        if not self.is_fitted:
            raise RuntimeError("HybridRecommender must be fitted before recommending.")

        uid_list = [str(uid) for uid in user_ids]
        if not uid_list:
            return {}

        pool_n = max(top_n, self.candidate_pool_size)
        cf_batch = self.collaborative_model.recommend_batch(
            uid_list,
            top_n=pool_n,
            exclude_seen=exclude_seen,
            fallback_to_popular=False,
        )

        results: dict[str, list[tuple[str, float]]] = {}
        for uid in uid_list:
            cb_candidates = self.content_based_model.recommend_scores(
                uid,
                top_n=pool_n,
                exclude_seen=exclude_seen,
            )
            rows, _ = self._merge_user_candidates(
                uid=uid,
                cf_candidates=cf_batch.get(uid, []),
                cb_candidates=cb_candidates,
                top_n=top_n,
                exclude_seen=exclude_seen,
            )
            results[uid] = [(r["product_id"], r["hybrid_score"]) for r in rows]

        return results


def recommend_hybrid_products(
    user_id: str | int,
    events_path: Path | str = EVENTS_PATH,
    categories_path: Path | str = CATEGORIES_PATH,
    top_n: int = 10,
    weights: dict[str, float] | None = None,
) -> pd.DataFrame:
    """End-to-end helper to load data, fit the hybrid engine, and recommend."""
    events = load_events(events_path)
    categories = load_product_categories(categories_path)
    engine = HybridRecommender(weights=weights)
    engine.fit(events, product_categories=categories)
    return engine.recommend(user_id=user_id, top_n=top_n)


if __name__ == "__main__":
    events_df = load_events(EVENTS_PATH)
    categories_df = load_product_categories(CATEGORIES_PATH)

    hybrid_engine = HybridRecommender()
    hybrid_engine.fit(events_df, product_categories=categories_df)

    sample_user = next(iter(hybrid_engine.collaborative_model.user_to_idx.keys()))
    print(f"\nTOP 10 HYBRID RECOMMENDATIONS FOR USER {sample_user}")
    print(hybrid_engine.recommend(sample_user, top_n=10).to_string(index=False))

    print("\nTOP 5 HYBRID COLD-START FALLBACK FOR NEW USER 'new_customer_9999999'")
    print(
        hybrid_engine.recommend("new_customer_9999999", top_n=5).to_string(
            index=False
        )
    )
