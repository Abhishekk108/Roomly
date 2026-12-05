"""Generate grounded answers from retrieved transcript context."""

import logging

from app.core.config import get_settings

logger = logging.getLogger(__name__)

_groq_client = None


def _get_groq_client():
    global _groq_client
    if _groq_client is None:
        from groq import AsyncGroq

        _groq_client = AsyncGroq(api_key=get_settings().groq_api_key)
    return _groq_client


async def generate_grounded_answer(
    query: str,
    chunks: list[dict],
) -> tuple[str, list[dict]]:
    citations = [
        {
            "meetingId": chunk.get("meetingId"),
            "speaker": chunk.get("speaker"),
            "timestamp": chunk.get("timestamp"),
            "text": chunk.get("text"),
        }
        for chunk in chunks
    ]

    if not chunks:
        return (
            "I could not find relevant transcript context for that question.",
            [],
        )

    settings = get_settings()
    if not settings.groq_api_key:
        return (
            "Transcript context was found, but GROQ_API_KEY is not configured.",
            citations,
        )

    context = "\n\n".join(
        (
            f"[meeting={chunk.get('meetingId')} "
            f"speaker={chunk.get('speaker')} "
            f"timestamp={chunk.get('timestamp')}] "
            f"{chunk.get('text', '')}"
        )
        for chunk in chunks
    )
    try:
        completion = await _get_groq_client().chat.completions.create(
            model=settings.groq_model,
            messages=[
                {
                    "role": "system",
                    "content": (
                        "Answer only from the provided transcript context. "
                        "If the context is insufficient, say so clearly. "
                        "Mention source meeting IDs and timestamps when useful."
                    ),
                },
                {
                    "role": "user",
                    "content": f"Question: {query}\n\nContext:\n{context}",
                },
            ],
            temperature=0.2,
            max_tokens=700,
        )
        return completion.choices[0].message.content.strip(), citations
    except Exception as exc:  # noqa: BLE001
        logger.warning("Grounded answer generation failed: %s", exc)
        return (
            "The answer could not be generated because the AI service failed.",
            citations,
        )
