from fastapi import APIRouter, status
from fastapi.responses import JSONResponse
from motor.motor_asyncio import AsyncIOMotorClient

from app.ai.rag.retrieval import ensure_collection
from app.core.config import get_settings

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
async def health_check() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/health/ready")
async def readiness_check() -> JSONResponse:
    settings = get_settings()
    qdrant_ready = await ensure_collection()
    mongodb_ready = False
    mongo_client = AsyncIOMotorClient(
        settings.mongodb_uri,
        serverSelectionTimeoutMS=1500,
    )
    try:
        await mongo_client.admin.command("ping")
        mongodb_ready = True
    except Exception:
        mongodb_ready = False
    finally:
        mongo_client.close()

    return JSONResponse(
        status_code=(
            status.HTTP_200_OK
            if mongodb_ready and qdrant_ready
            else status.HTTP_503_SERVICE_UNAVAILABLE
        ),
        content={
            "status": "ready" if mongodb_ready and qdrant_ready else "degraded",
            "mongodb": "ready" if mongodb_ready else "unavailable",
            "qdrant": "ready" if qdrant_ready else "unavailable",
            "groq": "configured" if settings.groq_api_key else "not-configured",
            "whisper": "configured" if settings.openai_api_key else "not-configured",
        },
    )
