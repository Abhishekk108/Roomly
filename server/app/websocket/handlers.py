import base64
import logging
from datetime import datetime, timezone

from fastapi import WebSocket

from app.ai.whisper.transcriber import transcribe_audio
from app.core.config import get_settings
from app.db.models.chat_message import ChatMessage
from app.db.models.meeting import Meeting
from app.db.models.transcript import Transcript
from app.websocket.connection_manager import ConnectionManager

logger = logging.getLogger(__name__)

SIGNALING_TYPES = frozenset({"offer", "answer", "ice-candidate"})
ROOM_EVENTS = frozenset({"chat-message", "participant-status", "audio-chunk"})
SUPPORTED_MESSAGE_TYPES = SIGNALING_TYPES | ROOM_EVENTS


async def _process_audio_chunk(
    manager: ConnectionManager,
    room_code: str,
    message: dict[str, object],
    settings: object,
) -> None:
    """Transcribe an audio chunk and broadcast the result.

    Runs inline within the WebSocket receive loop. Because all I/O is
    async (``await``), other connections are not blocked while we wait
    for the Whisper API response.
    """
    audio_data = message.get("data")
    if not isinstance(audio_data, str):
        return

    try:
        audio_bytes = base64.b64decode(audio_data)
    except Exception:  # noqa: BLE001
        return

    if not audio_bytes:
        return

    mime_type = str(message.get("mime_type") or "audio/webm")
    text = await transcribe_audio(audio_bytes, mime_type)
    if not text:
        return

    meeting = await Meeting.find_one(Meeting.room_code == room_code)
    if meeting is None:
        return

    speaker_id = str(message.get("sender_id") or "unknown")
    reference_time = meeting.started_at or meeting.created_at
    if reference_time.tzinfo is None:
        reference_time = reference_time.replace(tzinfo=timezone.utc)
    start_time = (datetime.now(timezone.utc) - reference_time).total_seconds()
    end_time = start_time + settings.audio_chunk_interval_seconds

    transcript = Transcript(
        meeting_id=str(meeting.id),
        speaker_id=speaker_id,
        text=text,
        start_time=start_time,
        end_time=end_time,
    )
    await transcript.insert()

    await manager.broadcast(
        room_code,
        {
            "type": "transcript-update",
            "speaker_id": speaker_id,
            "text": text,
            "start_time": start_time,
            "end_time": end_time,
            "created_at": transcript.created_at.isoformat(),
        },
    )


async def relay_signaling_message(
    manager: ConnectionManager,
    room_code: str,
    sender: WebSocket,
    message: dict[str, object],
) -> None:
    message_type = message.get("type")
    if message_type not in SUPPORTED_MESSAGE_TYPES:
        await sender.send_json(
            {
                "type": "error",
                "message": f"Unsupported signaling message type: {message_type}",
            }
        )
        return

    if message_type == "audio-chunk":
        await _process_audio_chunk(manager, room_code, message, get_settings())
        return

    if message_type == "chat-message":
        text = message.get("message")
        if not isinstance(text, str) or not text.strip():
            await sender.send_json(
                {"type": "error", "message": "Chat message cannot be empty"}
            )
            return

        meeting = await Meeting.find_one(Meeting.room_code == room_code)
        if meeting is None:
            await sender.send_json(
                {"type": "error", "message": "Meeting not found"}
            )
            return

        chat_message = ChatMessage(
            meeting_id=str(meeting.id),
            sender_id=str(message.get("sender_id") or message.get("user_id") or "unknown"),
            message=text.strip(),
        )
        await chat_message.insert()
        await manager.broadcast(
            room_code,
            {
                "type": "chat-message",
                "sender_id": chat_message.sender_id,
                "message": chat_message.message,
                "created_at": chat_message.created_at.isoformat(),
            },
            exclude=None,
        )
        return

    if message_type == "participant-status":
        await manager.broadcast(
            room_code,
            {
                "type": "participant-status",
                "user_id": message.get("user_id"),
                "status": message.get("status"),
                "muted": message.get("muted"),
                "screen_sharing": message.get("screen_sharing"),
            },
            exclude=sender,
        )
        return

    target_id = message.get("target_id")
    if isinstance(target_id, str):
        await manager.send_to_user(room_code, target_id, message)
    else:
        await manager.broadcast(room_code, message, exclude=sender)
