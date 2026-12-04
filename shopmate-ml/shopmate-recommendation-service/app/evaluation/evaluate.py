"""Leakage-free evaluation pipeline for all four recommendation approaches.

Compares:
1. Popularity-Based Filtering (``app.algorithms.popularity``)
2. Content-Based Filtering (``app.algorithms.content_based``)
3. Collaborative Filtering (``app.algorithms.collaborative``)
4. Hybrid Recommendation Engine (``app.algorithms.hybrid``)

Metrics computed: Precision@K, Recall@K, MAP@K, NDCG@K, and HitRate@K.
"""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Sequence

import numpy as np
import pandas as pd

from app.algorithms.collaborative import CollaborativeFilteringRecommender
from app.algorithms.content_based import CATEGORIES_PATH, load_product_categories
from app.algorithms.hybrid import (
    DEFAULT_HYBRID_WEIGHTS,
    ContentBasedUserRecommender,
    HybridRecommender,
)
from app.algorithms.popularity import (
    EVENTS_PATH,
    EVENT_WEIGHTS,
    calculate_event_counts,
    calculate_popularity_score,
    load_events,
    normalize_counts,
)

BASE_DIR = Path(__file__).resolve().parents[2]
RESULTS_PATH = BASE_DIR / "app" / "data" / "processed" / "evaluation_results.json"


def precision_at_k(recommended: Sequence[str], relevant: set[str], k: int) -> float:
    """Fraction of top-K recommended items that are relevant."""
    if k < 1:
        raise ValueError("k must be at least 1")
    top_k = recommended[:k]
    if not top_k:
        return 0.0
    hits = sum(1 for item in top_k if item in relevant)
    return hits / float(k)


def recall_at_k(recommended: Sequence[str], relevant: set[str], k: int) -> float:
    """Fraction of relevant items captured within top-K recommendations."""
    if k < 1:
        raise ValueError("k must be at least 1")
    if not relevant:
        return 0.0
    hits = sum(1 for item in recommended[:k] if item in relevant)
    return hits / float(len(relevant))


def average_precision_at_k(
    recommended: Sequence[str], relevant: set[str], k: int
) -> float:
    """Average precision truncated at K."""
    if k < 1:
        raise ValueError("k must be at least 1")
    if not relevant:
        return 0.0

    score = 0.0
    hits = 0
    for rank, item in enumerate(recommended[:k], start=1):
        if item in relevant:
            hits += 1
            score += hits / float(rank)

    return score / float(min(len(relevant), k))


def ndcg_at_k(recommended: Sequence[str], relevant: set[str], k: int) -> float:
    """Normalized Discounted Cumulative Gain at K with binary relevance."""
    if k < 1:
        raise ValueError("k must be at least 1")
    if not relevant:
        return 0.0

    dcg = 0.0
    for rank, item in enumerate(recommended[:k], start=1):
        if item in relevant:
            dcg += 1.0 / np.log2(rank + 1.0)

    ideal_hits = min(len(relevant), k)
    idcg = sum(1.0 / np.log2(rank + 1.0) for rank in range(1, ideal_hits + 1))
    return float(dcg / idcg) if idcg > 0.0 else 0.0


def evaluate_recommendations(
    recommendations: dict[str, list[str]],
    ground_truth: dict[str, set[str]],
    k_values: Sequence[int] = (5, 10),
) -> dict[str, float]:
    """Compute mean Precision@K, Recall@K, MAP@K, NDCG@K, and HitRate@K."""
    eval_users = [uid for uid, rel in ground_truth.items() if rel]
    if not eval_users:
        raise ValueError("No evaluation users with non-empty ground truth.")

    metrics: dict[str, float] = {}
    for k in k_values:
        precs = []
        recs = []
        maps = []
        ndcgs = []
        hit_rates = []

        for uid in eval_users:
            pred = recommendations.get(uid, [])
            rel = ground_truth[uid]
            precs.append(precision_at_k(pred, rel, k))
            recs.append(recall_at_k(pred, rel, k))
            maps.append(average_precision_at_k(pred, rel, k))
            ndcgs.append(ndcg_at_k(pred, rel, k))
            hit_rates.append(1.0 if any(p in rel for p in pred[:k]) else 0.0)

        metrics[f"Precision@{k}"] = float(np.mean(precs))
        metrics[f"Recall@{k}"] = float(np.mean(recs))
        metrics[f"MAP@{k}"] = float(np.mean(maps))
        metrics[f"NDCG@{k}"] = float(np.mean(ndcgs))
        metrics[f"HitRate@{k}"] = float(np.mean(hit_rates))

    return metrics


