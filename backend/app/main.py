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


API_DESCRIPTION = """
### Executive Summary
The **LinkedIn Talent Discovery & Search Engine** is an enterprise-grade platform engineered for sub-15ms talent acquisition, candidate intelligence, and profile discovery across massive datasets.

---

### Core Architecture & Key Capabilities

- **⚡ Transparent Dual-Engine Hybrid Architecture**:
  - **Primary**: Elasticsearch 8.11 cluster with BM25 custom similarity scoring, ngram/edge_ngram tokenizers, fuzziness auto-tuning, and multi-field weighted highlights (`full_name^4`, `primary_job_title^3`, `skills^2`, etc.).
  - **Secondary / Zero-Config**: Embedded SQLite database with FTS5 virtual tables, trigram tokenizers, and instant automatic failover whenever Elasticsearch is unreachable.
- **🔍 Advanced Search & Discovery**:
  - Full-text multi-field search with typo tolerance and BM25 relevance rankings.
  - Prefix / typeahead autocomplete suggestions across candidate names, titles, companies, and technical skills.
  - Multi-attribute disjunctive faceted aggregations with real-time dynamic bucket counts.
  - Geo-distance proximity filtering using Haversine indexing.
  - Range filtering on years of experience and compensation tiers.
- **📥 Robust Multi-Format ETL Ingestion**:
  - Direct ingestion of TXT, CSV, JSON, and JSONL candidate datasets (up to 15 MB).
  - Schema normalization, deduplication, and PII/data sanitization.
  - Immediate synchronous dual-indexing into both search engines.
- **🛡️ Enterprise Hardening & Observability**:
  - Strict Content Security Policy (CSP), OWASP security headers, and token-bucket rate limiting (120 req/min).
  - Standardized RFC 7807 Problem Details error schemas.
  - RFC 5785 health diagnostics and aggregated RED metrics (Rate, Errors, Duration percentiles p50/p95/p99).
"""

TAGS_METADATA = [
    {
        "name": "Search & Discovery",
        "description": (
            "Candidate discovery endpoints. Features BM25 relevance scoring, typo tolerance, "
            "multi-field highlights, typeahead autocomplete, and disjunctive faceted filtering "
            "with sub-15ms response times and transparent dual-engine failover."
        ),
    },
    {
        "name": "Candidate Profiles",
        "description": (
            "Canonical candidate profile retrieval and entity inspection. Exposes sanitized "
            "work histories, educational records, normalized technical skills, contact details, and salary statistics."
        ),
    },
    {
        "name": "Data Ingestion & ETL",
        "description": (
            "Multi-format dataset ingestion pipeline. Accepts TXT, CSV, JSON, and JSONL uploads, "
            "executes automated schema normalization and data sanitization, and performs immediate synchronous dual-indexing."
        ),
    },
    {
        "name": "System & Observability",
        "description": (
            "RFC 5785 compliant health diagnostics, engine readiness probes, cluster state inspection, "
            "and RED metrics (Rate, Errors, Duration) telemetry."
        ),
    },
    {
        "name": "Root",
        "description": "Root navigation and API entry point metadata.",
    },
]


app = FastAPI(
    title="LinkedIn Talent Discovery & Search Engine API",
    description=API_DESCRIPTION,
    version="1.0.0",
    openapi_tags=TAGS_METADATA,
    contact={
        "name": "LinkedIn Talent Discovery Team",
        "url": "https://github.com/Pooria82/linkedin-talent-discovery",
    },
    license_info={
        "name": "MIT License",
        "url": "https://opensource.org/licenses/MIT",
    },
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url=f"{settings.API_V1_STR}/docs",
    redoc_url=f"{settings.API_V1_STR}/redoc",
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
