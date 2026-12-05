from unittest.mock import AsyncMock, patch

import pytest

from app.ai.rag.chunking import chunk_text


def test_chunk_text_stays_within_rag_limits() -> None:
    text = ("A complete meeting sentence. " * 40).strip()
    chunks = chunk_text(text)
    assert chunks
    assert all(len(chunk) <= 800 for chunk in chunks)


@pytest.mark.asyncio
async def test_ask_ai_returns_grounded_answer_and_citations(client) -> None:
    registration = await client.post(
        "/api/auth/register",
        json={
            "name": "User",
            "email": "rag@example.com",
            "password": "password123",
        },
    )
    headers = {
        "Authorization": f"Bearer {registration.json()['access_token']}",
    }

    room = await client.post(
        "/api/rooms",
        json={"title": "RAG room"},
        headers=headers,
    )
    meeting_id = room.json()["id"]
    chunks = [
        {
            "meetingId": meeting_id,
            "speaker": "user-1",
            "timestamp": 12.0,
            "text": "The team decided to ship Friday.",
        }
    ]

    with (
        patch(
            "app.api.routes.ai.retrieve_context",
            new_callable=AsyncMock,
            return_value=chunks,
        ),
        patch(
            "app.api.routes.ai.generate_grounded_answer",
            new_callable=AsyncMock,
            return_value=(
                "The team decided to ship Friday.",
                chunks,
            ),
        ),
    ):
        response = await client.post(
            "/api/ai/ask",
            json={
                "query": "When will the team ship?",
                "meeting_id": meeting_id,
            },
            headers=headers,
        )

    assert response.status_code == 200
    data = response.json()
    assert "ship Friday" in data["answer"]
    assert data["citations"][0]["meetingId"] == meeting_id
    assert data["citations"][0]["timestamp"] == 12.0


@pytest.mark.asyncio
async def test_ask_ai_rejects_unknown_meeting(client) -> None:
    registration = await client.post(
        "/api/auth/register",
        json={
            "name": "User",
            "email": "rag-missing@example.com",
            "password": "password123",
        },
    )
    headers = {
        "Authorization": f"Bearer {registration.json()['access_token']}",
    }
    response = await client.post(
        "/api/ai/ask",
        json={"query": "What was decided?", "meeting_id": "missing"},
        headers=headers,
    )
    assert response.status_code == 404