def chronological_train_test_split(
    events: pd.DataFrame,
    train_ratio: float = 0.8,
) -> tuple[pd.DataFrame, pd.DataFrame, dict[str, set[str]], dict[str, set[str]]]:
    """Split events strictly by timestamp to prevent temporal data leakage.

    Returns ``(train_events, test_events, warm_ground_truth, cold_ground_truth)``.
    ``warm_ground_truth`` maps warm users (present in both train and test) to
    their novel future test items (items not already interacted with in train).
    """
    if not 0.0 < train_ratio < 1.0:
        raise ValueError("train_ratio must be strictly between 0 and 1.")
    if "timestamp" not in events.columns:
        raise ValueError("events DataFrame must contain a 'timestamp' column.")

    valid = events[events["event"].isin(EVENT_WEIGHTS.keys())].copy()
    valid = valid.sort_values("timestamp", kind="mergesort").reset_index(drop=True)

    split_idx = max(1, int(len(valid) * train_ratio))
    split_ts = valid["timestamp"].iloc[split_idx - 1]

    train_df = valid[valid["timestamp"] <= split_ts].copy()
    test_df = valid[valid["timestamp"] > split_ts].copy()

    if test_df.empty:
        # Fallback if all timestamps at boundary are identical
        train_df = valid.iloc[:split_idx].copy()
        test_df = valid.iloc[split_idx:].copy()

    train_users = set(train_df["visitorid"].astype(str))
    train_pairs = set(
        zip(train_df["visitorid"].astype(str), train_df["itemid"].astype(str))
    )

    test_users_col = test_df["visitorid"].astype(str)
    test_items_col = test_df["itemid"].astype(str)

    warm_ground_truth: dict[str, set[str]] = {}
    cold_ground_truth: dict[str, set[str]] = {}

    for uid, pid in zip(test_users_col, test_items_col):
        if uid in train_users:
            if (uid, pid) not in train_pairs:
                warm_ground_truth.setdefault(uid, set()).add(pid)
        else:
            cold_ground_truth.setdefault(uid, set()).add(pid)

    return train_df, test_df, warm_ground_truth, cold_ground_truth


