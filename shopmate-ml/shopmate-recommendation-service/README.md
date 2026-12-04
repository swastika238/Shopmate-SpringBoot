# ShopMate Recommendation Service

Python-based hybrid product recommendation engine for ShopMate e-commerce, combining **Popularity-Based Filtering**, **Content-Based Filtering**, and **Collaborative Filtering** on RetailRocket interaction and catalog data.

## Project Structure

```text
shopmate-recommendation-service/
├── app/
│   ├── __init__.py
│   ├── main.py                              # CLI entrypoint (train, recommend, evaluate)
│   ├── algorithms/
│   │   ├── __init__.py
│   │   ├── popularity.py                    # Existing Popularity-Based recommender
│   │   ├── content_based.py                 # Existing item-to-item Content-Based recommender
│   │   ├── collaborative.py                 # Sparse TF-IDF Item-KNN Collaborative Filtering
│   │   └── hybrid.py                        # Hybrid engine + user-level CB adapter
│   ├── evaluation/
│   │   ├── __init__.py
│   │   └── evaluate.py                      # Leakage-free evaluation pipeline & ranking metrics
│   └── data/
│       ├── raw/                             # Raw CSVs (events.csv, category_tree.csv, item_properties_part*.csv)
│       └── processed/                       # Processed CSVs, saved CF model, evaluation_results.json
├── notebooks/
│   ├── data_exploration.ipynb               # Events EDA
│   └── data_exploration_1.ipynb             # Item properties & category extraction
├── tests/
│   └── test_recommendations.py              # Unit and integration tests
└── requirements.txt
```

## Dataset Overview

- **`app/data/raw/events.csv`**: 2,756,101 implicit user-product events across 1,407,580 unique visitors and 235,061 unique products:
  - `view`: 2,664,312
  - `addtocart`: 69,332
  - `transaction`: 22,457
- **`app/data/processed/product_categories.csv`**: 417,053 product-to-category mappings across 1,180 unique categories.

## Recommendation Architecture & Algorithms

### 1. Popularity-Based Filtering (`app/algorithms/popularity.py`)
- Computes per-product `views`, `cart_additions`, and `purchases` counts.
- Applies `log1p` scaling and min-max normalization per event column.
- Aggregates into a weighted `popularity_score` using `EVENT_WEIGHTS` (`view: 0.2`, `addtocart: 0.3`, `transaction: 0.5`).

### 2. Content-Based Filtering (`app/algorithms/content_based.py` + `ContentBasedUserRecommender`)
- Uses `load_product_categories` and `recommend_similar_products` from `app/algorithms/content_based.py` directly to find products sharing the same `category_id`.
- `ContentBasedUserRecommender` in `app/algorithms/hybrid.py` builds each customer's weighted interaction profile from `events`, calls `recommend_similar_products` on the customer's top interacted items (passing pre-indexed category slices for fast lookup), excludes already-seen items, and aggregates candidate scores with rank decay (`weight / (rank + 1)`).

### 3. Collaborative Filtering (`app/algorithms/collaborative.py`)
- Reuses `load_events` and `EVENT_WEIGHTS` from `app/algorithms/popularity.py`.
- Aggregates `(visitorid, itemid)` weighted interactions with `np.log1p` damping.
- Filters extreme long-tail noise (`min_user_interactions=2`, `min_item_interactions=2`) when constructing the core sparse `scipy.sparse.csr_matrix` user-item interaction matrix:
  - Full-dataset matrix: **286,777 core users × 124,019 core items** (993,211 interactions, 99.997% sparsity).
- Applies Inverse Document Frequency (IDF) column weighting and L2 normalization, then computes sparse cosine Item-KNN co-occurrence scores via `(Q_norm @ R_norm^T) @ R_norm`.
- **Sparse & New User Handling**:
  - Sparse users with even 1 interaction on a known core item are folded into the item space dynamically.
  - Brand-new users or users with zero collaborative overlap gracefully fall back to training-derived popularity recommendations (via `popularity.py` helpers).
- Supports fast batched scoring (`recommend_batch`) and `joblib` persistence (`save` / `load`).

