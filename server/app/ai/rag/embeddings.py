"""LangGraph node: generate embeddings via sentence-transformers.

Uses the ``all-MiniLM-L6-v2`` model which produces 384-dimensional vectors.
The model is loaded lazily on first use and cached.  Because the model
runs synchronously (CPU-bound), encoding is offloaded to a thread via
``asyncio.to_thread`` so the event loop is not blocked.

Both the indexing pipeline (embedding chunks) and the query pipeline
(embedding the question) use this module.
"""

import asyncio
import logging

from app.core.config import get_settings
from app.ai.rag.state import RagIndexState

logger = logging.getLogger(__name__)

_model = None
_model_name = "all-MiniLM-L6-v2"


def _get_model():
    """Return a lazily-initialised SentenceTransformer (cached)."""
    global _model
    global _model_name
    if _model is None:
        from sentence_transformers import SentenceTransformer

        _model_name = get_settings().embedding_model
        _model = SentenceTransformer(_model_name)
    return _model


def _encode_sync(texts: str | list[str]) -> list[list[float]]:
    """Synchronous helper that runs inside a thread."""
    model = _get_model()
    result = model.encode(texts, convert_to_numpy=True)
    if isinstance(texts, str):
        return [result.tolist()]
    return result.tolist()


async def embed_texts(texts: list[str]) -> list[list[float]]:
    """Embed a list of texts, returning 384-dim vectors."""
    if not texts:
        return []
    try:
        return await asyncio.to_thread(_encode_sync, texts)
    except Exception as exc:  # noqa: BLE001
        logger.warning("Embedding generation failed: %s", exc)
        return []


async def embed_query(query: str) -> list[float]:
    """Embed a single query string, returning a 384-dim vector."""
    try:
        result = await asyncio.to_thread(_encode_sync, query)
        return result[0]
    except Exception as exc:  # noqa: BLE001
        logger.warning("Query embedding failed: %s", exc)
        return []


async def preload_embedding_model() -> bool:
    """Load the embedding model once during application startup."""
    try:
        await asyncio.to_thread(_get_model)
        logger.info("Embedding model '%s' loaded", _model_name)
        return True
    except Exception as exc:  # noqa: BLE001
        logger.warning("Embedding model preload failed: %s", exc)
        return False


async def generate_embeddings(state: RagIndexState) -> dict:
    """LangGraph node that embeds all chunks from the indexing state."""
    chunks = state.get("chunks", [])
    embeddings = await embed_texts(chunks)
    return {"embeddings": embeddings}
