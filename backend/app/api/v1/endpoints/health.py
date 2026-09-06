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
from fastapi import APIRouter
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
async def health_check() -> HealthResponse:
    """Evaluate health status across core services and search engines."""
    # Check SQLite health & profile count
    sqlite_healthy = search_manager.sqlite_service.is_healthy()
    sqlite_count = search_manager.sqlite_service.count_profiles() if sqlite_healthy else 0

    # Check Elasticsearch health & profile count
    es_healthy = search_manager.elasticsearch_service.is_healthy()
    es_count = search_manager.elasticsearch_service.count_profiles() if es_healthy else 0
    es_cluster_status = search_manager.elasticsearch_service.get_cluster_health() if es_healthy else None

    # Determine composite system status
    if sqlite_healthy and es_healthy:
        system_status = "healthy"
    elif sqlite_healthy or es_healthy:
        system_status = "degraded"
    else:
        system_status = "unhealthy"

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
        active_engine=settings.SEARCH_ENGINE,
        version="1.0.0",
        services={
            "api": "online",
            "database": {
                "status": "healthy" if sqlite_healthy else "unhealthy",
                "engine": "sqlite",
                "profilesCount": sqlite_count,
            },
            "elasticsearch": {
                "status": "healthy" if es_healthy else "unreachable",
                "clusterStatus": es_cluster_status,
                "profilesCount": es_count,
            },
        },
        telemetry=telemetry_summary,
    )


@router.get(
    "/metrics",
    summary="RED Metrics Snapshot",
    description=(
        "Retrieve aggregated RED metrics (Request Rate, Error rate percentage, Duration percentiles p50/p95/p99) "
        "and engine query latency statistics."
    ),
    responses={
        200: {
            "description": "Aggregated RED metrics and query performance snapshot.",
        },
    },
)
async def get_metrics() -> Dict[str, Any]:
    """Expose point-in-time RED metrics and query performance snapshot."""
    return telemetry.get_snapshot()
