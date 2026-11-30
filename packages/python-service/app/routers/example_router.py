"""Example domain router demonstrating typed Pydantic endpoints.

Replace or extend this router when implementing custom Python capabilities
(e.g., ML inference, data processing, document parsing, or background tasks).
"""

from __future__ import annotations

import sys
from fastapi import APIRouter
from pydantic import BaseModel, Field

from ..config import config

router = APIRouter(prefix="/api/py", tags=["example"])


class EchoRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    uppercase: bool = False


@router.get("/info")
async def get_info() -> dict:
    return {
        "success": True,
        "data": {
            "service": config.SERVICE_NAME,
            "version": config.VERSION,
            "environment": config.APP_ENV,
            "pythonVersion": f"{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}",
        },
    }


@router.post("/echo")
async def post_echo(payload: EchoRequest) -> dict:
    text = payload.message.upper() if payload.uppercase else payload.message
    return {
        "success": True,
        "data": {
            "echo": text,
            "length": len(text),
        },
    }
