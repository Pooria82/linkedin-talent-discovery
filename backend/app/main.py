"""FastAPI entry point for the read-only demo and explicit local development."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import RedirectResponse

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.errors import register_error_handlers
from app.core.middleware import RateLimitMiddleware, RequestTracingMiddleware, SecurityHeadersMiddleware
from app.core.telemetry import configure_logging
from app.demo import initialize
from app.etl.parser import MultiFormatParser
from app.etl.sanitizer import ProfileSanitizer
from app.services.search.strategy import search_manager

configure_logging(settings.LOG_LEVEL)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Fail closed in demo mode. Local development may use one explicit file."""
    seed = Path(settings.DEFAULT_DATASET_PATH)
    if settings.DEMO_MODE:
        initialize(search_manager.sqlite_service, seed)
    else:
        search_manager.create_index_if_not_exists()
        db_empty = search_manager.sqlite_service.count_profiles() == 0
        es_empty = (
            settings.SEARCH_ENGINE != "database"
            and search_manager.elasticsearch_service.is_healthy()
            and search_manager.elasticsearch_service.count_profiles() == 0
        )
        if seed.is_file() and (db_empty or es_empty):
            rows, _ = MultiFormatParser().parse(seed)
            search_manager.index_profiles(ProfileSanitizer.sanitize_profiles(rows))
    yield


def create_app() -> FastAPI:
    """Register private capabilities only when explicitly running in development."""
    prefix = settings.API_V1_STR
    dev = not settings.DEMO_MODE
    api = FastAPI(
        title="LinkedIn Talent Discovery & Search Engine API" if dev else settings.PROJECT_NAME,
        openapi_tags=[
            {"name": name}
            for name in (
                "Search & Discovery",
                "Candidate Profiles",
                "System & Observability",
                "Data Ingestion & ETL",
                "Root",
            )
        ]
        if dev
        else None,
        version="1.0.0",
        openapi_url=f"{prefix}/openapi.json" if dev else None,
        docs_url=f"{prefix}/docs" if dev else None,
        redoc_url=f"{prefix}/redoc" if dev else None,
        lifespan=lifespan,
    )
    api.add_middleware(GZipMiddleware, minimum_size=500)
    api.add_middleware(RateLimitMiddleware)
    api.add_middleware(RequestTracingMiddleware)
    api.add_middleware(SecurityHeadersMiddleware)
    if settings.cors_origins:
        api.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins,
            allow_methods=["GET", "POST"],
            allow_headers=["Content-Type", "X-Search-Engine"],
        )
    register_error_handlers(api)
    api.include_router(api_router, prefix=prefix)
    if dev:
        from app.api.v1.endpoints import health, ingest

        api.include_router(ingest.router, prefix=prefix, tags=["Data Ingestion & ETL"])
        api.get(f"{prefix}/metrics")(health.get_metrics)

        @api.get("/docs", include_in_schema=False)
        async def docs_redirect() -> RedirectResponse:
            return RedirectResponse(url=f"{prefix}/docs")

        @api.get("/redoc", include_in_schema=False)
        async def redoc_redirect() -> RedirectResponse:
            return RedirectResponse(url=f"{prefix}/redoc")

    @api.get("/")
    async def root() -> dict[str, str | None]:
        return {
            "title": settings.PROJECT_NAME,
            "version": "1.0.0",
            "docsUrl": api.docs_url,
            "healthUrl": f"{prefix}/health",
        }

    return api


app = create_app()
