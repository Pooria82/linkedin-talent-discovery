"""
API v1 router aggregator.

Mounts sub-routers for search, facets, profile management, dataset ingestion,
and system health.
"""

from fastapi import APIRouter
from app.api.v1.endpoints import health, ingest, profiles, search

api_router = APIRouter()

api_router.include_router(search.router, tags=["Search & Discovery"])
api_router.include_router(profiles.router, tags=["Candidate Profiles"])
api_router.include_router(ingest.router, tags=["Data Ingestion & ETL"])
api_router.include_router(health.router, tags=["System & Observability"])
