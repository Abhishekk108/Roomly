"""Speech-to-text transcription via the OpenAI Whisper API.

This module wraps the hosted Whisper endpoint so audio chunks captured by
the client can be converted to text. It degrades gracefully when no API key
is configured (returns empty text) so the rest of the meeting flow is not
disrupted during local development without an OpenAI key.
"""

import io
import logging

from app.core.config import get_settings

logger = logging.getLogger(__name__)

_client = None


def _get_client():
    """Return a lazily-initialised async OpenAI client (cached)."""
    global _client
    if _client is None:
        from openai import AsyncOpenAI

        _client = AsyncOpenAI(api_key=get_settings().openai_api_key)
    return _client


def _extension_for(mime_type: str) -> str:
    if "webm" in mime_type:
        return "webm"
    if "ogg" in mime_type:
        return "ogg"
    if "mp4" in mime_type or "m4a" in mime_type:
        return "m4a"
    return "wav"


async def transcribe_audio(audio_bytes: bytes, mime_type: str = "audio/webm") -> str:
    """Transcribe an audio chunk to text using the Whisper API.

    Returns the transcribed text, or an empty string when the API key is
    missing or the request fails. Errors are logged but never raised so
    transcription failures don't crash the WebSocket receive loop.
    """
    settings = get_settings()
    if not settings.openai_api_key:
        return ""

    if not audio_bytes:
        return ""

    try:
        client = _get_client()
        extension = _extension_for(mime_type)
        result = await client.audio.transcriptions.create(
            model=settings.whisper_model,
            file=(f"chunk.{extension}", io.BytesIO(audio_bytes)),
        )
        return result.text.strip()
    except Exception as exc:  # noqa: BLE001 - broad catch is intentional
        logger.warning("Whisper transcription failed: %s", exc)
        return ""
