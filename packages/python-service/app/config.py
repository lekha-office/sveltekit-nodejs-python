"""Environment configuration for the Python microservice.

Loads variables from `packages/python-service/.env` (if present) and `os.environ`.
"""

from __future__ import annotations

import os
from pathlib import Path

SERVICE_ROOT = Path(__file__).resolve().parent.parent


def _load_dotenv_fallback(env_path: Path) -> None:
    """Minimal .env loader when python-dotenv is not installed."""
    if not env_path.is_file():
        return
    try:
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, value = line.partition("=")
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = value
    except OSError:
        pass


def load_env_file() -> None:
    env_file = SERVICE_ROOT / ".env"
    if not env_file.is_file():
        return
    try:
        from dotenv import load_dotenv  # type: ignore[import-not-found]

        load_dotenv(dotenv_path=env_file, override=False)
    except ImportError:
        _load_dotenv_fallback(env_file)


load_env_file()


class Config:
    """Centralized configuration for the Python microservice."""

    SERVICE_NAME: str = os.getenv("SERVICE_NAME", "python-service")
    VERSION: str = os.getenv("SERVICE_VERSION", "1.0.0")
    APP_ENV: str = os.getenv("APP_ENV", "development").lower()
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "5182"))
    CORS_ORIGINS: str = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5180,http://127.0.0.1:5180,http://localhost:5181,http://127.0.0.1:5181",
    )
    REQUEST_TIMEOUT_MS: int = int(os.getenv("REQUEST_TIMEOUT_MS", "30000"))

    @property
    def cors_origins_list(self) -> list[str]:
        raw = self.CORS_ORIGINS.strip()
        if raw == "*":
            return ["*"]
        return [origin.strip() for origin in raw.split(",") if origin.strip()]


config = Config()
