import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app.main import app


@pytest.mark.asyncio
async def test_signaling_relays_messages_and_disconnects(client) -> None:
    host = await client.post(
        "/api/auth/register",
        json={
            "name": "Host",
            "email": "ws-host@example.com",
            "password": "password123",
        },
    )
    host_token = host.json()["access_token"]
    host_headers = {"Authorization": f"Bearer {host_token}"}
    room = await client.post(
        "/api/rooms",
        json={"title": "WebSocket test"},
        headers=host_headers,
    )
    room_code = room.json()["room_code"]

    guest = await client.post(
        "/api/auth/register",
        json={
            "name": "Guest",
            "email": "ws-guest@example.com",
            "password": "password123",
        },
    )
    guest_token = guest.json()["access_token"]
    await client.post(
        f"/api/rooms/{room_code}/join",
        headers={"Authorization": f"Bearer {guest_token}"},
    )

    sync_client = TestClient(app)
    with sync_client.websocket_connect(
        f"/ws/{room_code}?token={host_token}"
    ) as host_socket:
        with sync_client.websocket_connect(
            f"/ws/{room_code}?token={guest_token}"
        ) as guest_socket:
            guest_joined = guest_socket.receive_json()
            host_joined = host_socket.receive_json()
            assert guest_joined == {
                "type": "user-joined",
                "user_id": host.json()["user"]["id"],
            }
            assert host_joined == {
                "type": "user-joined",
                "user_id": guest.json()["user"]["id"],
            }

            host_socket.send_json(
                {
                    "type": "offer",
                    "target_id": guest.json()["user"]["id"],
                    "sdp": {"type": "offer", "sdp": "test-sdp"},
                }
            )
            offer = guest_socket.receive_json()
            assert offer["type"] == "offer"
            assert offer["sender_id"] == host.json()["user"]["id"]

            host_socket.send_json({"type": "meeting-ended"})
            ended = guest_socket.receive_json()
            assert ended["type"] == "meeting-ended"
            assert ended["meeting_id"] == room.json()["id"]

        left = host_socket.receive_json()
        assert left == {
            "type": "user-left",
            "user_id": guest.json()["user"]["id"],
        }


@pytest.mark.asyncio
async def test_signaling_rejects_non_member(client) -> None:
    registration = await client.post(
        "/api/auth/register",
        json={
            "name": "User",
            "email": "ws-non-member@example.com",
            "password": "password123",
        },
    )
    token = registration.json()["access_token"]

    sync_client = TestClient(app)
    with pytest.raises(WebSocketDisconnect):
        with sync_client.websocket_connect(f"/ws/UNKNOWN?token={token}"):
            pass
