"""FastAPI HTTP wrapper exposing ShopMate's existing recommendation algorithms.

Strictly wraps the existing algorithms in ``app.algorithms`` without
duplicating or altering recommendation logic:
- Popularity-Based Filtering (``app.algorithms.popularity``)
- Content-Based Filtering (``app.algorithms.content_based``)
- Collaborative Filtering (``app.algorithms.collaborative``)
- Hybrid Recommendation Engine (``app.algorithms.hybrid``)
"""

from __future__ import annotations

from contextlib import asynccontextmanager
import sys
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.algorithms.collaborative import (
    MODEL_PATH,
    CollaborativeFilteringRecommender,
)
from app.algorithms.content_based import (
    CATEGORIES_PATH,
    load_product_categories,
    recommend_similar_products,
)
from app.algorithms.hybrid import HybridRecommender
from app.algorithms.popularity import (
    EVENTS_PATH,
    OUTPUT_PATH as POPULARITY_CSV_PATH,
    calculate_event_counts,
    calculate_popularity_score,
    load_events,
    normalize_counts,
)


class RecommendationItem(BaseModel):
    product_id: str
    score: float
    algorithm: str
    collaborative_score: float | None = None
    content_based_score: float | None = None
    popularity_score: float | None = None
    sources: str | None = None
    fallback_used: bool | None = None
    views: int | None = None
    cart_additions: int | None = None
    purchases: int | None = None


class RecommendationResponse(BaseModel):
    algorithm: str
    user_id: str | None = None
    seed_product_id: str | None = None
    top_n: int
    fallback_used: bool = False
    recommendations: list[RecommendationItem]


class _MLState:
    cf_model: CollaborativeFilteringRecommender | None = None
    hybrid_engine: HybridRecommender | None = None
    categories_df: Any = None
    category_slices: dict[str, Any] = {}
    item_to_category: dict[str, str] = {}
    popularity_rows: list[dict[str, Any]] = []


state = _MLState()


def _load_models() -> None:
    categories_df = load_product_categories(CATEGORIES_PATH)
    state.categories_df = categories_df
    state.item_to_category = dict(
        zip(categories_df["product_id"], categories_df["category_id"])
    )
    state.category_slices = {
        cat_id: group.reset_index(drop=True)
        for cat_id, group in categories_df.groupby("category_id", sort=False)
    }

    events_df = load_events(EVENTS_PATH)

    cf_model = None
    if MODEL_PATH.exists():
        main_mod = sys.modules.get("__main__")
        added_attr = False
        try:
            if main_mod is not None and not hasattr(main_mod, "CollaborativeFilteringRecommender"):
                setattr(main_mod, "CollaborativeFilteringRecommender", CollaborativeFilteringRecommender)
                added_attr = True
            cf_model = CollaborativeFilteringRecommender.load(MODEL_PATH)
        except Exception:
            cf_model = None
        finally:
            if added_attr and main_mod is not None:
                delattr(main_mod, "CollaborativeFilteringRecommender")

    if cf_model is None:
        cf_model = CollaborativeFilteringRecommender()
        cf_model.fit(events_df)
    state.cf_model = cf_model

    hybrid = HybridRecommender()
    hybrid.fit(events_df, product_categories=categories_df, collaborative_model=cf_model)
    state.hybrid_engine = hybrid

    pop_counts = calculate_event_counts(events_df)
    pop_norm = normalize_counts(pop_counts)
    pop_df = calculate_popularity_score(pop_counts, pop_norm)
    state.popularity_rows = pop_df.head(100).to_dict(orient="records")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    _load_models()
    yield


app = FastAPI(
    title="ShopMate Recommendation Service",
    description="HTTP API exposing ShopMate's Popularity, Content-Based, Collaborative Filtering, and Hybrid algorithms.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "UP" if state.hybrid_engine is not None else "LOADING",
        "model_loaded": state.cf_model is not None,
        "hybrid_ready": state.hybrid_engine is not None,
        "categories_loaded": len(state.item_to_category),
        "matrix_stats": state.cf_model.get_matrix_stats() if state.cf_model else {},
        "popularity_cache_exists": POPULARITY_CSV_PATH.exists(),
    }


