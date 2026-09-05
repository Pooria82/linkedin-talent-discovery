from datetime import datetime, timezone
from fastapi import APIRouter
from app.core.config import settings

router = APIRouter()


@router.get("/health", summary="Health Check")
async def health_check():
    """
    Returns system status, active search engine, and health metrics.
    """
    return {
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "activeEngine": settings.SEARCH_ENGINE,
        "version": "1.0.0",
        "services": {
            "api": "online",
            "elasticsearchConfigured": bool(settings.ELASTICSEARCH_URL),
            "databaseConfigured": bool(settings.DATABASE_URL),
        },
    }
