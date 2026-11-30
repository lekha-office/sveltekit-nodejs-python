"""FastAPI application entry point for the decoupled Python microservice."""

from __future__ import annotations

import logging
import multiprocessing.util as mp_util
import signal
import sys
import warnings
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import config
from .routers import example_router, system_router

# Suppress benign resource_tracker warnings on interpreter shutdown / SIGINT
warnings.filterwarnings(
    "ignore",
    category=UserWarning,
    module="multiprocessing.resource_tracker",
)

logger = logging.getLogger("python_service")


def _handle_term_signal(_signum: int, _frame: object) -> None:
    try:
        mp_util._run_finalizers()
    except Exception:
        pass
    sys.exit(0)


try:
    signal.signal(signal.SIGTERM, _handle_term_signal)
except Exception:
    pass


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Starting %s v%s (%s)", config.SERVICE_NAME, config.VERSION, config.APP_ENV)
    yield
    try:
        mp_util._run_finalizers()
    except Exception:
        pass
    logger.info("Stopped %s cleanly", config.SERVICE_NAME)


def create_app() -> FastAPI:
    application = FastAPI(
        title="Boilerplate Python Microservice",
        version=config.VERSION,
        description="Decoupled Python FastAPI sidecar for the SvelteKit PWA monorepo.",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=config.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @application.middleware("http")
    async def add_zero_cache_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["Cache-Control"] = (
            "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0"
        )
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
        response.headers["Surrogate-Control"] = "no-store"
        return response

    @application.exception_handler(HTTPException)
    async def http_exception_handler(_request: Request, exc: HTTPException):
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "success": False,
                "error": {
                    "code": f"HTTP_{exc.status_code}",
                    "message": str(exc.detail),
                },
            },
        )

    @application.exception_handler(RequestValidationError)
    async def validation_exception_handler(_request: Request, exc: RequestValidationError):
        details = "; ".join(
            f"{'.'.join(map(str, err.get('loc', [])))}: {err.get('msg', '')}"
            for err in exc.errors()
        )
        return JSONResponse(
            status_code=400,
            content={
                "success": False,
                "error": {
                    "code": "VALIDATION_ERROR",
                    "message": details or "Invalid request payload",
                },
            },
        )

    @application.exception_handler(Exception)
    async def generic_exception_handler(_request: Request, exc: Exception):
        logger.exception("Unhandled error in python-service: %s", exc)
        return JSONResponse(
            status_code=500,
            content={
                "success": False,
                "error": {
                    "code": "INTERNAL_ERROR",
                    "message": "Internal server error",
                },
            },
        )

    application.include_router(system_router.router)
    application.include_router(example_router.router)

    @application.get("/")
    async def root() -> dict:
        return {
            "success": True,
            "data": {
                "service": config.SERVICE_NAME,
                "version": config.VERSION,
                "environment": config.APP_ENV,
            },
        }

    return application


app = create_app()
