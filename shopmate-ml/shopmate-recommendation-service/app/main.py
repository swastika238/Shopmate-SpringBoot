"""Command-line entry point for training, recommending, and evaluating ShopMate."""

from __future__ import annotations

import argparse
import json

from app.algorithms.collaborative import (
    MODEL_PATH,
    CollaborativeFilteringRecommender,
)
from app.algorithms.content_based import CATEGORIES_PATH, load_product_categories
from app.algorithms.hybrid import HybridRecommender
from app.algorithms.popularity import EVENTS_PATH, load_events
from app.evaluation.evaluate import (
    RESULTS_PATH,
    format_evaluation_table,
    run_evaluation,
)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="ShopMate Product Recommendation Engine CLI"
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    train_parser = subparsers.add_parser(
        "train", help="Train and persist the Collaborative Filtering model."
    )
    train_parser.add_argument("--events-path", default=str(EVENTS_PATH))
    train_parser.add_argument("--model-path", default=str(MODEL_PATH))
    train_parser.add_argument("--min-user-interactions", type=int, default=2)
    train_parser.add_argument("--min-item-interactions", type=int, default=2)

    rec_parser = subparsers.add_parser(
        "recommend", help="Generate Hybrid recommendations for a customer ID."
    )
    rec_parser.add_argument("--user-id", required=True, help="Customer/visitor ID")
    rec_parser.add_argument("--top-n", type=int, default=10)
    rec_parser.add_argument("--events-path", default=str(EVENTS_PATH))
    rec_parser.add_argument("--categories-path", default=str(CATEGORIES_PATH))
    rec_parser.add_argument("--w-cf", type=float, default=0.60)
    rec_parser.add_argument("--w-cb", type=float, default=0.25)
    rec_parser.add_argument("--w-pop", type=float, default=0.15)

    eval_parser = subparsers.add_parser(
        "evaluate", help="Evaluate Popularity, Content-Based, CF, and Hybrid models."
    )
    eval_parser.add_argument("--events-path", default=str(EVENTS_PATH))
    eval_parser.add_argument("--categories-path", default=str(CATEGORIES_PATH))
    eval_parser.add_argument("--train-ratio", type=float, default=0.8)
    eval_parser.add_argument("--max-eval-users", type=int, default=3000)
    eval_parser.add_argument("--results-path", default=str(RESULTS_PATH))

    return parser.parse_args()


def main() -> None:
    args = parse_args()

    if args.command == "train":
        events = load_events(args.events_path)
        model = CollaborativeFilteringRecommender(
            min_user_interactions=args.min_user_interactions,
            min_item_interactions=args.min_item_interactions,
        )
        model.fit(events)
        saved = model.save(args.model_path)
        print("Training complete. Matrix stats:")
        print(json.dumps(model.get_matrix_stats(), indent=2))
        print(f"Saved model to: {saved}")

    elif args.command == "recommend":
        events = load_events(args.events_path)
        categories = load_product_categories(args.categories_path)
        engine = HybridRecommender(
            weights={
                "collaborative": args.w_cf,
                "content_based": args.w_cb,
                "popularity": args.w_pop,
            }
        )
        engine.fit(events, product_categories=categories)
        recs = engine.recommend(user_id=args.user_id, top_n=args.top_n)
        print(f"\nTOP {args.top_n} HYBRID RECOMMENDATIONS FOR CUSTOMER {args.user_id}")
        print(recs.to_string(index=False))

    elif args.command == "evaluate":
        report = run_evaluation(
            events_path=args.events_path,
            categories_path=args.categories_path,
            train_ratio=args.train_ratio,
            max_eval_users=args.max_eval_users,
            results_path=args.results_path,
        )
        print(format_evaluation_table(report))
        print(f"\nEvaluation JSON saved to: {args.results_path}")


if __name__ == "__main__":
    main()
