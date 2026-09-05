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

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.errors import register_error_handlers
from app.core.middleware import RequestTracingMiddleware, SecurityHeadersMiddleware
from app.etl.parser import MultiFormatParser
from app.etl.sanitizer import ProfileSanitizer
from app.services.search.strategy import search_manager

logger = logging.getLogger("app.main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application startup and shutdown lifecycle events."""
    # 1. Ensure schemas and indexes exist
    try:
        search_manager.create_index_if_not_exists()
    except Exception as err:
        logger.warning("Index initialization encountered an issue: %s", err)

    # 2. Check if local database is empty; if so, attempt seed ingestion
    try:
        if search_manager.sqlite_service.count_profiles() == 0:
            candidates = [
                settings.DEFAULT_DATASET_PATH,
                "./data/sample_input.csv",
                "../data/sample_input.csv",
                "./300 user linkedin.txt",
                "../300 user linkedin.txt",
            ]
            for candidate in candidates:
                if candidate and os.path.isfile(candidate):
                    logger.info("Database is empty. Ingesting seed dataset from: %s", candidate)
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

# 1. Security Headers Middleware
app.add_middleware(SecurityHeadersMiddleware)

# 2. Observability & Tracing Middleware
app.add_middleware(RequestTracingMiddleware)

# 3. CORS Configuration
if settings.cors_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin) for origin in settings.cors_origins],
        allow_credentials=True,
        allow_methods=["*"],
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
