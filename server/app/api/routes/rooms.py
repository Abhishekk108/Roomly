import secrets
import string
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user
from app.db.models.meeting import Meeting, MeetingStatus
from app.db.models.user import User
from app.schemas.rooms import CreateRoomRequest, RoomResponse

router = APIRouter(prefix="/api/rooms", tags=["rooms"])
_ROOM_CODE_ALPHABET = string.ascii_uppercase + string.digits


def to_room_response(room: Meeting) -> RoomResponse:
    return RoomResponse(
        id=str(room.id),
        room_code=room.room_code,
        title=room.title,
        host_id=room.host_id,
        participant_ids=room.participant_ids,
        status=room.status,
        created_at=room.created_at,
    )


async def generate_room_code() -> str:
    for _ in range(5):
        code = "".join(secrets.choice(_ROOM_CODE_ALPHABET) for _ in range(8))
        if await Meeting.find_one(Meeting.room_code == code) is None:
            return code
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Could not generate a unique room code",
    )


@router.post("", response_model=RoomResponse, status_code=status.HTTP_201_CREATED)
async def create_room(
    payload: CreateRoomRequest,
    current_user: Annotated[User, Depends(get_current_user)],
) -> RoomResponse:
    room = Meeting(
        room_code=await generate_room_code(),
        title=payload.title.strip(),
        host_id=str(current_user.id),
        participant_ids=[str(current_user.id)],
    )
    await room.insert()
    return to_room_response(room)


@router.get("/{code}", response_model=RoomResponse)
async def get_room(
    code: str,
    _: Annotated[User, Depends(get_current_user)],
) -> RoomResponse:
    room = await Meeting.find_one(Meeting.room_code == code.upper())
    if room is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Room not found",
        )
    return to_room_response(room)


@router.post("/{code}/join", response_model=RoomResponse)
async def join_room(
    code: str,
    current_user: Annotated[User, Depends(get_current_user)],
) -> RoomResponse:
    room = await Meeting.find_one(Meeting.room_code == code.upper())
    if room is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Room not found",
        )
    if room.status == MeetingStatus.ended:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This meeting has already ended",
        )

    user_id = str(current_user.id)
    if user_id not in room.participant_ids:
        room.participant_ids.append(user_id)
        await room.save()
    return to_room_response(room)


@router.post("/{code}/end", response_model=RoomResponse)
async def end_room(
    code: str,
    current_user: Annotated[User, Depends(get_current_user)],
) -> RoomResponse:
    room = await Meeting.find_one(Meeting.room_code == code.upper())
    if room is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Room not found",
        )
    if room.host_id != str(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the host can end this meeting",
        )

    room.status = MeetingStatus.ended
    room.ended_at = datetime.now(timezone.utc)
    room.updated_at = datetime.now(timezone.utc)
    await room.save()
    return to_room_response(room)
