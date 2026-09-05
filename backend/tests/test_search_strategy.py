"""
Unit tests for the Search Engine Strategy Pattern.

Validates engine normalization, dynamic resolution, HTTP header and query param overrides,
dual-sync indexing, and automated graceful failover from Elasticsearch to SQLite FTS5.
"""

import sqlite3
from unittest.mock import MagicMock

import pytest

from app.models.profile import (
    CanonicalProfile,
    LocationInfo,
    PaginationMeta,
    ProfileSummaryResponse,
    SearchExecutionMeta,
    SearchResponse,
)
from app.services.search.elastic import ElasticsearchService
from app.services.search.sqlite import SqliteSearchService
from app.services.search.strategy import (
    SearchEngineType,
    SearchStrategyManager,
    get_search_service,
)


@pytest.fixture
def mock_es_service():
    """Mock ElasticsearchService with controllable health and search mocks."""
    es = MagicMock(spec=ElasticsearchService)
    es.is_healthy.return_value = True
    es.search.return_value = SearchResponse(
        data=[
            ProfileSummaryResponse(
                id="es-1",
                fullName="Elasticsearch Result",
                location=LocationInfo(formatted="San Francisco, CA"),
            )
        ],
        pagination=PaginationMeta(
            page=1,
            limit=20,
            totalItems=1,
            totalPages=1,
            hasNextPage=False,
            hasPrevPage=False,
        ),
        meta=SearchExecutionMeta(
            engine="elasticsearch",
            executionTimeMs=12.5,
        ),
    )
    return es


@pytest.fixture
def sqlite_in_memory():
    """Provide a real in-memory SQLite search service."""
    conn = sqlite3.connect(":memory:", check_same_thread=False)
    service = SqliteSearchService(connection=conn)
    service.create_index_if_not_exists()
    yield service
    conn.close()


@pytest.fixture
def strategy_manager(mock_es_service, sqlite_in_memory) -> SearchStrategyManager:
    """Instantiate SearchStrategyManager with mocked ES and real in-memory SQLite."""
    return SearchStrategyManager(
        elasticsearch_service=mock_es_service,
        sqlite_service=sqlite_in_memory,
    )


@pytest.fixture
def sample_profiles() -> list[CanonicalProfile]:
    return [
        CanonicalProfile(
            id="p-strat-1",
            fullName="Dennis Ritchie",
            primaryJobTitle="Principal Scientist",
            location=LocationInfo(formatted="Murray Hill, NJ"),
            skills=["c", "unix"],
            inferredYearsExperience=25.0,
        ),
        CanonicalProfile(
            id="p-strat-2",
            fullName="Ken Thompson",
            primaryJobTitle="Fellow",
            location=LocationInfo(formatted="Mountain View, CA"),
            skills=["unix", "go"],
            inferredYearsExperience=30.0,
        ),
    ]


class TestEngineNameNormalization:
    """Test string alias resolution into SearchEngineType enum."""

    def test_elasticsearch_aliases(self):
        for alias in ["es", "elastic", "elasticsearch", "ES", "ElasticSearch "]:
            assert SearchStrategyManager.normalize_engine_name(alias) == SearchEngineType.ELASTICSEARCH

    def test_database_aliases(self):
        for alias in ["db", "database", "sql", "sqlite", "DB", "SQLite "]:
            assert SearchStrategyManager.normalize_engine_name(alias) == SearchEngineType.DATABASE

    def test_auto_alias(self):
        assert SearchStrategyManager.normalize_engine_name("auto") == SearchEngineType.AUTO
        assert SearchStrategyManager.normalize_engine_name("AUTO") == SearchEngineType.AUTO

    def test_invalid_or_none_aliases(self):
        assert SearchStrategyManager.normalize_engine_name(None) is None
        assert SearchStrategyManager.normalize_engine_name("") is None
        assert SearchStrategyManager.normalize_engine_name("solr") is None


