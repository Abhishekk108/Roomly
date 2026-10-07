from collections import defaultdict
from dataclasses import dataclass

from fastapi import WebSocket


@dataclass
class Connection:
    user_id: str
    websocket: WebSocket


class ConnectionManager:
    def __init__(self) -> None:
        self._rooms: dict[str, list[Connection]] = defaultdict(list)

    async def connect(self, room_code: str, connection: Connection) -> list[str]:
        await connection.websocket.accept()
        existing_user_ids = [
            item.user_id
            for item in self._rooms[room_code]
            if item.user_id != connection.user_id
        ]
        self._rooms[room_code].append(connection)
        return existing_user_ids

    def disconnect(self, room_code: str, websocket: WebSocket) -> str | None:
        connections = self._rooms.get(room_code, [])
        for index, connection in enumerate(connections):
            if connection.websocket is websocket:
                self._rooms[room_code].pop(index)
                if not connections:
                    self._rooms.pop(room_code, None)
                return connection.user_id
        return None

    async def send_to_user(
        self,
        room_code: str,
        user_id: str,
        message: dict[str, object],
    ) -> None:
        for connection in self._rooms.get(room_code, []):
            if connection.user_id == user_id:
                await connection.websocket.send_json(message)

    async def broadcast(
        self,
        room_code: str,
        message: dict[str, object],
        *,
        exclude: WebSocket | None = None,
    ) -> None:
        for connection in list(self._rooms.get(room_code, [])):
            if connection.websocket is not exclude:
                await connection.websocket.send_json(message)

    def room_size(self, room_code: str) -> int:
        return len(self._rooms.get(room_code, []))