### 4. Hybrid Recommendation Engine (`app/algorithms/hybrid.py`)
- Combines all three algorithms without duplicating or rewriting the existing implementations:
  1. Generates candidate pools from Collaborative Filtering (`fallback_to_popular=False`), Content-Based Filtering (`recommend_similar_products`), and Popularity-Based Filtering (`calculate_popularity_score`).
  2. Excludes items already seen by the customer (`exclude_seen=True`).
  3. Applies per-algorithm min-max score normalization (`min_max_normalize_scores`) to `[0.0, 1.0]`.
  4. Blends normalized scores using configurable weights (default: `collaborative=0.60`, `content_based=0.25`, `popularity=0.15`), removes duplicates, and ranks descending.
  5. Falls back to Popularity-Based recommendations (`fallback_used=True`) when a customer has insufficient history or no personalized candidates.

## Setup & Training

Install dependencies (Python 3.12+):

```bash
pip install -r requirements.txt
```

Train and save the Collaborative Filtering model (`app/data/processed/collaborative_model.joblib`):

```bash
python -m app.main train
```

Or run the module directly:

```bash
python -m app.algorithms.collaborative
```

## Evaluation Methodology & Results

`app/evaluation/evaluate.py` evaluates all four models without data leakage:
- **Split**: Strict chronological 80/20 split by `timestamp` (`train_events`: 2,204,880; `test_events`: 551,221).
- **Zero Data Leakage**: Popularity, Content-Based profiles, Collaborative Filtering (226,810 core users × 107,635 core items, sparsity 0.999968), and Hybrid are all fitted strictly on the 80% training split.
- **Ground Truth**: Novel future interactions (`test` items not previously seen by the user in `train`) across **3,000** randomly sampled warm users (`random_seed=42`, out of 21,639 warm users with novel test items; 283,813 cold-start users in test).
- **Metrics**: `Precision@K`, `Recall@K`, `MAP@K`, `NDCG@K`, and `HitRate@K` for `K ∈ {5, 10}`.

Run evaluation:

```bash
python -m app.main evaluate
```

### Measured Evaluation Results (`app/data/processed/evaluation_results.json`)

| Model | Precision@5 | Recall@5 | MAP@5 | NDCG@5 | HitRate@5 | Precision@10 | Recall@10 | MAP@10 | NDCG@10 | HitRate@10 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Popularity-Based | 0.000600 | 0.001270 | 0.001052 | 0.001327 | 0.003000 | 0.000467 | 0.001649 | 0.001032 | 0.001421 | 0.004667 |
| Content-Based | 0.000867 | 0.002663 | 0.001148 | 0.001711 | 0.004000 | 0.000800 | 0.004941 | 0.001396 | 0.002463 | 0.007667 |
| Collaborative Filtering | 0.004267 | 0.013717 | 0.008353 | 0.010612 | 0.020667 | 0.002867 | 0.017065 | 0.008694 | 0.011706 | 0.026000 |
| Hybrid (`0.60 / 0.25 / 0.15`) | 0.004267 | 0.013726 | 0.008163 | 0.010461 | 0.020333 | 0.002967 | 0.017471 | 0.008450 | 0.011615 | 0.027000 |

## Usage Examples

### CLI Usage

Generate personalized Hybrid recommendations for an existing customer (`visitorid=0`):

```bash
python -m app.main recommend --user-id 0 --top-n 10
```

Override Hybrid weights or inspect cold-start fallback for a new customer:

```bash
python -m app.main recommend --user-id new_customer_9999999 --top-n 5
python -m app.main recommend --user-id 0 --top-n 10 --w-cf 0.7 --w-cb 0.2 --w-pop 0.1
```

### Python API Usage

```python
from app.algorithms.popularity import load_events, recommend_popular_products
from app.algorithms.content_based import load_product_categories, recommend_similar_products
from app.algorithms.collaborative import CollaborativeFilteringRecommender
from app.algorithms.hybrid import HybridRecommender

events = load_events()
categories = load_product_categories()

# 1. Popularity-Based
popular_df = recommend_popular_products(top_n=10)

# 2. Content-Based (item-to-item)
similar_ids = recommend_similar_products("419938", product_categories=categories, top_n=10)

# 3. Collaborative Filtering
cf_model = CollaborativeFilteringRecommender(min_user_interactions=2, min_item_interactions=2)
cf_model.fit(events)
cf_df = cf_model.recommend(user_id="0", top_n=10)

# 4. Hybrid Recommendation Engine (reusing fitted CF model)
hybrid = HybridRecommender(weights={"collaborative": 0.60, "content_based": 0.25, "popularity": 0.15})
hybrid.fit(events, product_categories=categories, collaborative_model=cf_model)
hybrid_df = hybrid.recommend(user_id="0", top_n=10)
```

## Running Tests

```bash
python -m unittest discover -s tests -v
```
