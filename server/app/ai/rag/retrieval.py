"""Retrieve transcript context from Qdrant with optional meeting filtering."""

import asyncio
import logging
from uuid import uuid4

from app.ai.rag.chunking import chunk_text
from app.ai.rag.embeddings import embed_query, embed_texts
from app.core.config import get_settings

logger = logging.getLogger(__name__)


def _get_qdrant_client():
    from qdrant_client import QdrantClient

    settings = get_settings()
    if not settings.qdrant_url:
        return None
    return QdrantClient(
        url=settings.qdrant_url,
        api_key=settings.qdrant_api_key or None,
        check_compatibility=False,
    )


async def ensure_collection() -> bool:
    from qdrant_client.http.models import Distance, VectorParams

    client = _get_qdrant_client()
    if client is None:
        return False
    try:
        if not await asyncio.to_thread(
            client.collection_exists,
            "roomly_transcripts",
        ):
            await asyncio.to_thread(
                client.create_collection,
                collection_name="roomly_transcripts",
                vectors_config=VectorParams(size=384, distance=Distance.COSINE),
            )
        return True
    except Exception as exc:  # noqa: BLE001
        logger.warning("Qdrant collection setup failed: %s", exc)
        return False


async def index_transcript_chunk(
    meeting_id: str,
    speaker_id: str,
    timestamp: float,
    text: str,
) -> int:
    if not text.strip():
        return 0
    if not await ensure_collection():
        return 0

    chunks = chunk_text(text)
    embeddings = await embed_texts(chunks)
    if not embeddings:
        return 0

    from qdrant_client.http.models import PointStruct

    client = _get_qdrant_client()
    points = [
        PointStruct(
            id=str(uuid4()),
            vector=embedding,
            payload={
                "meetingId": meeting_id,
                "speaker": speaker_id,
                "timestamp": timestamp,
                "text": chunk,
            },
        )
        for chunk, embedding in zip(chunks, embeddings, strict=True)
    ]
    try:
        await asyncio.to_thread(
            client.upsert,
            collection_name="roomly_transcripts",
            points=points,
        )
        return len(points)
    except Exception as exc:  # noqa: BLE001
        logger.warning("Qdrant transcript indexing failed: %s", exc)
        return 0


async def retrieve_context(
    query: str,
    meeting_id: str | None = None,
    limit: int = 5,
) -> list[dict]:
    from qdrant_client.http.models import FieldCondition, Filter, MatchValue

    query_embedding = await embed_query(query)
    if not query_embedding:
        return []

    client = _get_qdrant_client()
    if client is None:
        return []

    query_filter = None
    if meeting_id:
        query_filter = Filter(
            must=[
                FieldCondition(
                    key="meetingId",
                    match=MatchValue(value=meeting_id),
                )
            ]
        )

    try:
        response = await asyncio.to_thread(
            client.query_points,
            collection_name="roomly_transcripts",
            query=query_embedding,
            query_filter=query_filter,
            limit=limit,
            with_payload=True,
        )
        return [
            {
                "meetingId": result.payload.get("meetingId"),
                "speaker": result.payload.get("speaker"),
                "timestamp": result.payload.get("timestamp"),
                "text": result.payload.get("text"),
                "score": result.score,
            }
            for result in response.points
            if result.payload
        ]
    except Exception as exc:  # noqa: BLE001
        logger.warning("Qdrant retrieval failed: %s", exc)
        return []
