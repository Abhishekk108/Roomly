from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status

from app.core.config import get_settings
from app.core.security import decode_access_token
from app.db.models.meeting import Meeting, MeetingStatus
from app.db.models.user import User
from app.websocket.connection_manager import Connection, ConnectionManager
from app.websocket.handlers import relay_signaling_message

from datetime import datetime, timezone

router = APIRouter()
manager = ConnectionManager()


@router.websocket("/ws/{room_code}")
async def signaling_socket(websocket: WebSocket, room_code: str) -> None:
    origin = websocket.headers.get("origin")
    if origin is not None and origin != get_settings().client_url:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    token = websocket.query_params.get("token")
    user_id = decode_access_token(token or "")
    if user_id is None:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    user = await User.get(user_id)
    room = await Meeting.find_one(Meeting.room_code == room_code.upper())
    if user is None or room is None or user_id not in room.participant_ids:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return
    if room.status == MeetingStatus.ended:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    connection = Connection(user_id=user_id, websocket=websocket)
    existing_user_ids = await manager.connect(room_code.upper(), connection)

    # Mark the meeting as active the first time someone connects
    if room.status == MeetingStatus.scheduled or room.started_at is None:
        room.status = MeetingStatus.active
        room.started_at = datetime.now(timezone.utc)
        await room.save()

    try:
        for existing_user_id in existing_user_ids:
            await websocket.send_json(
                {"type": "user-joined", "user_id": existing_user_id}
            )
        await manager.broadcast(
            room_code.upper(),
            {"type": "user-joined", "user_id": user_id},
            exclude=websocket,
        )

        while True:
            message = await websocket.receive_json()
            if not isinstance(message, dict):
                await websocket.send_json(
                    {"type": "error", "message": "Message must be a JSON object"}
                )
                continue
            message["sender_id"] = user_id
            await relay_signaling_message(
                manager,
                room_code.upper(),
                websocket,
                message,
            )
    except WebSocketDisconnect:
        manager.disconnect(room_code.upper(), websocket)
        await manager.broadcast(
            room_code.upper(),
            {"type": "user-left", "user_id": user_id},
            exclude=websocket,
        )
