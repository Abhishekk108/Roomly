from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import get_current_user
from app.db.models.chat_message import ChatMessage
from app.db.models.meeting import Meeting
from app.db.models.user import User
from app.schemas.chat import ChatMessageResponse

router = APIRouter(prefix="/api/meetings", tags=["meetings"])


@router.get("/{meeting_id}/chat", response_model=list[ChatMessageResponse])
async def get_meeting_chat(
    meeting_id: str,
    _: Annotated[User, Depends(get_current_user)],
    limit: int = Query(default=50, ge=1, le=200),
) -> list[ChatMessageResponse]:
    meeting = await Meeting.get(meeting_id)
    if meeting is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found",
        )

    messages = (
        await ChatMessage.find(ChatMessage.meeting_id == str(meeting.id))
        .sort(-ChatMessage.created_at)
        .limit(limit)
        .to_list()
    )
    return [
        ChatMessageResponse(
            id=str(message.id),
            meeting_id=str(message.meeting_id),
            sender_id=message.sender_id,
            message=message.message,
            created_at=message.created_at,
        )
        for message in reversed(messages)
    ]