class TestEngineResolution:
    """Test engine resolution priority, health checks, and fallback."""

    def test_resolve_explicit_database(self, strategy_manager: SearchStrategyManager):
        engine, engine_type, fallback_used = strategy_manager.resolve_engine(
            requested_engine="database"
        )
        assert engine == strategy_manager.sqlite_service
        assert engine_type == SearchEngineType.DATABASE
        assert fallback_used is False

    def test_resolve_explicit_elasticsearch_when_healthy(
        self, strategy_manager: SearchStrategyManager, mock_es_service: MagicMock
    ):
        mock_es_service.is_healthy.return_value = True
        engine, engine_type, fallback_used = strategy_manager.resolve_engine(
            requested_engine="elasticsearch"
        )
        assert engine == mock_es_service
        assert engine_type == SearchEngineType.ELASTICSEARCH
        assert fallback_used is False

    def test_resolve_elasticsearch_graceful_fallback_when_unhealthy(
        self, strategy_manager: SearchStrategyManager, mock_es_service: MagicMock
    ):
        mock_es_service.is_healthy.return_value = False
        engine, engine_type, fallback_used = strategy_manager.resolve_engine(
            requested_engine="elasticsearch",
            allow_fallback=True,
        )
        # Should gracefully switch to SQLite
        assert engine == strategy_manager.sqlite_service
        assert engine_type == SearchEngineType.DATABASE
        assert fallback_used is True

    def test_resolve_auto_mode(
        self, strategy_manager: SearchStrategyManager, mock_es_service: MagicMock
    ):
        # When healthy, auto chooses Elasticsearch
        mock_es_service.is_healthy.return_value = True
        engine, engine_type, fallback = strategy_manager.resolve_engine(requested_engine="auto")
        assert engine == mock_es_service
        assert engine_type == SearchEngineType.ELASTICSEARCH
        assert fallback is False

        # When unhealthy, auto chooses SQLite
        mock_es_service.is_healthy.return_value = False
        engine_fallback, engine_type_fb, fallback_used = strategy_manager.resolve_engine(
            requested_engine="auto"
        )
        assert engine_fallback == strategy_manager.sqlite_service
        assert engine_type_fb == SearchEngineType.DATABASE
        assert fallback_used is True


class TestStrategySearchExecution:
    """Test search delegation, response metadata, and failover tracking."""

    def test_search_delegates_to_elasticsearch(
        self, strategy_manager: SearchStrategyManager, mock_es_service: MagicMock
    ):
        mock_es_service.is_healthy.return_value = True
        response = strategy_manager.search(query="unix", engine="elasticsearch")

        assert mock_es_service.search.called
        assert response.meta.engine == "elasticsearch"
        assert response.meta.fallback_used is False
        assert response.data[0].full_name == "Elasticsearch Result"

    def test_search_falls_back_to_sqlite_when_es_down(
        self,
        strategy_manager: SearchStrategyManager,
        mock_es_service: MagicMock,
        sample_profiles: list[CanonicalProfile],
    ):
        mock_es_service.is_healthy.return_value = False
        # Seed SQLite database
        strategy_manager.sqlite_service.index_profiles(sample_profiles)

        response = strategy_manager.search(query="Dennis", engine="elasticsearch")

        assert response.meta.engine == "database"
        assert response.meta.fallback_used is True
        assert len(response.data) == 1
        assert response.data[0].full_name == "Dennis Ritchie"

    def test_search_explicit_database(
        self,
        strategy_manager: SearchStrategyManager,
        mock_es_service: MagicMock,
        sample_profiles: list[CanonicalProfile],
    ):
        mock_es_service.is_healthy.return_value = True
        strategy_manager.sqlite_service.index_profiles(sample_profiles)

        response = strategy_manager.search(query="Thompson", engine="db")

        # Did NOT call ES search
        assert not mock_es_service.search.called
        assert response.meta.engine == "database"
        assert response.meta.fallback_used is False
        assert response.data[0].full_name == "Ken Thompson"


class TestDualSyncIndexing:
    """Test dual indexing synchronization ensuring standby readiness."""

    def test_dual_indexing_both_engines(
        self,
        strategy_manager: SearchStrategyManager,
        mock_es_service: MagicMock,
        sample_profiles: list[CanonicalProfile],
    ):
        mock_es_service.is_healthy.return_value = True
        mock_es_service.index_profiles.return_value = (2, 0)

        success, failed = strategy_manager.index_profiles(sample_profiles, sync_both=True)

        assert success == 2
        assert failed == 0
        assert mock_es_service.index_profiles.called

        # Verify SQLite received the data
        search_res = strategy_manager.sqlite_service.search(query="*")
        assert search_res.pagination.total_items == 2

    def test_dual_indexing_handles_es_outage_gracefully(
        self,
        strategy_manager: SearchStrategyManager,
        mock_es_service: MagicMock,
        sample_profiles: list[CanonicalProfile],
    ):
        mock_es_service.is_healthy.return_value = False

        success, failed = strategy_manager.index_profiles(sample_profiles, sync_both=True)

        # SQLite succeeded despite ES being offline
        assert success == 2
        assert failed == 0
        assert not mock_es_service.index_profiles.called


class TestFastAPIDependency:
    """Test FastAPI dependency injection resolution."""

    def test_dependency_resolves_from_header(self, strategy_manager: SearchStrategyManager):
        engine = get_search_service(x_search_engine="db", engine=None)
        assert isinstance(engine, SqliteSearchService)

    def test_dependency_resolves_from_query_param(self, strategy_manager: SearchStrategyManager):
        engine = get_search_service(x_search_engine=None, engine="database")
        assert isinstance(engine, SqliteSearchService)
