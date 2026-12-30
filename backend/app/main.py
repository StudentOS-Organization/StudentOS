"""FastAPI application entry point: `uvicorn app.main:app`."""

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import admin, health, me
from app.core.config import Settings, get_settings


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    logging.basicConfig(level=settings.log_level, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

    show_docs = settings.app_env != "production"
    app = FastAPI(
        title="StudentOS API",
        version="0.1.0",
        docs_url="/docs" if show_docs else None,
        redoc_url=None,
        openapi_url="/openapi.json" if show_docs else None,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "PATCH", "PUT", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
    )
    # /health has no prefix. Feature routers go under /api/v1.
    app.include_router(health.router)
    app.include_router(me.router, prefix="/api/v1")
    app.include_router(admin.router, prefix="/api/v1/admin")
    return app


app = create_app()
