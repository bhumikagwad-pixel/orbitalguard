"""Runtime settings loaded from environment variables."""

from __future__ import annotations

import os
from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = "sqlite+pysqlite:///./orbitalguard_local.db"
    redis_url: str = "redis://localhost:6379/0"
    celery_broker_url: str = "redis://localhost:6379/0"
    celery_result_backend: str = "redis://localhost:6379/1"
    celery_task_always_eager: bool = False
    auto_seed_demo: bool = False

    @model_validator(mode="after")
    def _configure_serverless_defaults(self) -> Settings:
        if os.getenv("VERCEL"):
            if self.database_url == "sqlite+pysqlite:///./orbitalguard_local.db":
                self.database_url = "sqlite+pysqlite:////tmp/orbitalguard_local.db"
            if "CELERY_TASK_ALWAYS_EAGER" not in os.environ:
                self.celery_task_always_eager = True
            if "AUTO_SEED_DEMO" not in os.environ:
                self.auto_seed_demo = True
        return self
    api_cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    alert_hmac_secret: str = "orbitalguard-dev-secret"
    log_level: str = "INFO"

    # Supabase & Auth
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    auth_required: bool = False

    # Gemini AI Copilot
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"

    # Security Hardening
    max_upload_bytes: int = 25 * 1024 * 1024
    rate_limit_per_minute: int = 180

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.api_cors_origins.split(",") if o.strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
