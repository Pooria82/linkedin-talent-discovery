import os
import pytest
from app.core.config import settings
from app.services.search.strategy import search_manager
from app.services.search.sqlite import SqliteSearchService


@pytest.fixture(scope="session", autouse=True)
def isolate_test_database(tmp_path_factory):
    """
    Prevent automated test suites from polluting or mutating the local
    development database (data/linkedin.db).
    """
    temp_dir = tmp_path_factory.mktemp("test_db")
    test_db_file = str(temp_dir / "test_linkedin.db")

    orig_url = settings.DATABASE_URL
    orig_service = search_manager.sqlite_service
    orig_es_index = settings.ELASTICSEARCH_INDEX

    # Redirect to isolated temporary SQLite instance
    settings.DATABASE_URL = f"sqlite:///{test_db_file}"
    test_service = SqliteSearchService(db_path=test_db_file)
    test_service.create_index_if_not_exists()
    search_manager.sqlite_service = test_service

    # Redirect to isolated temporary Elasticsearch index
    test_es_index = "test_linkedin_profiles_session"
    settings.ELASTICSEARCH_INDEX = test_es_index
    orig_es_service_index = None
    if search_manager.elasticsearch_service is not None:
        orig_es_service_index = search_manager.elasticsearch_service.index_name
        search_manager.elasticsearch_service.index_name = test_es_index
        try:
            if search_manager.elasticsearch_service.is_healthy(force=True):
                search_manager.elasticsearch_service.create_index_if_not_exists()
        except Exception:
            pass

    yield

    # Restore original settings and clean up test resources
    settings.DATABASE_URL = orig_url
    search_manager.sqlite_service = orig_service

    if search_manager.elasticsearch_service is not None:
        try:
            if search_manager.elasticsearch_service.is_healthy(force=True):
                search_manager.elasticsearch_service.delete_index()
        except Exception:
            pass
        if orig_es_service_index:
            search_manager.elasticsearch_service.index_name = orig_es_service_index

    settings.ELASTICSEARCH_INDEX = orig_es_index
