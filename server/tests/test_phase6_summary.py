from unittest.mock import AsyncMock, patch

import pytest

from app.db.models.summary import ActionItem, Summary
from app.websocket.handlers import _update_meeting_summary


class _RecordingManager:
    """Minimal ConnectionManager stand-in that records broadcast calls."""

    def __init__(self) -> None:
        self.broadcasts: list[dict] = []

    async def broadcast(
        self,
        room_code: str,
        message: dict,
        *,
        exclude=None,
    ) -> None:
        self.broadcasts.append(message)


@pytest.mark.asyncio
async def test_summary_endpoint_returns_persisted_summary(client) -> None:
    host = await client.post(
        "/api/auth/register",
        json={
            "name": "Host",
            "email": "summary-host@example.com",
            "password": "password123",
        },
    )
    host_token = host.json()["access_token"]
    host_headers = {"Authorization": f"Bearer {host_token}"}

    room = await client.post(
        "/api/rooms",
        json={"title": "Summary test"},
        headers=host_headers,
    )
    meeting_id = room.json()["id"]

    summary = Summary(
        meeting_id=meeting_id,
        live_summary="We discussed the project timeline.",
        action_items=[
            ActionItem(text="Send the report", owner="Alice"),
            ActionItem(text="Review the PR"),
        ],
        decisions=["We will use FastAPI for the backend."],
    )
    await summary.insert()

    response = await client.get(
        f"/api/meetings/{meeting_id}/summary",
        headers=host_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["live_summary"] == "We discussed the project timeline."
    assert len(data["action_items"]) == 2
    assert data["action_items"][0]["text"] == "Send the report"
    assert data["action_items"][0]["owner"] == "Alice"
    assert len(data["decisions"]) == 1
    assert "FastAPI" in data["decisions"][0]


@pytest.mark.asyncio
async def test_summary_endpoint_returns_404_when_no_summary(client) -> None:
    host = await client.post(
        "/api/auth/register",
        json={
            "name": "Host",
            "email": "no-summary-host@example.com",
            "password": "password123",
        },
    )
    host_token = host.json()["access_token"]
    host_headers = {"Authorization": f"Bearer {host_token}"}

    room = await client.post(
        "/api/rooms",
        json={"title": "No summary"},
        headers=host_headers,
    )
    meeting_id = room.json()["id"]

    response = await client.get(
        f"/api/meetings/{meeting_id}/summary",
        headers=host_headers,
    )
    assert response.status_code == 404


@pytest.mark.asyncio
async def test_update_meeting_summary_persists_and_broadcasts(client) -> None:
    host = await client.post(
        "/api/auth/register",
        json={
            "name": "Host",
            "email": "update-summary-host@example.com",
            "password": "password123",
        },
    )
    host_token = host.json()["access_token"]
    host_headers = {"Authorization": f"Bearer {host_token}"}

    room = await client.post(
        "/api/rooms",
        json={"title": "Update summary test"},
        headers=host_headers,
    )
    meeting_id = room.json()["id"]

    # Insert a transcript segment
    from app.db.models.transcript import Transcript

    await Transcript(
        meeting_id=meeting_id,
        speaker_id=host.json()["user"]["id"],
        text="We decided to ship the feature next week.",
        start_time=0.0,
        end_time=5.0,
    ).insert()

    manager = _RecordingManager()

    # Mock the LangGraph graph to return controlled results
    async def mock_ainvoke(state):
        return {
            "live_summary": "The team discussed shipping the feature next week.",
            "action_items": [{"text": "Ship the feature", "owner": None}],
            "decisions": ["Feature will ship next week."],
        }

    with patch("app.websocket.handlers.summary_graph") as mock_graph:
        mock_graph.ainvoke = AsyncMock(side_effect=mock_ainvoke)
        await _update_meeting_summary(manager, "TESTCODE", meeting_id)

    # Check broadcast
    assert len(manager.broadcasts) == 1
    update = manager.broadcasts[0]
    assert update["type"] == "summary-update"
    assert "shipping the feature" in update["live_summary"]
    assert len(update["action_items"]) == 1
    assert update["action_items"][0]["text"] == "Ship the feature"
    assert len(update["decisions"]) == 1

    # Check persistence via REST endpoint
    response = await client.get(
        f"/api/meetings/{meeting_id}/summary",
        headers=host_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert "shipping the feature" in data["live_summary"]
    assert len(data["action_items"]) == 1
    assert data["decisions"][0] == "Feature will ship next week."


@pytest.mark.asyncio
async def test_finalize_meeting_summary_persists_final_result(client) -> None:
    host = await client.post(
        "/api/auth/register",
        json={
            "name": "Host",
            "email": "finalize-summary-host@example.com",
            "password": "password123",
        },
    )
    host_token = host.json()["access_token"]
    host_headers = {"Authorization": f"Bearer {host_token}"}

    room = await client.post(
        "/api/rooms",
        json={"title": "Finalize summary test"},
        headers=host_headers,
    )
    meeting_id = room.json()["id"]

    from app.db.models.transcript import Transcript

    await Transcript(
        meeting_id=meeting_id,
        speaker_id=host.json()["user"]["id"],
        text="The team decided to ship on Friday.",
        start_time=0.0,
        end_time=5.0,
    ).insert()

    async def mock_ainvoke(state):
        return {
            "live_summary": "The team discussed the Friday release.",
            "action_items": [{"text": "Prepare the release", "owner": "Alice"}],
            "decisions": ["Ship on Friday."],
        }

    with (
        patch("app.api.routes.meetings.summary_graph") as mock_graph,
        patch(
            "app.api.routes.meetings.generate_final_summary",
            new_callable=AsyncMock,
            return_value="Final: The team decided to ship on Friday.",
        ),
    ):
        mock_graph.ainvoke = AsyncMock(side_effect=mock_ainvoke)
        response = await client.post(
            f"/api/meetings/{meeting_id}/summary/finalize",
            headers=host_headers,
        )

    assert response.status_code == 200
    data = response.json()
    assert data["final_summary"] == "Final: The team decided to ship on Friday."
    assert data["live_summary"] == "The team discussed the Friday release."
    assert data["action_items"][0]["text"] == "Prepare the release"
    assert data["decisions"][0] == "Ship on Friday."


@pytest.mark.asyncio
async def test_update_meeting_summary_deduplicates_action_items(client) -> None:
    host = await client.post(
        "/api/auth/register",
        json={
            "name": "Host",
            "email": "dedup-host@example.com",
            "password": "password123",
        },
    )
    host_token = host.json()["access_token"]
    host_headers = {"Authorization": f"Bearer {host_token}"}

    room = await client.post(
        "/api/rooms",
        json={"title": "Dedup test"},
        headers=host_headers,
    )
    meeting_id = room.json()["id"]

    # Pre-existing summary with an action item
    summary = Summary(
        meeting_id=meeting_id,
        live_summary="",
        action_items=[ActionItem(text="Ship the feature")],
    )
    await summary.insert()

    from app.db.models.transcript import Transcript

    await Transcript(
        meeting_id=meeting_id,
        speaker_id="someone",
        text="More discussion.",
        start_time=0.0,
        end_time=5.0,
    ).insert()

    manager = _RecordingManager()

    # Graph returns the same action item + a new one
    async def mock_ainvoke(state):
        return {
            "live_summary": "Updated summary.",
            "action_items": [
                {"text": "Ship the feature", "owner": None},
                {"text": "Write tests", "owner": "Bob"},
            ],
            "decisions": [],
        }

    with patch("app.websocket.handlers.summary_graph") as mock_graph:
        mock_graph.ainvoke = AsyncMock(side_effect=mock_ainvoke)
        await _update_meeting_summary(manager, "TESTCODE", meeting_id)

    response = await client.get(
        f"/api/meetings/{meeting_id}/summary",
        headers=host_headers,
    )
    data = response.json()
    texts = [item["text"] for item in data["action_items"]]
    assert texts.count("Ship the feature") == 1
    assert "Write tests" in texts
