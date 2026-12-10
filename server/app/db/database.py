from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from beanie import init_beanie
from motor.motor_asyncio import AsyncIOMotorClient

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
    try:
        yield
    finally:
        client.close()
