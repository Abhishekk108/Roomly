import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.mark.asyncio
async def test_chat_messages_broadcast_and_persist(client) -> None:
    host = await client.post(
        "/api/auth/register",
        json={
            "name": "Host",
            "email": "chat-host@example.com",
            "password": "password123",
        },
    )
    host_token = host.json()["access_token"]
    host_headers = {"Authorization": f"Bearer {host_token}"}

    room = await client.post(
        "/api/rooms",
        json={"title": "Phase 4 chat"},
        headers=host_headers,
    )
    room_code = room.json()["room_code"]

    guest = await client.post(
        "/api/auth/register",
        json={
            "name": "Guest",
            "email": "chat-guest@example.com",
            "password": "password123",
        },
    )
    guest_token = guest.json()["access_token"]
    await client.post(
        f"/api/rooms/{room_code}/join",
        headers={"Authorization": f"Bearer {guest_token}"},
    )

    sync_client = TestClient(app)
    with sync_client.websocket_connect(f"/ws/{room_code}?token={host_token}") as host_socket:
        with sync_client.websocket_connect(f"/ws/{room_code}?token={guest_token}") as guest_socket:
            guest_socket.receive_json()
            host_socket.receive_json()

            host_socket.send_json({
                "type": "chat-message",
                "message": "hello team",
            })

            guest_message = guest_socket.receive_json()
            assert guest_message["type"] == "chat-message"
            assert guest_message["message"] == "hello team"
            assert guest_message["sender_id"] == host.json()["user"]["id"]

    history = await client.get(
        f"/api/meetings/{room.json()['id']}/chat",
        headers=host_headers,
    )
    assert history.status_code == 200
    assert any(item["message"] == "hello team" for item in history.json())


@pytest.mark.asyncio
async def test_participant_status_is_broadcast(client) -> None:
    host = await client.post(
        "/api/auth/register",
        json={
            "name": "Host",
            "email": "status-host@example.com",
            "password": "password123",
        },
    )
    host_token = host.json()["access_token"]
    room = await client.post(
        "/api/rooms",
        json={"title": "Status"},
        headers={"Authorization": f"Bearer {host_token}"},
    )
    room_code = room.json()["room_code"]

    guest = await client.post(
        "/api/auth/register",
        json={
            "name": "Guest",
            "email": "status-guest@example.com",
            "password": "password123",
        },
    )
    guest_token = guest.json()["access_token"]
    await client.post(
        f"/api/rooms/{room_code}/join",
        headers={"Authorization": f"Bearer {guest_token}"},
    )

    sync_client = TestClient(app)
    with sync_client.websocket_connect(f"/ws/{room_code}?token={host_token}") as host_socket:
        with sync_client.websocket_connect(f"/ws/{room_code}?token={guest_token}") as guest_socket:
            guest_socket.receive_json()
            host_socket.receive_json()

            host_socket.send_json({
                "type": "participant-status",
                "user_id": host.json()["user"]["id"],
                "status": "muted",
                "muted": True,
                "screen_sharing": False,
            })

            status_update = guest_socket.receive_json()
            assert status_update["type"] == "participant-status"
            assert status_update["status"] == "muted"
            assert status_update["muted"] is True
