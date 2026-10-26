from datetime import datetime, timezone
from typing import Annotated

from beanie import Document, Indexed
from pydantic import Field


class Transcript(Document):
    meeting_id: Annotated[str, Indexed()]
    speaker_id: str
    text: str
    start_time: float
    end_time: float
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "transcripts"
