"""Unit and integration tests for ShopMate recommendation algorithms."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

import pandas as pd

from app.algorithms.collaborative import CollaborativeFilteringRecommender
from app.algorithms.content_based import recommend_similar_products
from app.algorithms.hybrid import (
    ContentBasedUserRecommender,
    HybridRecommender,
    min_max_normalize_scores,
)
from app.algorithms.popularity import (
    calculate_event_counts,
    calculate_popularity_score,
    normalize_counts,
    recommend_popular_products,
)
from app.evaluation.evaluate import (
    average_precision_at_k,
    chronological_train_test_split,
    evaluate_recommendations,
    ndcg_at_k,
    precision_at_k,
    recall_at_k,
    run_evaluation,
)


def make_sample_events() -> pd.DataFrame:
    """Create a realistic miniature interaction dataset with clear co-occurrence."""
    rows = [
        # Cluster A users (items 101, 102, 103 in cat 10)
        (1000, 1, "view", 101),
        (1001, 1, "addtocart", 102),
        (1002, 1, "transaction", 103),
        (1003, 2, "view", 101),
        (1004, 2, "transaction", 102),
        (1005, 3, "view", 101),
        (1006, 3, "addtocart", 103),
        # Target user 4 interacted with 101 -> CF should strongly recommend 102, 103
        (1007, 4, "transaction", 101),
        # Cluster B users (items 201, 202, 203 in cat 20)
        (1008, 5, "view", 201),
        (1009, 5, "transaction", 202),
        (1010, 5, "view", 203),
        (1011, 6, "addtocart", 201),
        (1012, 6, "transaction", 202),
        (1013, 7, "transaction", 201),
        # Popular item 301 across multiple users (cat 30)
        (1014, 8, "transaction", 301),
        (1015, 9, "transaction", 301),
        (1016, 10, "transaction", 301),
        (1017, 11, "addtocart", 301),
        # Test period events (timestamps >= 2000)
        (2000, 4, "transaction", 102),
        (2001, 7, "view", 202),
        (2002, 999, "view", 301),  # Cold user in test
    ]
    return pd.DataFrame(rows, columns=["timestamp", "visitorid", "event", "itemid"])


def make_sample_categories() -> pd.DataFrame:
    """Create a matching category table for sample items."""
    return pd.DataFrame(
        [
            {"product_id": "101", "category_id": "10"},
            {"product_id": "102", "category_id": "10"},
            {"product_id": "103", "category_id": "10"},
            {"product_id": "104", "category_id": "10"},
            {"product_id": "201", "category_id": "20"},
            {"product_id": "202", "category_id": "20"},
            {"product_id": "203", "category_id": "20"},
            {"product_id": "301", "category_id": "30"},
            {"product_id": "302", "category_id": "30"},
        ]
    )


class TestExistingAlgorithms(unittest.TestCase):
    def test_popularity_pipeline_from_csv(self) -> None:
        events = make_sample_events()
        with tempfile.TemporaryDirectory() as tmp_dir:
            csv_path = Path(tmp_dir) / "events.csv"
            events.to_csv(csv_path, index=False)

            recs = recommend_popular_products(events_path=csv_path, top_n=3)
            self.assertEqual(len(recs), 3)
            self.assertIn("product_id", recs.columns)
            self.assertIn("popularity_score", recs.columns)
            self.assertTrue(recs["popularity_score"].is_monotonic_decreasing)

    def test_popularity_helpers(self) -> None:
        events = make_sample_events()
        counts = calculate_event_counts(events)
        norm = normalize_counts(counts)
        ranked = calculate_popularity_score(counts, norm)
        self.assertGreater(len(ranked), 0)
        self.assertEqual(int(ranked.iloc[0]["product_id"]), 301)

    def test_content_based_recommendations(self) -> None:
        cats = make_sample_categories()
        similar = recommend_similar_products("101", product_categories=cats, top_n=5)
        self.assertEqual(set(similar), {"102", "103", "104"})
        self.assertNotIn("101", similar)
        self.assertEqual(recommend_similar_products("999999", product_categories=cats), [])


class TestCollaborativeFiltering(unittest.TestCase):
    def setUp(self) -> None:
        events = make_sample_events()
        self.train_events = events[events["timestamp"] < 2000].copy()
        self.model = CollaborativeFilteringRecommender(
            min_user_interactions=2,
            min_item_interactions=2,
        ).fit(self.train_events)

    def test_sparse_user_fold_in_and_seen_exclusion(self) -> None:
        # User 4 only interacted with 101 (1 interaction -> not in core matrix, folded in)
        recs = self.model.recommend("4", top_n=5, exclude_seen=True)
        self.assertGreater(len(recs), 0)
        rec_ids = recs["product_id"].tolist()
        self.assertNotIn("101", rec_ids)
        # Co-occurring items 102 and 103 should rank at the top
        self.assertEqual(set(rec_ids[:2]), {"102", "103"})
        self.assertEqual(recs.iloc[0]["source"], "collaborative")

    def test_cold_start_new_user_fallback(self) -> None:
        recs = self.model.recommend(
            "brand_new_user", top_n=3, fallback_to_popular=True
        )
        self.assertEqual(len(recs), 3)
        self.assertTrue((recs["source"] == "popularity_fallback").all())
        # Fallback scores for cold-start users should stay on the natural [0, 1] scale
        self.assertTrue(recs["cf_score"].is_monotonic_decreasing)
        if len(recs) >= 2 and recs.iloc[1]["cf_score"] > 0:
            self.assertGreater(recs.iloc[1]["cf_score"], 1e-3)

        no_fallback = self.model.recommend_scores(
            "brand_new_user", top_n=3, fallback_to_popular=False
        )
        self.assertEqual(no_fallback, [])

    def test_batch_matches_single_and_persistence(self) -> None:
        single_4 = self.model.recommend_scores("4", top_n=5)
        single_7 = self.model.recommend_scores("7", top_n=5)
        batch = self.model.recommend_batch(["4", "7", "unknown_user"], top_n=5)

        self.assertEqual(batch["4"], single_4)
        self.assertEqual(batch["7"], single_7)
        self.assertEqual(len(batch["unknown_user"]), 5)

        with tempfile.TemporaryDirectory() as tmp_dir:
            model_file = Path(tmp_dir) / "cf.joblib"
            self.model.save(model_file)
            loaded = CollaborativeFilteringRecommender.load(model_file)
            self.assertEqual(loaded.recommend_scores("4", top_n=5), single_4)
            self.assertEqual(loaded.get_matrix_stats(), self.model.get_matrix_stats())


class TestHybridRecommender(unittest.TestCase):
    def setUp(self) -> None:
        events = make_sample_events()
        self.train_events = events[events["timestamp"] < 2000].copy()
        self.categories = make_sample_categories()
        self.engine = HybridRecommender().fit(
            self.train_events, product_categories=self.categories
        )

    def test_min_max_normalize_scores(self) -> None:
        self.assertEqual(min_max_normalize_scores({}), {})
        self.assertEqual(min_max_normalize_scores({"a": 3.5}), {"a": 1.0})
        self.assertEqual(min_max_normalize_scores({"a": 0.0, "b": 0.0}), {"a": 0.0, "b": 0.0})
        normed = min_max_normalize_scores({"a": 1.0, "b": 3.0, "c": 5.0})
        self.assertAlmostEqual(normed["a"], 0.0)
        self.assertAlmostEqual(normed["b"], 0.5)
        self.assertAlmostEqual(normed["c"], 1.0)

    def test_weight_validation_and_normalization(self) -> None:
        with self.assertRaises(ValueError):
            HybridRecommender(weights={"collaborative": -0.1, "popularity": 1.0})
        with self.assertRaises(ValueError):
            HybridRecommender(weights={"collaborative": 0.0, "content_based": 0.0, "popularity": 0.0})
        with self.assertRaises(ValueError):
            HybridRecommender(weights={"unknown": 1.0})

        eng = HybridRecommender(
            weights={"collaborative": 6.0, "content_based": 2.0, "popularity": 2.0}
        )
        self.assertAlmostEqual(eng.weights["collaborative"], 0.6)
        self.assertAlmostEqual(eng.weights["content_based"], 0.2)
        self.assertAlmostEqual(eng.weights["popularity"], 0.2)

    def test_hybrid_personalization_deduplication_and_fallback(self) -> None:
        # User 4 likes cluster 10 (101) -> should get 102, 103, 104 without duplicates
        recs_4 = self.engine.recommend("4", top_n=5)
        self.assertFalse(recs_4.empty)
        self.assertFalse(bool(recs_4["fallback_used"].any()))
        self.assertEqual(recs_4["product_id"].nunique(), len(recs_4))
        self.assertNotIn("101", recs_4["product_id"].tolist())
        self.assertTrue(recs_4["hybrid_score"].is_monotonic_decreasing)
        self.assertIn(recs_4.iloc[0]["product_id"], {"102", "103"})

        # User 7 likes cluster 20 (201) -> distinct recommendations from user 4
        recs_7 = self.engine.recommend("7", top_n=5)
        self.assertIn(recs_7.iloc[0]["product_id"], {"202", "203"})
        self.assertNotEqual(recs_4.iloc[0]["product_id"], recs_7.iloc[0]["product_id"])

        # Cold-start user falls back to Popularity
        recs_new = self.engine.recommend("new_customer", top_n=3)
        self.assertEqual(len(recs_new), 3)
        self.assertTrue(bool(recs_new["fallback_used"].all()))
        self.assertEqual(recs_new.iloc[0]["product_id"], "301")

    def test_content_based_user_adapter(self) -> None:
        cb_user = ContentBasedUserRecommender().fit(
            self.train_events, product_categories=self.categories
        )
        recs = cb_user.recommend_scores("4", top_n=5)
        rec_ids = {pid for pid, _ in recs}
        self.assertEqual(rec_ids, {"102", "103", "104"})


class TestEvaluation(unittest.TestCase):
    def test_ranking_metrics_exact_values(self) -> None:
        recommended = ["a", "b", "c", "d", "e"]
        relevant = {"b", "d", "z"}

        self.assertAlmostEqual(precision_at_k(recommended, relevant, 5), 2.0 / 5.0)
        self.assertAlmostEqual(recall_at_k(recommended, relevant, 5), 2.0 / 3.0)
        # Hits at ranks 2 (prec=1/2) and 4 (prec=2/4); min(|R|, 5) = 3
        expected_ap = (0.5 + 0.5) / 3.0
        self.assertAlmostEqual(average_precision_at_k(recommended, relevant, 5), expected_ap)

        # NDCG@5: DCG = 1/log2(3) + 1/log2(5), IDCG = 1/log2(2) + 1/log2(3) + 1/log2(4)
        import numpy as np

        dcg = 1.0 / np.log2(3.0) + 1.0 / np.log2(5.0)
        idcg = 1.0 / np.log2(2.0) + 1.0 / np.log2(3.0) + 1.0 / np.log2(4.0)
        self.assertAlmostEqual(ndcg_at_k(recommended, relevant, 5), dcg / idcg)

        summary = evaluate_recommendations(
            {"u1": recommended}, {"u1": relevant}, k_values=(5,)
        )
        self.assertAlmostEqual(summary["Precision@5"], 0.4)
        self.assertAlmostEqual(summary["HitRate@5"], 1.0)

    def test_chronological_split_has_no_leakage_and_run_evaluation(self) -> None:
        events = make_sample_events()
        categories = make_sample_categories()
        train_df, test_df, warm_gt, cold_gt = chronological_train_test_split(
            events, train_ratio=0.85
        )
        self.assertLess(train_df["timestamp"].max(), test_df["timestamp"].min())
        self.assertIn("4", warm_gt)
        self.assertIn("102", warm_gt["4"])
        self.assertIn("999", cold_gt)

        with tempfile.TemporaryDirectory() as tmp_dir:
            tmp = Path(tmp_dir)
            ev_path = tmp / "events.csv"
            cat_path = tmp / "cats.csv"
            res_path = tmp / "eval.json"
            events.to_csv(ev_path, index=False)
            categories.to_csv(cat_path, index=False)

            report = run_evaluation(
                events_path=ev_path,
                categories_path=cat_path,
                train_ratio=0.85,
                k_values=(3, 5),
                max_eval_users=100,
                save_results=True,
                results_path=res_path,
            )
            self.assertTrue(res_path.exists())
            self.assertEqual(
                set(report["models"].keys()),
                {"Popularity-Based", "Content-Based", "Collaborative Filtering", "Hybrid"},
            )
            # CF and Hybrid should both achieve strong recall on cluster co-occurrence
            self.assertGreater(
                report["models"]["Hybrid"]["metrics"]["NDCG@5"],
                report["models"]["Popularity-Based"]["metrics"]["NDCG@5"],
            )


if __name__ == "__main__":
    unittest.main()
