from pydantic import BaseModel, Field


class AskRequest(BaseModel):
    query: str = Field(min_length=1, max_length=2000)
    meeting_id: str | None = None


class CitationResponse(BaseModel):
    meetingId: str | None = None
    speaker: str | None = None
    timestamp: float | None = None
    text: str | None = None


class AskResponse(BaseModel):
    answer: str
    citations: list[CitationResponse]
