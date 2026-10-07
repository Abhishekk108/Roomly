from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.db.models.meeting import MeetingStatus


class CreateRoomRequest(BaseModel):
    title: str = Field(default="Untitled meeting", min_length=1, max_length=200)


class RoomResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    room_code: str
    title: str
    host_id: str
    participant_ids: list[str]
    status: MeetingStatus
    created_at: datetime

