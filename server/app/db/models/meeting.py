from datetime import datetime, timezone
from enum import Enum
from typing import Annotated

from beanie import Document, Indexed
from pydantic import Field


class MeetingStatus(str, Enum):
    scheduled = "scheduled"
    active = "active"
    ended = "ended"


class Meeting(Document):
    room_code: Annotated[str, Indexed(unique=True)]
    title: str = Field(min_length=1, max_length=200)
    host_id: str
    participant_ids: list[str] = Field(default_factory=list)
    status: MeetingStatus = MeetingStatus.scheduled
    started_at: datetime | None = None
    ended_at: datetime | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "meetings"
