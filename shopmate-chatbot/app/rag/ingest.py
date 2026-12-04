import hashlib
import re
from pathlib import Path
from typing import List, Tuple

from .embeddings import Embedder
from .vector_store import VectorStore


def chunk_text(text: str, size: int, overlap: int) -> List[str]:
    """Pack paragraphs into chunks of ~size chars; slide a window over huge paragraphs."""
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    chunks, current = [], ""
    for p in paragraphs:
        if len(current) + len(p) + 2 <= size:
            current = f"{current}\n\n{p}".strip()
            continue
        if current:
            chunks.append(current)
            current = ""
        if len(p) <= size:
            current = p
        else:
            step = max(size - overlap, 1)
            for i in range(0, len(p), step):
                chunks.append(p[i : i + size])
    if current:
        chunks.append(current)
    return chunks


def ingest_directory(
    docs_dir: Path,
    store: VectorStore,
    embedder: Embedder,
    chunk_size: int,
    chunk_overlap: int,
) -> Tuple[int, int]:
    """Rebuild the index from every .md/.txt file. Returns (documents, chunks)."""
    files = sorted(
        p for p in docs_dir.glob("**/*") if p.suffix.lower() in {".md", ".txt"}
    )
    ids, texts, metas = [], [], []
    for f in files:
        rel = str(f.relative_to(docs_dir))
        for i, chunk in enumerate(
            chunk_text(f.read_text(encoding="utf-8"), chunk_size, chunk_overlap)
        ):
            ids.append(hashlib.md5(f"{rel}:{i}".encode()).hexdigest())
            texts.append(chunk)
            metas.append({"source": rel, "chunk": i})

    store.reset()
    if texts:
        store.add(ids, texts, embedder.embed(texts), metas)
    return len(files), len(texts)
