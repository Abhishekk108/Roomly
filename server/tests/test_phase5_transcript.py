import base64
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.db.models.transcript import Transcript
from app.main import app
from app.websocket.handlers import _process_audio_chunk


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
async def test_transcript_endpoint_returns_persisted_segments(client) -> None:
    host = await client.post(
        "/api/auth/register",
        json={
            "name": "Host",
            "email": "transcript-host@example.com",
            "password": "password123",
        },
    )
    host_token = host.json()["access_token"]
    host_headers = {"Authorization": f"Bearer {host_token}"}
    host_id = host.json()["user"]["id"]

    room = await client.post(
        "/api/rooms",
        json={"title": "Transcript test"},
        headers=host_headers,
    )
    meeting_id = room.json()["id"]

    await Transcript(
        meeting_id=meeting_id,
        speaker_id=host_id,
        text="Hello everyone",
        start_time=0.0,
        end_time=5.0,
    ).insert()
    await Transcript(
        meeting_id=meeting_id,
        speaker_id=host_id,
        text="Let's begin",
        start_time=5.0,
        end_time=10.0,
    ).insert()

    response = await client.get(
        f"/api/meetings/{meeting_id}/transcript",
        headers=host_headers,
    )
    assert response.status_code == 200
    segments = response.json()
    assert len(segments) == 2
    assert segments[0]["text"] == "Hello everyone"
    assert segments[0]["start_time"] == 0.0
    assert segments[1]["text"] == "Let's begin"
    assert segments[1]["start_time"] == 5.0


@pytest.mark.asyncio
async def test_process_audio_chunk_transcribes_broadcasts_and_persists(client) -> None:
    host = await client.post(
        "/api/auth/register",
        json={
            "name": "Host",
            "email": "audio-host@example.com",
            "password": "password123",
        },
    )
    host_token = host.json()["access_token"]
    host_headers = {"Authorization": f"Bearer {host_token}"}
    host_id = host.json()["user"]["id"]

    room = await client.post(
        "/api/rooms",
        json={"title": "Audio test"},
        headers=host_headers,
    )
    room_code = room.json()["room_code"]
    meeting_id = room.json()["id"]

    manager = _RecordingManager()
    audio_data = base64.b64encode(b"fake-audio-data").decode()
    message = {
        "type": "audio-chunk",
        "data": audio_data,
        "mime_type": "audio/webm",
        "sender_id": host_id,
    }

    with patch(
        "app.websocket.handlers.transcribe_audio",
        new_callable=AsyncMock,
        return_value="This is a test transcription",
    ):
        await _process_audio_chunk(manager, room_code, message, get_settings())

    # First broadcast: transcript-update
    assert manager.broadcasts[0]["type"] == "transcript-update"
    assert manager.broadcasts[0]["text"] == "This is a test transcription"
    assert manager.broadcasts[0]["speaker_id"] == host_id

    # Second broadcast: summary-update (triggered after transcript)
    assert manager.broadcasts[1]["type"] == "summary-update"

    history = await client.get(
        f"/api/meetings/{meeting_id}/transcript",
        headers=host_headers,
    )
    assert history.status_code == 200
    segments = history.json()
    assert len(segments) == 1
    assert segments[0]["text"] == "This is a test transcription"
    assert segments[0]["speaker_id"] == host_id


@pytest.mark.asyncio
async def test_process_audio_chunk_skips_empty_transcription(client) -> None:
    host = await client.post(
        "/api/auth/register",
        json={
            "name": "Host",
            "email": "nokey-host@example.com",
            "password": "password123",
        },
    )
    host_token = host.json()["access_token"]
    host_headers = {"Authorization": f"Bearer {host_token}"}
    host_id = host.json()["user"]["id"]

    room = await client.post(
        "/api/rooms",
        json={"title": "No key test"},
        headers=host_headers,
    )
    room_code = room.json()["room_code"]
    meeting_id = room.json()["id"]

    manager = _RecordingManager()
    audio_data = base64.b64encode(b"fake-audio-data").decode()
    message = {
        "type": "audio-chunk",
        "data": audio_data,
        "mime_type": "audio/webm",
        "sender_id": host_id,
    }

    with patch(
        "app.websocket.handlers.transcribe_audio",
        new_callable=AsyncMock,
        return_value="",
    ):
        await _process_audio_chunk(manager, room_code, message, get_settings())

    assert manager.broadcasts == []

    history = await client.get(
        f"/api/meetings/{meeting_id}/transcript",
        headers=host_headers,
    )
    assert history.status_code == 200
    assert history.json() == []
