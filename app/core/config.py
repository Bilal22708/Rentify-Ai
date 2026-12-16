"""Application settings.

Credentials are read from the existing .env file using the *actual* variable
names present in that file. No secret is ever logged or hard-coded here.
"""

from __future__ import annotations

import logging
import os
import secrets
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlparse

from pydantic import AliasChoices, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class CloudinaryConfig:
    cloud_name: str
    api_key: str
    api_secret: str
    url: str


def _is_placeholder(value: str) -> bool:
    candidate = value.strip().lower()
    if candidate.startswith("<") and candidate.endswith(">"):
        return True
    return candidate in {"", "your_api_key", "your_api_secret", "your_cloud_name", "xxx", "changeme", "placeholder"}


def _parse_cloudinary(raw: str | None) -> CloudinaryConfig | None:
    """Accept either a real CLOUDINARY_URL or the nested value found in .env.

    The supplied .env contains:
        CLOUDINARY_API_KEY=CLOUDINARY_URL=cloudinary://<key>:<secret>@<cloud>
    Placeholders are detected and treated as 'not configured'.
    """
    if not raw:
        return None
    value = raw.strip()
    if value.upper().startswith("CLOUDINARY_URL="):
        value = value.split("=", 1)[1].strip()
    if not value.startswith("cloudinary://"):
        value = f"cloudinary://{value}"
    parsed = urlparse(value)
    if parsed.scheme != "cloudinary" or not parsed.netloc:
        return None
    auth, separator, cloud_name = parsed.netloc.rpartition("@")
    api_key, colon, api_secret = auth.partition(":")
    if not (separator and colon and api_key and api_secret and cloud_name):
        return None
    if _is_placeholder(api_key) or _is_placeholder(api_secret) or _is_placeholder(cloud_name):
        return None
    return CloudinaryConfig(
        cloud_name=cloud_name,
        api_key=api_key,
        api_secret=api_secret,
        url=f"cloudinary://{api_key}:{api_secret}@{cloud_name}",
    )


def _get_or_create_dev_jwt_secret() -> str:
    """A generated, persisted development secret (never a hard-coded one)."""
    secret_path = Path.cwd() / ".secrets" / "jwt_secret.key"
    if secret_path.exists():
        existing = secret_path.read_text(encoding="utf-8").strip()
        if existing:
            return existing
    secret_path.parent.mkdir(parents=True, exist_ok=True)
    generated = secrets.token_urlsafe(48)
    secret_path.write_text(generated, encoding="utf-8")
    try:
        secret_path.chmod(0o600)
    except OSError:  # Windows ignores POSIX permissions
        pass
    logger.warning(
        "JWT_SECRET_KEY is not configured; generated a local development secret at %s. "
        "Set JWT_SECRET_KEY explicitly in production.",
        secret_path.name,
    )
    return generated


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # The names below mirror the provided .env. Standard names are accepted too.
    openai_api_key: str = Field(validation_alias=AliasChoices("OPENAI_API_KEY", "OPENAI_KEY"))
    database_api_key: str = Field(
        validation_alias=AliasChoices("DATABASE_API_KEY", "DATABASE_URL", "POSTGRES_URL")
    )
    langsmith_api_key: str | None = Field(
        default=None, validation_alias=AliasChoices("LANGSMITH_API_KEY", "LANGCHAIN_API_KEY")
    )
    cloudinary_api_key: str | None = Field(
        default=None, validation_alias=AliasChoices("CLOUDINARY_API_KEY", "CLOUDINARY_URL")
    )

    # Optional / sensible defaults
    jwt_secret_key: str | None = None
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7
    openai_model: str = "gpt-4o-mini"
    openai_temperature: float = 0.0
    langsmith_tracing: bool = True
    langsmith_project: str = "rentify-ai"
    max_upload_mb: float = 5.0
    max_tool_rounds: int = 4
    environment: str = "development"
    database_echo: bool = False
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    @field_validator("database_api_key")
    @classmethod
    def _normalise_database_url(cls, value: str) -> str:
        if value.startswith("postgres://"):
            return "postgresql+psycopg://" + value[len("postgres://") :]
        if value.startswith("postgresql://"):
            return "postgresql+psycopg://" + value[len("postgresql://") :]
        return value

    @property
    def database_url(self) -> str:
        return self.database_api_key

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def jwt_secret(self) -> str:
        return self.jwt_secret_key or _get_or_create_dev_jwt_secret()

    @property
    def cloudinary(self) -> CloudinaryConfig | None:
        return _parse_cloudinary(self.cloudinary_api_key)


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()


def _configure_external_env() -> None:
    """Export config to env for LangChain/LangSmith clients that read os.environ."""
    os.environ.setdefault("OPENAI_API_KEY", settings.openai_api_key)
    if settings.langsmith_api_key and not _is_placeholder(settings.langsmith_api_key):
        os.environ.setdefault("LANGSMITH_API_KEY", settings.langsmith_api_key)
        os.environ.setdefault("LANGCHAIN_API_KEY", settings.langsmith_api_key)
    if settings.langsmith_tracing:
        os.environ.setdefault("LANGSMITH_TRACING", "true")
        os.environ.setdefault("LANGCHAIN_TRACING_V2", "true")
    os.environ.setdefault("LANGSMITH_PROJECT", settings.langsmith_project)
    os.environ.setdefault("LANGCHAIN_PROJECT", settings.langsmith_project)


_configure_external_env()
