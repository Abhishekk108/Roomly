"""LangGraph node: chunk transcript text into 500–800 character pieces.

Chunks are split at sentence boundaries (``. ``) whenever possible, falling
back to word boundaries, and finally to hard cuts at ``max_chars``.
"""

from app.ai.rag.state import RagIndexState

_MIN_CHARS = 500
_MAX_CHARS = 800


def chunk_text(
    text: str, min_chars: int = _MIN_CHARS, max_chars: int = _MAX_CHARS
) -> list[str]:
    """Split *text* into chunks between *min_chars* and *max_chars*.

    Prefers sentence boundaries, then word boundaries, then hard cuts.
    Returns an empty list when *text* is blank.
    """
    text = text.strip()
    if not text:
        return []

    if len(text) <= max_chars:
        return [text]

    chunks: list[str] = []
    remaining = text
    while remaining:
        remaining = remaining.lstrip()
        if not remaining:
            break
        if len(remaining) <= max_chars:
            chunks.append(remaining)
            break

        # Try sentence boundary first
        cut = remaining.rfind(". ", min_chars, max_chars)
        if cut != -1:
            chunks.append(remaining[: cut + 1])
            remaining = remaining[cut + 2 :]
            continue

        # Fall back to word boundary
        cut = remaining.rfind(" ", min_chars, max_chars)
        if cut != -1:
            chunks.append(remaining[:cut])
            remaining = remaining[cut + 1 :]
            continue

        # Hard cut at max_chars
        chunks.append(remaining[:max_chars])
        remaining = remaining[max_chars:]

    return chunks


async def chunk_transcript(state: RagIndexState) -> dict:
    """LangGraph node that chunks transcript text into semantic pieces."""
    text = state.get("transcript_text", "")
    chunks = chunk_text(text)
    return {"chunks": chunks}
