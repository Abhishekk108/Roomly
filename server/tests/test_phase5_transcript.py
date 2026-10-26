import base64
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from app.db.models.transcript import Transcript
from app.main import app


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
async def test_audio_chunk_transcribes_broadcasts_and_persists(client) -> None:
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

    guest = await client.post(
        "/api/auth/register",
        json={
            "name": "Guest",
            "email": "audio-guest@example.com",
            "password": "password123",
        },
    )
    guest_token = guest.json()["access_token"]
    await client.post(
        f"/api/rooms/{room_code}/join",
        headers={"Authorization": f"Bearer {guest_token}"},
    )

    audio_bytes = base64.b64encode(b"fake-audio-data").decode()

    sync_client = TestClient(app)
    with patch(
        "app.websocket.handlers.transcribe_audio",
        new_callable=AsyncMock,
        return_value="This is a test transcription",
    ):
        with sync_client.websocket_connect(f"/ws/{room_code}?token={host_token}") as host_socket:
            with sync_client.websocket_connect(f"/ws/{room_code}?token={guest_token}") as guest_socket:
                guest_socket.receive_json()
                host_socket.receive_json()

                host_socket.send_json({
                    "type": "audio-chunk",
                    "data": audio_bytes,
                    "mime_type": "audio/webm",
                })

                guest_message = guest_socket.receive_json()
                assert guest_message["type"] == "transcript-update"
                assert guest_message["text"] == "This is a test transcription"
                assert guest_message["speaker_id"] == host_id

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
async def test_audio_chunk_without_api_key_does_nothing(client) -> None:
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

    room = await client.post(
        "/api/rooms",
        json={"title": "No key test"},
        headers=host_headers,
    )
    room_code = room.json()["room_code"]
    meeting_id = room.json()["id"]

    audio_bytes = base64.b64encode(b"fake-audio-data").decode()

    sync_client = TestClient(app)
    with patch(
        "app.websocket.handlers.transcribe_audio",
        new_callable=AsyncMock,
        return_value="",
    ):
        with sync_client.websocket_connect(f"/ws/{room_code}?token={host_token}") as host_socket:
            host_socket.send_json({
                "type": "audio-chunk",
                "data": audio_bytes,
                "mime_type": "audio/webm",
            })

    history = await client.get(
        f"/api/meetings/{meeting_id}/transcript",
        headers=host_headers,
    )
    assert history.status_code == 200
    assert history.json() == []
