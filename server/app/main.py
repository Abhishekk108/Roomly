from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.ai import router as ai_router
from app.api.routes.auth import router as auth_router
from app.api.routes.health import router as health_router
from app.api.routes.meetings import router as meetings_router
from app.api.routes.rooms import router as rooms_router
from app.core.config import get_settings
from app.db.database import database_lifespan
from app.websocket.routes import router as websocket_router

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    description="Roomly real-time meeting and AI knowledge API.",
    version="0.1.0",
    lifespan=database_lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.client_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(auth_router)
app.include_router(ai_router)
app.include_router(rooms_router)
app.include_router(meetings_router)
app.include_router(websocket_router)
