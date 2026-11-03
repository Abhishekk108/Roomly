from datetime import datetime, timezone
from typing import Annotated

from beanie import Document, Indexed
from pydantic import BaseModel, Field


class ActionItem(BaseModel):
    text: str
    owner: str | None = None
    status: str = "open"


class Summary(Document):
    meeting_id: Annotated[str, Indexed(unique=True)]
    live_summary: str = ""
    final_summary: str | None = None
    action_items: list[ActionItem] = Field(default_factory=list)
    decisions: list[str] = Field(default_factory=list)
    updated_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc)
    )

    class Settings:
        name = "summaries"