@app.get("/recommendations/popular", response_model=RecommendationResponse)
def get_popular_recommendations(
    top_n: int = Query(default=10, ge=1, le=50),
) -> RecommendationResponse:
    if not state.popularity_rows:
        raise HTTPException(status_code=503, detail="Popularity model is not loaded yet.")

    rows = state.popularity_rows[:top_n]
    items = [
        RecommendationItem(
            product_id=str(row["product_id"]),
            score=float(row["popularity_score"]),
            algorithm="popularity",
            popularity_score=float(row["popularity_score"]),
            views=int(row["views"]),
            cart_additions=int(row["cart_additions"]),
            purchases=int(row["purchases"]),
        )
        for row in rows
    ]
    return RecommendationResponse(
        algorithm="popularity",
        top_n=top_n,
        fallback_used=False,
        recommendations=items,
    )


@app.get("/recommendations/similar/{product_id}", response_model=RecommendationResponse)
def get_similar_recommendations(
    product_id: str,
    top_n: int = Query(default=10, ge=1, le=50),
) -> RecommendationResponse:
    if state.categories_df is None:
        raise HTTPException(status_code=503, detail="Content-based categories are not loaded yet.")

    cat_id = state.item_to_category.get(str(product_id))
    if cat_id is None:
        return RecommendationResponse(
            algorithm="content_based",
            seed_product_id=str(product_id),
            top_n=top_n,
            fallback_used=False,
            recommendations=[],
        )

    cat_slice = state.category_slices.get(cat_id)
    similar_ids = recommend_similar_products(
        product_id=str(product_id),
        product_categories=cat_slice,
        top_n=top_n,
    )
    items = [
        RecommendationItem(
            product_id=str(pid),
            score=1.0 / (idx + 1),
            algorithm="content_based",
            content_based_score=1.0 / (idx + 1),
        )
        for idx, pid in enumerate(similar_ids)
    ]
    return RecommendationResponse(
        algorithm="content_based",
        seed_product_id=str(product_id),
        top_n=top_n,
        fallback_used=False,
        recommendations=items,
    )


@app.get("/recommendations/collaborative/{user_id}", response_model=RecommendationResponse)
def get_collaborative_recommendations(
    user_id: str,
    top_n: int = Query(default=10, ge=1, le=50),
) -> RecommendationResponse:
    if state.cf_model is None:
        raise HTTPException(status_code=503, detail="Collaborative filtering model is not loaded yet.")

    df = state.cf_model.recommend(user_id=user_id, top_n=top_n, fallback_to_popular=True)
    items = [
        RecommendationItem(
            product_id=str(row["product_id"]),
            score=float(row["cf_score"]),
            algorithm="collaborative",
            collaborative_score=float(row["cf_score"]),
            sources=str(row["source"]),
            fallback_used=str(row["source"]) == "popularity_fallback",
        )
        for _, row in df.iterrows()
    ]
    fallback_used = all(item.fallback_used for item in items) if items else True
    return RecommendationResponse(
        algorithm="collaborative",
        user_id=str(user_id),
        top_n=top_n,
        fallback_used=fallback_used,
        recommendations=items,
    )


@app.get("/recommendations/hybrid/{user_id}", response_model=RecommendationResponse)
def get_hybrid_recommendations(
    user_id: str,
    top_n: int = Query(default=10, ge=1, le=50),
) -> RecommendationResponse:
    if state.hybrid_engine is None:
        raise HTTPException(status_code=503, detail="Hybrid recommendation engine is not loaded yet.")

    df = state.hybrid_engine.recommend(user_id=user_id, top_n=top_n)
    items = [
        RecommendationItem(
            product_id=str(row["product_id"]),
            score=float(row["hybrid_score"]),
            algorithm="hybrid",
            collaborative_score=float(row["collaborative_score"]),
            content_based_score=float(row["content_based_score"]),
            popularity_score=float(row["popularity_score"]),
            sources=str(row["sources"]),
            fallback_used=bool(row["fallback_used"]),
        )
        for _, row in df.iterrows()
    ]
    fallback_used = all(item.fallback_used for item in items) if items else True
    return RecommendationResponse(
        algorithm="hybrid",
        user_id=str(user_id),
        top_n=top_n,
        fallback_used=fallback_used,
        recommendations=items,
    )
