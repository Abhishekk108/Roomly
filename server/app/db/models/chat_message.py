from datetime import datetime, timezone
from typing import Annotated

from beanie import Document, Indexed
from pydantic import Field
from pymongo import ASCENDING, IndexModel


class ChatMessage(Document):
    meeting_id: Annotated[str, Indexed()]
    sender_id: str
    message: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "chatMessages"
        indexes = [
            IndexModel(
                [("meeting_id", ASCENDING), ("created_at", ASCENDING)],
                name="meeting_id_created_at",
            )
        ]
