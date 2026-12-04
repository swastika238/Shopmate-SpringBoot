import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request

from .config import get_settings
from .rag.service import ChatService
from .schemas import ChatRequest, ChatResponse, HealthResponse, IngestResponse

logger = logging.getLogger("shopmate-chatbot")


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    service = ChatService(settings)
    if service.store.count() == 0:
        docs, chunks = service.reindex()
        logger.info("Indexed %d documents (%d chunks)", docs, chunks)
    app.state.service = service
    yield


app = FastAPI(title="ShopMate Chatbot API", version="1.0.0", lifespan=lifespan)


@app.get("/health", response_model=HealthResponse)
def health(request: Request):
    svc: ChatService = request.app.state.service
    return HealthResponse(
        status="ok",
        chunks_indexed=svc.store.count(),
        llm_provider=svc.s.llm_provider,
        embedding_provider=svc.s.embedding_provider,
    )


@app.post("/chat", response_model=ChatResponse)
def chat(body: ChatRequest, request: Request):
    svc: ChatService = request.app.state.service
    try:
        return svc.ask(body.question, [m.model_dump() for m in body.history])
    except Exception:
        logger.exception("Chat failed")
        raise HTTPException(status_code=502, detail="Chatbot failed to generate an answer")


@app.post("/ingest", response_model=IngestResponse)
def ingest(request: Request):
    """Re-read everything in data/docs and rebuild the vector index."""
    docs, chunks = request.app.state.service.reindex()
    return IngestResponse(documents=docs, chunks=chunks)
