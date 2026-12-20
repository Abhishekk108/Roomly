import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_register_login_and_me(client: AsyncClient) -> None:
    registration = await client.post(
        "/api/auth/register",
        json={
            "name": "Ada Lovelace",
            "email": "ADA@example.com",
            "password": "correct horse battery staple",
        },
    )

    assert registration.status_code == 201
    token = registration.json()["access_token"]
    assert registration.json()["user"]["email"] == "ada@example.com"

    me = await client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me.status_code == 200
    assert me.json()["name"] == "Ada Lovelace"

    login = await client.post(
        "/api/auth/login",
        json={
            "email": "ada@example.com",
            "password": "correct horse battery staple",
        },
    )
    assert login.status_code == 200
    assert login.json()["token_type"] == "bearer"


@pytest.mark.asyncio
async def test_room_creation_and_joining_are_protected(
    client: AsyncClient,
) -> None:
    unauthorized = await client.post("/api/rooms", json={"title": "Planning"})
    assert unauthorized.status_code == 401

    host_registration = await client.post(
        "/api/auth/register",
        json={
            "name": "Host",
            "email": "host@example.com",
            "password": "password123",
        },
    )
    host_token = host_registration.json()["access_token"]
    host_headers = {"Authorization": f"Bearer {host_token}"}

    room_creation = await client.post(
        "/api/rooms",
        json={"title": "Planning"},
        headers=host_headers,
    )
    assert room_creation.status_code == 201
    room = room_creation.json()
    assert len(room["room_code"]) == 8
    assert room["participant_ids"] == [room["host_id"]]

    guest_registration = await client.post(
        "/api/auth/register",
        json={
            "name": "Guest",
            "email": "guest@example.com",
            "password": "password123",
        },
    )
    guest_headers = {
        "Authorization": f"Bearer {guest_registration.json()['access_token']}"
    }

    joined = await client.post(
        f"/api/rooms/{room['room_code'].lower()}/join",
        headers=guest_headers,
    )
    assert joined.status_code == 200
    assert guest_registration.json()["user"]["id"] in joined.json()["participant_ids"]


@pytest.mark.asyncio
async def test_duplicate_registration_and_bad_login_are_rejected(
    client: AsyncClient,
) -> None:
    payload = {
        "name": "User",
        "email": "user@example.com",
        "password": "password123",
    }
    assert (await client.post("/api/auth/register", json=payload)).status_code == 201
    duplicate = await client.post("/api/auth/register", json=payload)
    assert duplicate.status_code == 409

    bad_login = await client.post(
        "/api/auth/login",
        json={"email": payload["email"], "password": "wrong-password"},
    )
    assert bad_login.status_code == 401


@pytest.mark.asyncio
async def test_meeting_list_and_joining_ended_room(client: AsyncClient) -> None:
    registration = await client.post(
        "/api/auth/register",
        json={
            "name": "Meeting User",
            "email": "meeting@example.com",
            "password": "password123",
        },
    )
    headers = {
        "Authorization": f"Bearer {registration.json()['access_token']}"
    }

    created = await client.post(
        "/api/rooms",
        json={"title": "Roadmap Review"},
        headers=headers,
    )
    room = created.json()

    meetings = await client.get("/api/meetings", headers=headers)
    assert meetings.status_code == 200
    assert meetings.json()[0]["room_code"] == room["room_code"]

    ended = await client.post(
        f"/api/rooms/{room['room_code']}/end",
        headers=headers,
    )
    assert ended.status_code == 200

    joined = await client.post(
        f"/api/rooms/{room['room_code']}/join",
        headers=headers,
    )
    assert joined.status_code == 409
    assert joined.json()["detail"] == "This meeting has already ended"
