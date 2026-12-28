"""
Search strategy manager implementing the Strategy Pattern for dual search engines.

Enables transparent switching and automatic failover between Elasticsearch 8.x
and SQLite Database FTS5 based on environment configuration, HTTP headers,
or query parameters.

Documentation references:
- Strategy Pattern: https://refactoring.guru/design-patterns/strategy
- FastAPI Dependencies: https://fastapi.tiangolo.com/tutorial/dependencies/
"""

from enum import Enum
import logging
from typing import Any, Dict, List, Optional, Tuple

from fastapi import Header, Query

from app.core.config import settings
from app.models.profile import (
    CanonicalProfile,
    FacetsResponse,
    SearchResponse,
)
from app.services.search.base import BaseSearchEngine
from app.services.search.elastic import ElasticsearchService
from app.services.search.sqlite import SqliteSearchService

logger = logging.getLogger(__name__)


class SearchEngineType(str, Enum):
    """Supported search engine backend types."""

    ELASTICSEARCH = "elasticsearch"
    DATABASE = "database"
    AUTO = "auto"


class SearchStrategyManager(BaseSearchEngine):
    """
    Orchestrates search execution across Elasticsearch and SQLite FTS5.
    Provides dynamic engine resolution, dual-sync indexing, and graceful failover.
    """

    def __init__(
        self,
        elasticsearch_service: Optional[ElasticsearchService] = None,
        sqlite_service: Optional[SqliteSearchService] = None,
    ) -> None:
        self._elastic = elasticsearch_service
        self.sqlite_service = sqlite_service or SqliteSearchService()

    @property
    def elasticsearch_service(self) -> ElasticsearchService:
        """Database mode must never construct or contact an Elasticsearch client."""
        if settings.SEARCH_ENGINE == "database":
            raise RuntimeError("Elasticsearch disabled")
        if self._elastic is None:
            self._elastic = ElasticsearchService()
        return self._elastic

    @staticmethod
    def normalize_engine_name(name: Optional[str]) -> Optional[SearchEngineType]:
        """
        Map diverse engine alias strings to standardized SearchEngineType.

        Aliases:
            - 'es', 'elastic', 'elasticsearch' -> ELASTICSEARCH
            - 'db', 'database', 'sql', 'sqlite' -> DATABASE
            - 'auto' -> AUTO
        """
        if not name or not isinstance(name, str):
            return None

        cleaned = name.strip().lower()
        if cleaned in ("es", "elastic", "elasticsearch"):
            return SearchEngineType.ELASTICSEARCH
        if cleaned in ("db", "database", "sql", "sqlite"):
            return SearchEngineType.DATABASE
        if cleaned == "auto":
            return SearchEngineType.AUTO

        return None

    def resolve_engine(
        self,
        requested_engine: Optional[str] = None,
        allow_fallback: bool = True,
    ) -> Tuple[BaseSearchEngine, SearchEngineType, bool]:
        """
        Determine which search engine to use based on request overrides, environment defaults,
        and cluster health.

        Returns:
            Tuple of (engine_instance, engine_type, fallback_used).
        """
        # 1. Resolve target engine type from request override or environment default
        target_type = self.normalize_engine_name(requested_engine)
        if target_type is None:
            target_type = self.normalize_engine_name(settings.SEARCH_ENGINE) or SearchEngineType.ELASTICSEARCH

        # 2. Database engine requested explicitly
        if settings.SEARCH_ENGINE == "database" or target_type == SearchEngineType.DATABASE:
            return self.sqlite_service, SearchEngineType.DATABASE, False

        # 3. Elasticsearch requested or auto mode
        es_healthy = self.elasticsearch_service.is_healthy()

        if es_healthy:
            return self.elasticsearch_service, SearchEngineType.ELASTICSEARCH, False

        # 4. Fallback condition: Elasticsearch is requested but unhealthy
        if allow_fallback:
            from app.core.telemetry import telemetry

            telemetry.record_failover()
            logger.warning(
                "Elasticsearch engine is unreachable. Gracefully falling back to SQLite database engine.",
                extra={
                    "event": "engine_fallback_triggered",
                    "fromEngine": "elasticsearch",
                    "toEngine": "database",
                },
            )
            return self.sqlite_service, SearchEngineType.DATABASE, True

        return self.elasticsearch_service, SearchEngineType.ELASTICSEARCH, False

    def is_healthy(self, engine: Optional[str] = None) -> bool:
        """Check health of the resolved or specified engine."""
        if settings.SEARCH_ENGINE == "database":
            return self.sqlite_service.is_healthy()
        if engine:
            target_type = self.normalize_engine_name(engine)
            if target_type == SearchEngineType.DATABASE:
                return self.sqlite_service.is_healthy()
            return self.elasticsearch_service.is_healthy()

        # By default, system is healthy if at least one engine is operational
        return self.elasticsearch_service.is_healthy() or self.sqlite_service.is_healthy()

    def create_index_if_not_exists(self, engine: Optional[str] = None) -> bool:
        """Ensure search indexes/schemas exist in either the specified or both engines."""
        target_type = self.normalize_engine_name(engine)

        if settings.SEARCH_ENGINE == "database" or target_type == SearchEngineType.DATABASE:
            return self.sqlite_service.create_index_if_not_exists()
        if target_type == SearchEngineType.ELASTICSEARCH:
            return self.elasticsearch_service.create_index_if_not_exists()

        # Initialize both engines
        sqlite_ok = self.sqlite_service.create_index_if_not_exists()
        es_ok = self.elasticsearch_service.create_index_if_not_exists()
        return sqlite_ok and es_ok

    def index_profiles(
        self,
        profiles: List[CanonicalProfile],
        sync_both: bool = True,
        engine: Optional[str] = None,
    ) -> Tuple[int, int]:
        """
        Index profiles into search engines.

        If sync_both is True, synchronously indexes to both Elasticsearch and SQLite,
        guaranteeing the fallback database is always warm.
        """
        if not profiles:
            return 0, 0

        target_type = self.normalize_engine_name(engine)

        if settings.SEARCH_ENGINE == "database":
            return self.sqlite_service.index_profiles(profiles)
        if not sync_both and target_type:
            if target_type == SearchEngineType.DATABASE:
                return self.sqlite_service.index_profiles(profiles)
            return self.elasticsearch_service.index_profiles(profiles)

        # Dual-sync indexing
        sqlite_success, sqlite_failed = self.sqlite_service.index_profiles(profiles)

        es_success, es_failed = 0, len(profiles)
        if self.elasticsearch_service.is_healthy():
            try:
                es_success, es_failed = self.elasticsearch_service.index_profiles(profiles)
            except Exception as es_err:
                logger.warning("Elasticsearch dual-sync indexing failed: %s", es_err)

        logger.info(
            "Dual-sync indexing: SQLite (%d ok, %d failed), Elasticsearch (%d ok, %d failed)",
            sqlite_success,
            sqlite_failed,
            es_success,
            es_failed,
        )

        return sqlite_success, sqlite_failed

    def search(
        self,
        query: Optional[str] = None,
        filters: Optional[Dict[str, Any]] = None,
        page: int = 1,
        limit: int = 20,
        sort_by: Optional[str] = None,
        sort_order: str = "desc",
        include_facets: bool = True,
        engine: Optional[str] = None,
    ) -> SearchResponse:
        """
        Execute search using the resolved engine with automated fallback tracking.
        """
        resolved_engine, engine_type, fallback_used = self.resolve_engine(
            requested_engine=engine,
            allow_fallback=True,
        )

        response = resolved_engine.search(
            query=query,
            filters=filters,
            page=page,
            limit=limit,
            sort_by=sort_by,
            sort_order=sort_order,
            include_facets=include_facets,
        )

        # Ensure execution metadata accurately reflects the engine used and fallback status
        response.meta.engine = engine_type.value
        response.meta.fallback_used = fallback_used
        return response

    def autocomplete(
        self,
        prefix: str,
        limit: int = 10,
        engine: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Return typeahead autocomplete suggestions from the active engine."""
        resolved_engine, _, _ = self.resolve_engine(
            requested_engine=engine,
            allow_fallback=True,
        )
        return resolved_engine.autocomplete(prefix=prefix, limit=limit)

    def get_facets(
        self,
        query: Optional[str] = None,
        filters: Optional[Dict[str, Any]] = None,
        engine: Optional[str] = None,
    ) -> FacetsResponse:
        """Compute faceted aggregations using the active engine."""
        resolved_engine, _, _ = self.resolve_engine(
            requested_engine=engine,
            allow_fallback=True,
        )
        return resolved_engine.get_facets(query=query, filters=filters)

    def get_profile(
        self,
        profile_id: str,
        engine: Optional[str] = None,
    ) -> Optional[CanonicalProfile]:
        """
        Retrieve a profile by id from the resolved engine, with fallback to SQLite.
        """
        resolved_engine, _, _ = self.resolve_engine(
            requested_engine=engine,
            allow_fallback=True,
        )
        profile = resolved_engine.get_profile(profile_id)
        if profile is None and resolved_engine is not self.sqlite_service:
            profile = self.sqlite_service.get_profile(profile_id)
        return profile

    def count_profiles(self, engine: Optional[str] = None) -> int:
        """Return total profiles stored in the active engine or SQLite fallback."""
        resolved_engine, _, _ = self.resolve_engine(
            requested_engine=engine,
            allow_fallback=True,
        )
        count = resolved_engine.count_profiles()
        if count == 0 and resolved_engine is not self.sqlite_service:
            count = self.sqlite_service.count_profiles()
        return count


# Global singleton instance
search_manager = SearchStrategyManager()


def get_search_service(
    x_search_engine: Optional[str] = Header(None, alias="X-Search-Engine"),
    engine: Optional[str] = Query(None, alias="engine"),
) -> BaseSearchEngine:
    """
    FastAPI dependency injection provider resolving the appropriate search engine
    based on HTTP header 'X-Search-Engine' or query parameter '?engine='.
    """
    requested = x_search_engine or engine
    resolved, _, _ = search_manager.resolve_engine(requested_engine=requested)
    return resolved
