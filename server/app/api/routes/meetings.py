from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.ai.langgraph.graph import summary_graph
from app.ai.langgraph.nodes import generate_final_summary
from app.api.deps import get_current_user
from app.db.models.chat_message import ChatMessage
from app.db.models.meeting import Meeting
from app.db.models.summary import ActionItem, Summary
from app.db.models.transcript import Transcript
from app.db.models.user import User
from app.schemas.chat import ChatMessageResponse
from app.schemas.rooms import RoomResponse
from app.schemas.summary import SummaryResponse
from app.schemas.transcript import TranscriptSegmentResponse

router = APIRouter(prefix="/api/meetings", tags=["meetings"])


@router.get("", response_model=list[RoomResponse])
async def get_my_meetings(
    current_user: Annotated[User, Depends(get_current_user)],
) -> list[RoomResponse]:
    user_id = str(current_user.id)
    meetings = await Meeting.find_all().sort(-Meeting.created_at).to_list()
    return [
        RoomResponse(
            id=str(meeting.id),
            room_code=meeting.room_code,
            title=meeting.title,
            host_id=meeting.host_id,
            participant_ids=meeting.participant_ids,
            status=meeting.status,
            created_at=meeting.created_at,
        )
        for meeting in meetings
        if user_id in meeting.participant_ids
    ]


@router.get("/{meeting_id}/chat", response_model=list[ChatMessageResponse])
async def get_meeting_chat(
    meeting_id: str,
    _: Annotated[User, Depends(get_current_user)],
    limit: int = Query(default=50, ge=1, le=200),
) -> list[ChatMessageResponse]:
    meeting = await Meeting.get(meeting_id)
    if meeting is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found",
        )

    messages = (
        await ChatMessage.find(ChatMessage.meeting_id == str(meeting.id))
        .sort(-ChatMessage.created_at)
        .limit(limit)
        .to_list()
    )
    return [
        ChatMessageResponse(
            id=str(message.id),
            meeting_id=str(message.meeting_id),
            sender_id=message.sender_id,
            message=message.message,
            created_at=message.created_at,
        )
        for message in reversed(messages)
    ]


@router.get("/{meeting_id}/transcript", response_model=list[TranscriptSegmentResponse])
async def get_meeting_transcript(
    meeting_id: str,
    _: Annotated[User, Depends(get_current_user)],
    limit: int = Query(default=500, ge=1, le=2000),
) -> list[TranscriptSegmentResponse]:
    meeting = await Meeting.get(meeting_id)
    if meeting is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found",
        )

    segments = (
        await Transcript.find(Transcript.meeting_id == str(meeting.id))
        .sort(Transcript.start_time)
        .limit(limit)
        .to_list()
    )
    return [
        TranscriptSegmentResponse(
            id=str(segment.id),
            meeting_id=str(segment.meeting_id),
            speaker_id=str(segment.speaker_id),
            text=segment.text,
            start_time=segment.start_time,
            end_time=segment.end_time,
            created_at=segment.created_at,
        )
        for segment in segments
    ]


@router.get("/{meeting_id}/summary", response_model=SummaryResponse)
async def get_meeting_summary(
    meeting_id: str,
    _: Annotated[User, Depends(get_current_user)],
) -> SummaryResponse:
    meeting = await Meeting.get(meeting_id)
    if meeting is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found",
        )

    summary = await Summary.find_one(Summary.meeting_id == str(meeting.id))
    if summary is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Summary not found",
        )

    return SummaryResponse(
        id=str(summary.id),
        meeting_id=str(summary.meeting_id),
        live_summary=summary.live_summary,
        final_summary=summary.final_summary,
        action_items=[
            {"text": item.text, "owner": item.owner, "status": item.status}
            for item in summary.action_items
        ],
        decisions=list(summary.decisions),
        updated_at=summary.updated_at,
    )


@router.post("/{meeting_id}/summary/finalize", response_model=SummaryResponse)
async def finalize_meeting_summary(
    meeting_id: str,
    _: Annotated[User, Depends(get_current_user)],
) -> SummaryResponse:
    meeting = await Meeting.get(meeting_id)
    if meeting is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found",
        )

    segments = (
        await Transcript.find(Transcript.meeting_id == meeting_id)
        .sort(Transcript.start_time)
        .to_list()
    )
    transcript_text = "\n".join(segment.text for segment in segments)

    summary = await Summary.find_one(Summary.meeting_id == meeting_id)
    is_new = summary is None
    if summary is None:
        summary = Summary(meeting_id=meeting_id)

    graph_result = await summary_graph.ainvoke(
        {
            "meeting_id": meeting_id,
            "transcript_text": transcript_text,
            "live_summary": summary.live_summary,
            "action_items": [item.model_dump() for item in summary.action_items],
            "decisions": list(summary.decisions),
        }
    )
    summary.live_summary = graph_result.get("live_summary", summary.live_summary)

    existing_texts = {item.text for item in summary.action_items}
    for item_data in graph_result.get("action_items", []):
        text = item_data.get("text", "")
        if text and text not in existing_texts:
            summary.action_items.append(
                ActionItem(text=text, owner=item_data.get("owner"))
            )
            existing_texts.add(text)

    for decision in graph_result.get("decisions", []):
        if decision and decision not in summary.decisions:
            summary.decisions.append(decision)

    summary.final_summary = await generate_final_summary(
        transcript_text,
        summary.live_summary,
    )
    summary.updated_at = datetime.now(timezone.utc)

    if is_new:
        await summary.insert()
    else:
        await summary.save()

    return SummaryResponse(
        id=str(summary.id),
        meeting_id=str(summary.meeting_id),
        live_summary=summary.live_summary,
        final_summary=summary.final_summary,
        action_items=[
            {"text": item.text, "owner": item.owner, "status": item.status}
            for item in summary.action_items
        ],
        decisions=list(summary.decisions),
        updated_at=summary.updated_at,
    )
