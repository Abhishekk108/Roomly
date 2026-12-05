from typing import Annotated

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status

from app.ai.rag.answer import generate_grounded_answer
from app.ai.rag.retrieval import retrieve_context
from app.api.deps import get_current_user
from app.db.models.meeting import Meeting
from app.db.models.user import User
from app.schemas.ai import AskRequest, AskResponse, CitationResponse

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.post("/ask", response_model=AskResponse)
async def ask_ai(
    payload: AskRequest,
    _: Annotated[User, Depends(get_current_user)],
) -> AskResponse:
    if payload.meeting_id:
        if not ObjectId.is_valid(payload.meeting_id):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Meeting not found",
            )
        meeting = await Meeting.get(payload.meeting_id)
        if meeting is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Meeting not found",
            )

    chunks = await retrieve_context(
        payload.query,
        meeting_id=payload.meeting_id,
    )
    answer, citations = await generate_grounded_answer(payload.query, chunks)
    return AskResponse(
        answer=answer,
        citations=[
            CitationResponse(
                meetingId=citation.get("meetingId"),
                speaker=citation.get("speaker"),
                timestamp=citation.get("timestamp"),
                text=citation.get("text"),
            )
            for citation in citations
        ],
    )
