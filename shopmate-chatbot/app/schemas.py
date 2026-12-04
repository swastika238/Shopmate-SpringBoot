from typing import List, Optional

from pydantic import BaseModel, Field


class HistoryMessage(BaseModel):
    role: str = Field(pattern="^(user|assistant)$")
    content: str


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    # Optional: the Java service can send recent turns so follow-ups work.
    # The Python API itself is stateless.
    history: List[HistoryMessage] = Field(default_factory=list, max_length=20)


class Source(BaseModel):
    source: str
    score: float
    snippet: str


class ChatResponse(BaseModel):
    answer: str
    sources: List[Source]
    grounded: bool  # False when nothing relevant was found in the docs


class IngestResponse(BaseModel):
    documents: int
    chunks: int


class HealthResponse(BaseModel):
    status: str
    chunks_indexed: int
    llm_provider: str
    embedding_provider: str
    detail: Optional[str] = None
