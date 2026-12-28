"""Only synthetic local fixtures. Never connect to a developer's search cluster."""

import os
from pathlib import Path
from unittest.mock import patch

import pytest

os.environ.update(
    DEMO_MODE="false",
    SEARCH_ENGINE="elasticsearch",
    DATABASE_URL="sqlite:///:memory:",
    DEFAULT_DATASET_PATH="",
    ELASTICSEARCH_URL="http://127.0.0.1:1",
)

from app.services.search.sqlite import SqliteSearchService  # noqa: E402
from app.services.search.strategy import search_manager  # noqa: E402
from app.synthetic import payload  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def isolate_test_database(tmp_path_factory):
    store = SqliteSearchService(db_path=str(tmp_path_factory.mktemp("test_db") / "test.db"))
    assert store.create_index_if_not_exists()
    with (
        patch.object(search_manager, "sqlite_service", store),
        patch.object(search_manager.elasticsearch_service, "is_healthy", return_value=False),
    ):
        yield


@pytest.fixture
def synthetic_file(tmp_path: Path) -> Path:
    seed = tmp_path / "synthetic.json"
    seed.write_bytes(payload())
    return seed
