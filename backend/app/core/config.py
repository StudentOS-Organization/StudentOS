"""Application settings, read from environment variables and backend/.env."""

from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: Literal["development", "test", "production"] = "development"
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    # Comma-separated list of browser origins allowed to call the API.
    cors_allowed_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Public Supabase project URL and publishable (anon) key.
    # No service-role or secret key is required for Phase 2B.1 authentication.
    supabase_url: str = ""
    supabase_publishable_key: str = ""
    supabase_timeout_seconds: float = Field(default=5.0, gt=0, le=30.0)

    @model_validator(mode="after")
    def validate_supabase_url(self) -> "Settings":
        raw_url = self.supabase_url.strip()
        if not raw_url:
            return self

        parsed = urlsplit(raw_url)
        if parsed.scheme not in ("https", "http") or not parsed.hostname:
            raise ValueError("SUPABASE_URL must be a valid HTTP or HTTPS URL.")
        if parsed.username or parsed.password:
            raise ValueError("SUPABASE_URL must not contain embedded credentials.")
        if parsed.query or parsed.fragment:
            raise ValueError("SUPABASE_URL must not contain a query string or fragment.")
        if self.app_env == "production" and parsed.scheme != "https":
            raise ValueError("SUPABASE_URL must use HTTPS in production.")
        return self

    @property
    def cors_origins(self) -> list[str]:
        origins = [o.strip().rstrip("/") for o in self.cors_allowed_origins.split(",") if o.strip()]
        if "*" in origins:
            raise ValueError("CORS_ALLOWED_ORIGINS must list exact origins, not '*'")
        return origins

    @property
    def supabase_base_url(self) -> str:
        return self.supabase_url.strip().rstrip("/")

    @property
    def supabase_configured(self) -> bool:
        return bool(self.supabase_base_url and self.supabase_publishable_key.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
