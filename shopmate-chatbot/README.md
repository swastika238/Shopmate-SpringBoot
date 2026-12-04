# ShopMate Chatbot (Python / FastAPI / RAG)

Answers customer questions using ShopMate's own documents.
Flow: question -> embed -> ChromaDB similarity search -> LLM answers using only the retrieved text.

## 1. Setup in VS Code

```bash
cd shopmate-chatbot
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # Windows: copy .env.example .env
```
In VS Code: `Ctrl+Shift+P` -> **Python: Select Interpreter** -> pick `.venv`.

Edit `.env`:
- **Claude:** set `LLM_PROVIDER=anthropic` and `ANTHROPIC_API_KEY=...`
- **Free/local:** install Ollama, run `ollama pull llama3.2`, set `LLM_PROVIDER=ollama`
- **No LLM (retrieval-only test):** `LLM_PROVIDER=none`

## 2. Run

```bash
uvicorn app.main:app --reload --port 8000
```
(or press F5 in VS Code). First start downloads the embedding model (~90 MB) and indexes `data/docs/`.
Interactive docs: http://localhost:8000/docs

## 3. Teach it about ShopMate

Put `.md` / `.txt` files in `data/docs/` (the 5 included are **sample content, replace with your real policies**), then:

```bash
curl -X POST http://localhost:8000/ingest
```

## 4. Test independently

```bash
curl http://localhost:8000/health

curl -X POST http://localhost:8000/chat -H "Content-Type: application/json" \
  -d '{"question": "Can I return an item after 3 weeks?"}'

pytest          # offline tests: no API key or model download needed
```

## API contract (for your Java integration)

`POST /chat`
```json
// request
{ "question": "How long does shipping take?",
  "history": [ {"role": "user", "content": "..."}, {"role": "assistant", "content": "..."} ] }  // history optional

// response 200
{ "answer": "Standard shipping takes 3-5 business days...",
  "sources": [ {"source": "shipping.md", "score": 0.71, "snippet": "..."} ],
  "grounded": true }
```
- `grounded: false` means nothing relevant was found; the answer is a safe fallback message.
- Errors: `422` invalid input (empty question, >2000 chars), `502` LLM failure.
- The API is **stateless**. Keep conversation history in your Java service and send recent turns as `history`.

`GET /health` -> `{status, chunks_indexed, llm_provider, embedding_provider}` (use for gateway health checks)
`POST /ingest` -> `{documents, chunks}` (rebuilds the index)

## Project layout
```
app/main.py            FastAPI endpoints
app/config.py          settings from .env
app/schemas.py         request/response models
app/rag/embeddings.py  sentence-transformers (+ offline hash embedder for tests)
app/rag/vector_store.py ChromaDB wrapper
app/rag/ingest.py      chunking + indexing
app/rag/llm.py         Claude / Ollama / none
app/rag/service.py     retrieve -> filter by MIN_SCORE -> generate
data/docs/             knowledge base
tests/                 pytest suite
```

## Notes
- Tune `MIN_SCORE` (default 0.3) if it refuses too often (lower it) or answers off-topic (raise it).
- Before exposing beyond your internal network, add auth (e.g., an API-key header checked at the gateway).
