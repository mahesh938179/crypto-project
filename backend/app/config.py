"""Application configuration loaded from environment variables."""

from pydantic_settings import BaseSettings
from functools import lru_cache
import os


class Settings(BaseSettings):
    """Application settings with defaults for local development."""

    DATABASE_URL: str = "sqlite:///./crypto.db"
    SECRET_KEY: str = "dev-secret-key-change-in-production-32chars"
    TELEGRAM_BOT_TOKEN: str = ""
    GEMINI_API_KEY: str = ""

    # JWT settings
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours
    ALGORITHM: str = "HS256"

    # CORS
    FRONTEND_URL: str = "http://localhost:5173"

    class Config:
        env_file = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env")
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    """Cached settings instance with Render PostgreSQL fix."""
    settings = Settings()
    # Render provides 'postgres://', but SQLAlchemy 2.0+ requires 'postgresql://'
    if settings.DATABASE_URL.startswith("postgres://"):
        settings.DATABASE_URL = settings.DATABASE_URL.replace("postgres://", "postgresql://", 1)
    return settings
