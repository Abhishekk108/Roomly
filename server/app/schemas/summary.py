from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ActionItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    text: str
    owner: str | None = None
    status: str = "open"


class SummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    meeting_id: str
    live_summary: str
    final_summary: str | None
    action_items: list[ActionItemResponse]
    decisions: list[str]
    updated_at: datetime
