from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from beanie import init_beanie
from motor.motor_asyncio import AsyncIOMotorClient

from app.core.config import get_settings
from app.db.models import Meeting, User


@asynccontextmanager
async def database_lifespan() -> AsyncIterator[None]:
    settings = get_settings()
    client = AsyncIOMotorClient(
        settings.mongodb_uri,
        serverSelectionTimeoutMS=2000,
    )
    await init_beanie(
        database=client[settings.mongodb_database],
        document_models=[User, Meeting],
    )
    try:
        yield
    finally:
        client.close()
