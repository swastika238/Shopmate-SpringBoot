import os
import tempfile

# Configure BEFORE the app is imported: offline embeddings, no LLM, throwaway DB.
os.environ["EMBEDDING_PROVIDER"] = "hash"
os.environ["LLM_PROVIDER"] = "none"
os.environ["MIN_SCORE"] = "0.1"
os.environ["CHROMA_DIR"] = tempfile.mkdtemp()

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c
