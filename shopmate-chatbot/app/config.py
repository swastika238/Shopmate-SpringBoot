from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BASE_DIR / ".env", extra="ignore")

    docs_dir: Path = BASE_DIR / "data" / "docs"
    chroma_dir: Path = BASE_DIR / "chroma_db"
    collection_name: str = "shopmate_docs"

    embedding_provider: str = "sentence-transformers"  # sentence-transformers | hash
    embedding_model: str = "all-MiniLM-L6-v2"

    llm_provider: str = "anthropic"  # anthropic | ollama | none
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-sonnet-5-5"
    ollama_url: str = "http://localhost:11434"
    ollama_model: str = "llama3.2"

    top_k: int = 4
    min_score: float = 0.3  # cosine similarity below this = "not in the docs"
    chunk_size: int = 800
    chunk_overlap: int = 120


@lru_cache
def get_settings() -> Settings:
    return Settings()
