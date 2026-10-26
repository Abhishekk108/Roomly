from datetime import datetime

from pydantic import BaseModel, ConfigDict


class TranscriptSegmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    meeting_id: str
    speaker_id: str
    text: str
    start_time: float
    end_time: float
    created_at: datetime
