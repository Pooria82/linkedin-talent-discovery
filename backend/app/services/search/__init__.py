"""Search services package."""

from app.services.search.base import BaseSearchEngine
from app.services.search.elastic import ElasticsearchService
from app.services.search.elastic_mapping import ELASTICSEARCH_INDEX_SETTINGS
from app.services.search.sqlite import DatabaseSearchService, SqliteSearchService
from app.services.search.sqlite_schema import SQLITE_INIT_SCHEMA, SQLITE_PRAGMAS

__all__ = [
    "BaseSearchEngine",
    "ElasticsearchService",
    "ELASTICSEARCH_INDEX_SETTINGS",
    "SqliteSearchService",
    "DatabaseSearchService",
    "SQLITE_INIT_SCHEMA",
    "SQLITE_PRAGMAS",
]

