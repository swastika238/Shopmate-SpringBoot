
from pathlib import Path
import pandas as pd


BASE_DIR = Path(__file__).resolve().parents[2]

CATEGORIES_PATH = (
    BASE_DIR / "app" / "data" / "processed"
    / "product_categories.csv"
)


def load_product_categories(path=CATEGORIES_PATH):

    categories = pd.read_csv(path)

    required_columns = {
        "product_id",
        "category_id"
    }

    missing_columns = (
        required_columns - set(categories.columns)
    )

    if missing_columns:
        raise ValueError(
            f"Missing columns: {missing_columns}"
        )

    # Convert IDs to strings to ensure
    # consistent comparisons.

    categories["product_id"] = (
        categories["product_id"].astype(str)
    )

    categories["category_id"] = (
        categories["category_id"].astype(str)
    )

    return categories


def recommend_similar_products(
    product_id,
    product_categories=None,
    top_n=10
):

    if top_n < 1:
        raise ValueError("top_n must be at least 1")

    # Load categories automatically if not supplied.

    if product_categories is None:
        product_categories = load_product_categories()

    # Work on a copy to avoid modifying
    # the original DataFrame.

    product_categories = product_categories.copy()

    # Ensure both IDs have the same data type.

    product_categories["product_id"] = (
        product_categories["product_id"].astype(str)
    )

    product_categories["category_id"] = (
        product_categories["category_id"].astype(str)
    )

    product_id = str(product_id)

    # Find the category of the selected product.

    matching_product = product_categories[
        product_categories["product_id"] == product_id
    ]

    if matching_product.empty:
        print("Product not found:", product_id)
        return []

    category_id = matching_product.iloc[0]["category_id"]

    # Find other products in the same category.

    recommendations = product_categories[
        (
            product_categories["category_id"]
            == category_id
        )
        &
        (
            product_categories["product_id"]
            != product_id
        )
    ]

    # Return the top N similar product IDs.

    return (
        recommendations["product_id"]
        .head(top_n)
        .tolist()
    )


if __name__ == "__main__":

    categories = load_product_categories()

    test_product_id = "419938"

    results = recommend_similar_products(
        product_id=test_product_id,
        product_categories=categories,
        top_n=10
    )

    print("\nCONTENT-BASED RECOMMENDATIONS")

    print("Input product:", test_product_id)

    print("Recommended products:")

    for product in results:
        print(product)
