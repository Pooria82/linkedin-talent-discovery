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

    # Redirect to isolated temporary SQLite instance
    settings.DATABASE_URL = f"sqlite:///{test_db_file}"
    test_service = SqliteSearchService(db_path=test_db_file)
    test_service.create_index_if_not_exists()
    search_manager.sqlite_service = test_service

    yield

    # Restore original settings
    settings.DATABASE_URL = orig_url
    search_manager.sqlite_service = orig_service
