import pytest_asyncio
from beanie import init_beanie
from httpx import ASGITransport, AsyncClient
from mongomock_motor import AsyncMongoMockClient

from app.db.models import ChatMessage, Meeting, Summary, Transcript, User
from app.main import app


@pytest_asyncio.fixture
async def client():
    mongo_client = AsyncMongoMockClient()
    await init_beanie(
        database=mongo_client["roomly_test"],
        document_models=[User, Meeting, ChatMessage, Transcript, Summary],
    )
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://testserver",
    ) as test_client:
        yield test_client
    await mongo_client.drop_database("roomly_test")
    mongo_client.close()
