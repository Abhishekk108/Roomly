"""Shared state schema for the LangGraph meeting-AI pipeline."""

from typing import TypedDict


class GraphState(TypedDict):
    """State object passed between LangGraph nodes.

    Fields:
        meeting_id: The Beanie document ID of the meeting.
        transcript_text: Accumulated transcript text for the current invocation.
        live_summary: The current rolling summary (updated in place).
        action_items: Extracted action items (list of dicts with text/owner/status).
        decisions: Extracted decisions (list of strings).
    """

    meeting_id: str
    transcript_text: str
    live_summary: str
    action_items: list[dict]
    decisions: list[str]
