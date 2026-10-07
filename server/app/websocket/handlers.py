from fastapi import WebSocket

from app.websocket.connection_manager import ConnectionManager

SIGNALING_TYPES = frozenset({"offer", "answer", "ice-candidate"})


async def relay_signaling_message(
    manager: ConnectionManager,
    room_code: str,
    sender: WebSocket,
    message: dict[str, object],
) -> None:
    message_type = message.get("type")
    if message_type not in SIGNALING_TYPES:
        await sender.send_json(
            {
                "type": "error",
                "message": f"Unsupported signaling message type: {message_type}",
            }
        )
        return

    target_id = message.get("target_id")
    if isinstance(target_id, str):
        await manager.send_to_user(room_code, target_id, message)
    else:
        await manager.broadcast(room_code, message, exclude=sender)
