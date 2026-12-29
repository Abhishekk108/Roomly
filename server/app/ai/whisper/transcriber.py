"""Speech-to-text transcription via the OpenAI Whisper API.

This module wraps the hosted Whisper endpoint so audio chunks captured by
the client can be converted to text. It degrades gracefully when no API key
is configured (returns empty text) so the rest of the meeting flow is not
disrupted during local development without an OpenAI key.
"""

import asyncio
import io
import logging
import tempfile
from pathlib import Path

from app.core.config import get_settings

logger = logging.getLogger(__name__)

_client = None
_local_model = None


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


async def _transcribe_locally(audio_bytes: bytes, mime_type: str) -> str:
    global _local_model

    try:
        if _local_model is None:
            from faster_whisper import WhisperModel

            settings = get_settings()
            _local_model = WhisperModel(
                settings.whisper_local_model,
                device="cpu",
                compute_type="int8",
            )

        extension = _extension_for(mime_type)
        with tempfile.TemporaryDirectory() as temp_dir:
            audio_path = Path(temp_dir) / f"chunk.{extension}"
            audio_path.write_bytes(audio_bytes)
            segments, _ = await asyncio.to_thread(
                _local_model.transcribe,
                str(audio_path),
                beam_size=5,
            )
            text = " ".join(segment.text.strip() for segment in segments).strip()
            return text
    except Exception as exc:  # noqa: BLE001 - broad catch keeps meetings alive
        logger.warning("Local Whisper transcription failed: %s", exc)
        return ""


async def transcribe_audio(audio_bytes: bytes, mime_type: str = "audio/webm") -> str:
    """Transcribe an audio chunk to text using the Whisper API.

    Returns the transcribed text, or an empty string when the API key is
    missing or the request fails. Errors are logged but never raised so
    transcription failures don't crash the WebSocket receive loop.
    """
    settings = get_settings()
    if not audio_bytes:
        return ""

    provider = settings.whisper_provider.strip().lower()
    if provider == "local":
        return await _transcribe_locally(audio_bytes, mime_type)
    if provider == "hosted" and not settings.openai_api_key:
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