def run_evaluation(
    events_path: Path | str = EVENTS_PATH,
    categories_path: Path | str = CATEGORIES_PATH,
    train_ratio: float = 0.8,
    k_values: Sequence[int] = (5, 10),
    max_eval_users: int | None = 3000,
    random_seed: int = 42,
    hybrid_weights: dict[str, float] | None = None,
    save_results: bool = True,
    results_path: Path | str = RESULTS_PATH,
) -> dict:
    """Train and evaluate all four recommendation models without data leakage."""
    t_start = time.time()
    events = load_events(events_path)
    categories = load_product_categories(categories_path)

    train_df, test_df, warm_gt, cold_gt = chronological_train_test_split(
        events, train_ratio=train_ratio
    )

    warm_user_list = sorted(warm_gt.keys())
    if max_eval_users is not None and len(warm_user_list) > max_eval_users:
        rng = np.random.default_rng(random_seed)
        sampled_idx = rng.choice(
            len(warm_user_list), size=max_eval_users, replace=False
        )
        eval_users = [warm_user_list[i] for i in sorted(sampled_idx)]
    else:
        eval_users = warm_user_list

    eval_gt = {uid: warm_gt[uid] for uid in eval_users}
    max_k = max(k_values)

    # User seen items strictly from train_df (filtered to eval users for speed)
    train_seen: dict[str, set[str]] = {}
    train_uid_str = train_df["visitorid"].astype(str)
    train_eval_mask = train_uid_str.isin(eval_gt)
    for uid, pid in zip(
        train_uid_str[train_eval_mask],
        train_df.loc[train_eval_mask, "itemid"].astype(str),
    ):
        train_seen.setdefault(uid, set()).add(pid)

    # 1. Popularity-Based Filtering (trained strictly on train_df using popularity.py)
    t0 = time.time()
    pop_counts = calculate_event_counts(train_df)
    pop_norm = normalize_counts(pop_counts)
    pop_df = calculate_popularity_score(pop_counts, pop_norm)
    pop_ranked_ids = pop_df["product_id"].astype(str).tolist()
    pop_fit_time = time.time() - t0

    t0 = time.time()
    pop_recs: dict[str, list[str]] = {}
    for uid in eval_users:
        seen = train_seen.get(uid, set())
        recs = []
        for pid in pop_ranked_ids:
            if pid not in seen:
                recs.append(pid)
                if len(recs) >= max_k:
                    break
        pop_recs[uid] = recs
    pop_eval_time = time.time() - t0

    # 2. Content-Based Filtering (reusing content_based.py via user adapter)
    t0 = time.time()
    cb_model = ContentBasedUserRecommender(max_seed_items=5, per_seed_candidates=25)
    cb_model.fit(train_df, product_categories=categories)
    cb_fit_time = time.time() - t0

    t0 = time.time()
    cb_recs: dict[str, list[str]] = {}
    for uid in eval_users:
        cb_recs[uid] = [
            pid
            for pid, _ in cb_model.recommend_scores(
                uid, top_n=max_k, exclude_seen=True
            )
        ]
    cb_eval_time = time.time() - t0

    # 3. Collaborative Filtering
    t0 = time.time()
    cf_model = CollaborativeFilteringRecommender(
        min_user_interactions=2, min_item_interactions=2
    )
    cf_model.fit(train_df)
    cf_fit_time = time.time() - t0

    t0 = time.time()
    cf_scored = cf_model.recommend_batch(
        eval_users, top_n=max_k, exclude_seen=True, fallback_to_popular=True
    )
    cf_recs = {uid: [pid for pid, _ in cf_scored[uid]] for uid in eval_users}
    cf_eval_time = time.time() - t0

    # 4. Hybrid Recommendation System (reusing train-fitted CF, CB, and Popularity)
    t0 = time.time()
    hybrid_model = HybridRecommender(
        weights=hybrid_weights or DEFAULT_HYBRID_WEIGHTS
    )
    hybrid_model.fit(
        train_df,
        product_categories=categories,
        collaborative_model=cf_model,
    )
    hybrid_fit_time = time.time() - t0

    t0 = time.time()
    hybrid_scored = hybrid_model.recommend_batch(
        eval_users, top_n=max_k, exclude_seen=True
    )
    hybrid_recs = {
        uid: [pid for pid, _ in hybrid_scored[uid]] for uid in eval_users
    }
    hybrid_eval_time = time.time() - t0

    models_results = {
        "Popularity-Based": {
            "metrics": evaluate_recommendations(pop_recs, eval_gt, k_values=k_values),
            "fit_seconds": round(pop_fit_time, 3),
            "eval_seconds": round(pop_eval_time, 3),
        },
        "Content-Based": {
            "metrics": evaluate_recommendations(cb_recs, eval_gt, k_values=k_values),
            "fit_seconds": round(cb_fit_time, 3),
            "eval_seconds": round(cb_eval_time, 3),
        },
        "Collaborative Filtering": {
            "metrics": evaluate_recommendations(cf_recs, eval_gt, k_values=k_values),
            "fit_seconds": round(cf_fit_time, 3),
            "eval_seconds": round(cf_eval_time, 3),
        },
        "Hybrid": {
            "metrics": evaluate_recommendations(hybrid_recs, eval_gt, k_values=k_values),
            "fit_seconds": round(hybrid_fit_time, 3),
            "eval_seconds": round(hybrid_eval_time, 3),
        },
    }

    report = {
        "split": {
            "train_ratio": train_ratio,
            "train_events": int(len(train_df)),
            "test_events": int(len(test_df)),
            "total_warm_users_with_novel_items": int(len(warm_gt)),
            "total_cold_users_in_test": int(len(cold_gt)),
            "evaluated_warm_users": int(len(eval_users)),
            "random_seed": random_seed,
        },
        "collaborative_matrix_stats": cf_model.get_matrix_stats(),
        "hybrid_weights": hybrid_model.weights,
        "models": models_results,
        "total_seconds": round(time.time() - t_start, 3),
    }

    if save_results:
        out_path = Path(results_path)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    return report


def format_evaluation_table(report: dict) -> str:
    """Format evaluation metrics into a readable text/markdown table."""
    models = report["models"]
    first_metrics = next(iter(models.values()))["metrics"]
    metric_names = list(first_metrics.keys())

    header = "| Model | " + " | ".join(metric_names) + " |"
    sep = "| --- | " + " | ".join(["---:"] * len(metric_names)) + " |"
    lines = [header, sep]

    for model_name, data in models.items():
        vals = " | ".join(f"{data['metrics'][m]:.6f}" for m in metric_names)
        lines.append(f"| {model_name} | {vals} |")

    return "\n".join(lines)


if __name__ == "__main__":
    eval_report = run_evaluation()
    print("\n=== EVALUATION SPLIT SUMMARY ===")
    print(json.dumps(eval_report["split"], indent=2))
    print("\n=== COLLABORATIVE MATRIX STATS ===")
    print(json.dumps(eval_report["collaborative_matrix_stats"], indent=2))
    print("\n=== HYBRID WEIGHTS ===")
    print(json.dumps(eval_report["hybrid_weights"], indent=2))
    print("\n=== EVALUATION RESULTS (ALL FOUR MODELS) ===")
    print(format_evaluation_table(eval_report))
    print(f"\nSaved evaluation results to: {RESULTS_PATH}")
