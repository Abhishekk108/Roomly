from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from beanie import init_beanie
from motor.motor_asyncio import AsyncIOMotorClient

from app.ai.rag.embeddings import preload_embedding_model
from app.ai.rag.retrieval import ensure_collection
from app.core.config import get_settings
from app.db.models import ChatMessage, Meeting, Summary, Transcript, User


@asynccontextmanager
async def database_lifespan(*_: object, **__: object) -> AsyncGenerator[None, None]:
    settings = get_settings()
    client = AsyncIOMotorClient(
        settings.mongodb_uri,
        serverSelectionTimeoutMS=2000,
    )
    await init_beanie(
        database=client[settings.mongodb_database],
        document_models=[User, Meeting, ChatMessage, Transcript, Summary],
    )
    await ensure_collection()
    if settings.preload_embeddings:
        await preload_embedding_model()
    try:
        yield
    finally:
        client.close()
