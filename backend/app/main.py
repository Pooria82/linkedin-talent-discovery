"""
FastAPI application entry point.

Initializes middleware, security hardening, route handlers, RFC 7807 error formatting,
and background lifecycle events.
"""

from contextlib import asynccontextmanager
import logging
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.errors import register_error_handlers
from app.core.middleware import (
    RateLimitMiddleware,
    RequestTracingMiddleware,
    SecurityHeadersMiddleware,
)
from app.etl.parser import MultiFormatParser
from app.etl.sanitizer import ProfileSanitizer
from app.services.search.strategy import search_manager
from app.core.telemetry import configure_logging

# Configure structured JSON logging
configure_logging(getattr(settings, "LOG_LEVEL", "INFO"))

logger = logging.getLogger("app.main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application startup and shutdown lifecycle events."""
    # 1. Ensure schemas and indexes exist
    try:
        search_manager.create_index_if_not_exists()
    except Exception as err:
        logger.warning("Index initialization encountered an issue: %s", err)

    # 2. Check if local database or Elasticsearch index is empty; if so, attempt seed ingestion
    try:
        sqlite_count = search_manager.sqlite_service.count_profiles()
        es_empty = False
        if search_manager.elasticsearch_service.is_healthy(force=True):
            try:
                if search_manager.elasticsearch_service.count_profiles() == 0:
                    es_empty = True
            except Exception:
                pass

        if sqlite_count == 0 or es_empty:
            candidates = [
                settings.DEFAULT_DATASET_PATH,
                "/app/data/candidates_300.txt",
                "./data/candidates_300.txt",
                "../data/candidates_300.txt",
                "/app/data/candidates_300.json",
                "./data/candidates_300.json",
                "../data/candidates_300.json",
                "/app/data/300 user linkedin.txt",
                "./300 user linkedin.txt",
                "../300 user linkedin.txt",
            ]
            for candidate in candidates:
                if candidate and os.path.isfile(candidate):
                    logger.info("Search engine(s) need initialization (sqlite=%d, es_empty=%s). Ingesting seed from: %s", sqlite_count, es_empty, candidate)
                    try:
                        parser = MultiFormatParser()
                        raw_rows, _ = parser.parse(candidate)
                        if raw_rows:
                            sanitizer = ProfileSanitizer()
                            profiles = sanitizer.sanitize_profiles(raw_rows)
                            search_manager.index_profiles(profiles, sync_both=True)
                            logger.info("Successfully seeded %d profiles into search engines.", len(profiles))
                            break
                    except Exception as seed_err:
                        logger.warning("Failed to auto-seed from '%s': %s", candidate, seed_err)
    except Exception as seed_check_err:
        logger.debug("Seed check skipped: %s", seed_check_err)

    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url=f"{settings.API_V1_STR}/docs",
    redoc_url=f"{settings.API_V1_STR}/redoc",
    version="1.0.0",
    lifespan=lifespan,
)
# 1. Rate Limiting Middleware
app.add_middleware(RateLimitMiddleware)

# 2. Security Headers Middleware
app.add_middleware(SecurityHeadersMiddleware)

# 3. Observability & Tracing Middleware
app.add_middleware(RequestTracingMiddleware)

# 4. Defensive CORS Configuration
if settings.cors_origins:
    origins = [str(origin) for origin in settings.cors_origins]
    # Restrict credentials if wildcard is configured to prevent CORS misconfiguration vulnerability
    has_wildcard = "*" in origins
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=not has_wildcard,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "HEAD"],
        allow_headers=["*"],
    )

# 4. RFC 7807 Standardized Exception Handlers
register_error_handlers(app)

# 5. Mount API Routes
app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/", tags=["Root"])
async def root():
    """Root metadata and navigation links."""
    return {
        "title": settings.PROJECT_NAME,
        "version": "1.0.0",
        "docsUrl": f"{settings.API_V1_STR}/docs",
        "healthUrl": f"{settings.API_V1_STR}/health",
    }


@app.get("/docs", include_in_schema=False)
async def docs_redirect():
    """Redirect /docs to /api/v1/docs."""
    return RedirectResponse(url=f"{settings.API_V1_STR}/docs")


@app.get("/redoc", include_in_schema=False)
async def redoc_redirect():
    """Redirect /redoc to /api/v1/redoc."""
    return RedirectResponse(url=f"{settings.API_V1_STR}/redoc")
