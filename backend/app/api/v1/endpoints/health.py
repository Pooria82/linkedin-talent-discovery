"""
Health check and diagnostic endpoint.

Exposes:
- GET /api/v1/health: System readiness, active engine, database connectivity,
  and Elasticsearch cluster status.

Documentation references:
- RFC 5785 / Health Checks in API Design: https://datatracker.ietf.org/doc/html/draft-inadarei-api-health-check
"""

from datetime import datetime, timezone
from typing import Any, Dict
from fastapi import APIRouter, HTTPException
from app.synthetic import COUNT
from app.core.config import settings
from app.core.telemetry import telemetry
from app.models.profile import HealthResponse
from app.services.search.strategy import search_manager

router = APIRouter()


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Health Check & System Diagnostics",
    description=(
        "Check system availability, active search engine mode, and connectivity to SQLite and Elasticsearch, "
        "including live cluster status and telemetry summary."
    ),
    responses={
        200: {
            "description": "Composite system health status (healthy, degraded, or unhealthy) with component diagnostics.",
        },
    },
)
def health_check() -> HealthResponse:
    """Evaluate health status across core services and search engines."""
    # Check SQLite health & profile count
    sqlite_healthy = search_manager.sqlite_service.is_healthy()
    sqlite_count = search_manager.sqlite_service.count_profiles() if sqlite_healthy else 0

    # Check Elasticsearch health & profile count
    database_only = settings.SEARCH_ENGINE == "database"
    es_healthy = not database_only and search_manager.elasticsearch_service.is_healthy()
    es_count = search_manager.elasticsearch_service.count_profiles() if es_healthy else 0
    es_cluster_status = search_manager.elasticsearch_service.get_cluster_health() if es_healthy else None

    # Determine composite system status
    if sqlite_healthy and (database_only or es_healthy):
        system_status = "healthy"
    elif sqlite_healthy or es_healthy:
        system_status = "degraded"
    else:
        system_status = "unhealthy"

    if settings.DEMO_MODE:
        return HealthResponse(
            status=system_status,
            timestamp=datetime.now(timezone.utc).isoformat(),
            activeEngine="database",
            version="1.0.0",
            services={
                "api": "online",
                "demo": True,
                "ingest": False,
                "database": {"status": system_status, "engine": "sqlite", "profilesCount": sqlite_count},
                "elasticsearch": {"status": "disabled"},
            },
        )

    metrics_snap = telemetry.get_snapshot()
    telemetry_summary = {
        "requestsTotal": metrics_snap["requests"]["total"],
        "errorRatePercent": metrics_snap["requests"]["errorRatePercent"],
        "requestLatencyMs": metrics_snap["requests"]["latencyMs"],
        "queryLatencyMs": metrics_snap["queries"]["latencyMs"],
        "failoverEventsCount": metrics_snap["failoverEventsCount"],
    }

    return HealthResponse(
        status=system_status,
        timestamp=datetime.now(timezone.utc).isoformat(),
        activeEngine=settings.SEARCH_ENGINE,
        version="1.0.0",
        services={
            "api": "online",
            "demo": False,
            "ingest": True,
            "database": {
                "status": "healthy" if sqlite_healthy else "unhealthy",
                "engine": "sqlite",
                "profilesCount": sqlite_count,
            },
            "elasticsearch": {
                "status": "healthy" if es_healthy else ("disabled" if database_only else "unreachable"),
                "clusterStatus": es_cluster_status,
                "profilesCount": es_count,
            },
        },
        telemetry=telemetry_summary,
    )


@router.get("/live")
def liveness() -> dict[str, str]:
    """Process liveness, independent of storage."""
    return {"status": "online"}


@router.get("/ready")
def readiness() -> dict[str, str]:
    """Check the serving index, including FTS, and the required demo row count."""
    db = search_manager.sqlite_service
    if not db.is_healthy() or (settings.DEMO_MODE and db.count_profiles() != COUNT):
        raise HTTPException(503, "Search index unavailable.")
    return {"status": "ready"}


async def get_metrics() -> Dict[str, Any]:
    """Expose point-in-time RED metrics and query performance snapshot."""
    return telemetry.get_snapshot()
