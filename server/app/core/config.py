from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Roomly API"
    port: int = 8000
    client_url: str = "http://localhost:5173"
    jwt_secret: str = "development-only-secret"
    access_token_expire_minutes: int = 10080
    mongodb_uri: str = "mongodb://localhost:27017/roomly"
    mongodb_database: str = "roomly"
    turn_url: str = ""
    turn_username: str = ""
    turn_credential: str = ""
    openai_api_key: str = ""
    whisper_provider: str = "hosted"
    whisper_model: str = "whisper-1"
    whisper_local_model: str = "base"
    audio_chunk_interval_seconds: int = 5
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-20b"
    qdrant_url: str = "http://localhost:6333"
    qdrant_api_key: str = ""
    embedding_model: str = "all-MiniLM-L6-v2"
    preload_embeddings: bool = True

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
