"""System health and readiness endpoints."""

from __future__ import annotations

import time
from datetime import datetime, timezone

from fastapi import APIRouter

from ..config import config

router = APIRouter(tags=["system"])

_START_TIME = time.monotonic()


def _build_health_payload() -> dict:
    return {
        "status": "ok",
        "service": config.SERVICE_NAME,
        "version": config.VERSION,
        "environment": config.APP_ENV,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "uptimeSeconds": int(time.monotonic() - _START_TIME),
    }


@router.get("/health")
async def health() -> dict:
    return {"success": True, "data": _build_health_payload()}


@router.get("/ready")
async def ready() -> dict:
    return {"success": True, "data": _build_health_payload()}


@router.get("/api/py/health")
async def api_health() -> dict:
    return {"success": True, "data": _build_health_payload()}
