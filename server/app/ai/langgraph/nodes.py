"""LangGraph node functions for meeting summarization and extraction.

Each node is an async function that receives the shared :class:`GraphState`
and returns a partial dict of state updates.  Nodes degrade gracefully when
no Groq API key is configured (return the state unchanged) so the pipeline
is safe to run during local development without an API key.
"""

import json
import logging

from app.ai.langgraph.state import GraphState
from app.core.config import get_settings

logger = logging.getLogger(__name__)

_groq_client = None

LIVE_SUMMARY_SYSTEM = (
    "You are a meeting assistant that produces concise rolling summaries. "
    "Given the current summary and new transcript text, produce an updated "
    "summary in under 200 words. Do not use bullet points unless listing "
    "action items. Write in plain prose."
)

ACTION_ITEMS_SYSTEM = (
    "You are a meeting assistant that extracts structured information from "
    "transcripts. Respond with a JSON object containing two keys: "
    '"action_items" (an array of objects, each with "text" and optionally '
    '"owner") and "decisions" (an array of decision strings). '
    "Only include explicit action items and decisions, not general discussion."
)

FINAL_SUMMARY_SYSTEM = (
    "You are a meeting assistant that produces a concise final meeting summary. "
    "Use the full transcript, preserve the main discussion points, decisions, "
    "and outcomes, and return plain prose in under 500 words."
)


def _get_groq_client():
    """Return a lazily-initialised async Groq client (cached)."""
    global _groq_client
    if _groq_client is None:
        from groq import AsyncGroq

        _groq_client = AsyncGroq(api_key=get_settings().groq_api_key)
    return _groq_client


async def update_live_summary(state: GraphState) -> dict:
    """Produce an updated rolling summary from existing + new transcript text."""
    settings = get_settings()
    if not settings.groq_api_key:
        return {"live_summary": state.get("live_summary", "")}

    existing = state.get("live_summary", "")
    transcript = state.get("transcript_text", "")

    if not transcript.strip():
        return {"live_summary": existing}

    try:
        client = _get_groq_client()
        user_content = (
            f"Current summary:\n{existing or '(no summary yet)'}\n\n"
            f"New transcript:\n{transcript}\n\n"
            "Updated summary:"
        )
        completion = await client.chat.completions.create(
            model=settings.groq_model,
            messages=[
                {"role": "system", "content": LIVE_SUMMARY_SYSTEM},
                {"role": "user", "content": user_content},
            ],
            temperature=0.3,
            max_tokens=300,
        )
        summary = completion.choices[0].message.content.strip()
        return {"live_summary": summary}
    except Exception as exc:  # noqa: BLE001
        logger.warning("Live summary update failed: %s", exc)
        return {"live_summary": existing}


async def extract_action_items(state: GraphState) -> dict:
    """Extract action items and decisions from the transcript via Groq JSON mode."""
    settings = get_settings()
    if not settings.groq_api_key:
        return {
            "action_items": state.get("action_items", []),
            "decisions": state.get("decisions", []),
        }

    transcript = state.get("transcript_text", "")
    if not transcript.strip():
        return {
            "action_items": state.get("action_items", []),
            "decisions": state.get("decisions", []),
        }

    try:
        client = _get_groq_client()
        completion = await client.chat.completions.create(
            model=settings.groq_model,
            messages=[
                {"role": "system", "content": ACTION_ITEMS_SYSTEM},
                {"role": "user", "content": f"Transcript:\n{transcript}\n\nJSON:"},
            ],
            temperature=0.2,
            max_tokens=500,
            response_format={"type": "json_object"},
        )
        result = json.loads(completion.choices[0].message.content)
        return {
            "action_items": result.get("action_items", []),
            "decisions": result.get("decisions", []),
        }
    except Exception as exc:  # noqa: BLE001
        logger.warning("Action item extraction failed: %s", exc)
        return {
            "action_items": state.get("action_items", []),
            "decisions": state.get("decisions", []),
        }


async def generate_final_summary(
    transcript_text: str,
    existing_summary: str = "",
) -> str:
    """Generate a final prose summary from the complete transcript."""
    settings = get_settings()
    if not transcript_text.strip():
        return existing_summary
    if not settings.groq_api_key:
        return existing_summary

    try:
        client = _get_groq_client()
        completion = await client.chat.completions.create(
            model=settings.groq_model,
            messages=[
                {"role": "system", "content": FINAL_SUMMARY_SYSTEM},
                {
                    "role": "user",
                    "content": (
                        f"Existing rolling summary:\n{existing_summary or '(none)'}\n\n"
                        f"Full transcript:\n{transcript_text}\n\n"
                        "Final summary:"
                    ),
                },
            ],
            temperature=0.2,
            max_tokens=700,
        )
        return completion.choices[0].message.content.strip()
    except Exception as exc:  # noqa: BLE001
        logger.warning("Final summary generation failed: %s", exc)
        return existing_summary
