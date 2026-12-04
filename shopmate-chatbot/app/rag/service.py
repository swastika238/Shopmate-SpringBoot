from typing import Dict, List

from ..config import Settings
from ..schemas import ChatResponse, Source
from .embeddings import get_embedder
from .ingest import ingest_directory
from .llm import LLM
from .vector_store import VectorStore

FALLBACK = (
    "Sorry, I don't have information about that. Please contact ShopMate support "
    "and they'll be happy to help."
)


class ChatService:
    def __init__(self, settings: Settings):
        self.s = settings
        self.embedder = get_embedder(settings.embedding_provider, settings.embedding_model)
        self.store = VectorStore(settings.chroma_dir, settings.collection_name)
        self.llm = LLM(settings)

    def reindex(self):
        return ingest_directory(
            self.s.docs_dir, self.store, self.embedder,
            self.s.chunk_size, self.s.chunk_overlap,
        )

    def ask(self, question: str, history: List[Dict]) -> ChatResponse:
        hits = self.store.query(self.embedder.embed([question])[0], self.s.top_k)
        hits = [h for h in hits if h["score"] >= self.s.min_score]
        if not hits:
            return ChatResponse(answer=FALLBACK, sources=[], grounded=False)

        answer = self.llm.generate(question, [h["text"] for h in hits], history)
        sources = [
            Source(source=h["source"], score=round(h["score"], 3), snippet=h["text"][:200])
            for h in hits
        ]
        return ChatResponse(answer=answer, sources=sources, grounded=True)
