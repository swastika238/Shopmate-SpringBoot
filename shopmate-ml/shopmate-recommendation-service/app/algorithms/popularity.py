
from pathlib import Path

import numpy as np
import pandas as pd


BASE_DIR = Path(__file__).resolve().parents[2]

EVENTS_PATH = (
    BASE_DIR / "app" / "data" / "raw" / "events.csv"
)

OUTPUT_PATH = (
    BASE_DIR / "app" / "data" / "processed"
    / "popularity_recommendations.csv"
)


EVENT_WEIGHTS = {
    "view": 0.2,
    "addtocart": 0.3,
    "transaction": 0.5
}


def load_events(path=EVENTS_PATH):
    events = pd.read_csv(path)

    required_columns = {"visitorid", "itemid", "event"}

    missing_columns = required_columns - set(events.columns)

    if missing_columns:
        raise ValueError(
            f"Missing columns: {missing_columns}"
        )

    return events


def calculate_event_counts(events):

    events = events[
        events["event"].isin(EVENT_WEIGHTS.keys())
    ].copy()

    product_counts = (
        events.groupby(["itemid", "event"])
        .size()
        .unstack(fill_value=0)
    )

    for event in EVENT_WEIGHTS:
        if event not in product_counts.columns:
            product_counts[event] = 0

    product_counts = product_counts[
        list(EVENT_WEIGHTS.keys())
    ]

    product_counts.columns = [
        "views",
        "cart_additions",
        "purchases"
    ]

    return product_counts


def normalize_counts(product_counts):

    normalized = pd.DataFrame(
        index=product_counts.index
    )

    for column in product_counts.columns:

        log_values = np.log1p(
            product_counts[column]
        )

        min_value = log_values.min()
        max_value = log_values.max()

        if max_value == min_value:
            normalized[column] = 0.0

        else:
            normalized[column] = (
                (log_values - min_value)
                / (max_value - min_value)
            )

    return normalized


def calculate_popularity_score(
    product_counts,
    normalized_counts
):

    scores = (
        normalized_counts["views"]
        * EVENT_WEIGHTS["view"]

        + normalized_counts["cart_additions"]
        * EVENT_WEIGHTS["addtocart"]

        + normalized_counts["purchases"]
        * EVENT_WEIGHTS["transaction"]
    )

    recommendations = product_counts.copy()

    recommendations["popularity_score"] = scores

    recommendations = recommendations.sort_values(
        by="popularity_score",
        ascending=False
    ).reset_index()

    recommendations = recommendations.rename(
        columns={"itemid": "product_id"}
    )

    return recommendations


def recommend_popular_products(
    events_path=EVENTS_PATH,
    top_n=10
):

    if top_n < 1:
        raise ValueError("top_n must be at least 1")

    events = load_events(events_path)

    print("Events loaded:", len(events))

    product_counts = calculate_event_counts(events)

    print("Product interaction counts calculated.")

    normalized_counts = normalize_counts(
        product_counts
    )

    print("Interaction counts normalized.")

    recommendations = calculate_popularity_score(
        product_counts,
        normalized_counts
    )

    print("Popularity scores calculated.")

    return recommendations.head(top_n)


def save_recommendations(recommendations):

    OUTPUT_PATH.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    recommendations.to_csv(
        OUTPUT_PATH,
        index=False
    )

    print("Recommendations saved:", OUTPUT_PATH)


if __name__ == "__main__":

    results = recommend_popular_products(
        top_n=20
    )

    print("\nTOP 20 POPULAR PRODUCTS")

    print(results.to_string(index=False))

    save_recommendations(results)

