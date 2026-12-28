"""Production-mode HTTP checks with no external service or repository data."""

import json
from pathlib import Path
import sqlite3
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings, settings
from app.core.middleware import global_rate_limiter
from app.core.security import sanitize_text
from app.demo import initialize
from app.main import create_app
from app.services.search.sqlite import SqliteSearchService
from app.services.search.strategy import search_manager
from app.synthetic import COUNT, payload, records


@pytest.fixture
def store(monkeypatch, synthetic_file, tmp_path):
    db = SqliteSearchService(db_path=str(tmp_path / "demo.db"))
    monkeypatch.setattr(settings, "DEMO_MODE", True)
    monkeypatch.setattr(settings, "SEARCH_ENGINE", "database")
    monkeypatch.setattr(settings, "DEFAULT_DATASET_PATH", str(synthetic_file))
    monkeypatch.setattr(search_manager, "sqlite_service", db)
    monkeypatch.setattr(search_manager, "_elastic", Mock(spec_set=[]))
    global_rate_limiter.reset()
    yield db
    global_rate_limiter.reset()


@pytest.fixture
def demo(store):
    with TestClient(create_app()) as client:
        yield client


def test_reproducible_contacts_and_normalization():
    assert payload() == payload()
    raw = records()
    assert len(raw) == COUNT + 1 and raw[0] == raw[-1]
    assert len({r["id"] for r in raw}) == COUNT
    assert all(c["address"].endswith("@example.invalid") for r in raw for c in r["emails"])
    assert any(not r["skills"] for r in raw)
    assert sanitize_text("&lt;b&gt;Python&lt;/b&gt;\x00") == "Python"


def test_first_boot_restart_and_restore(store, synthetic_file, tmp_path, monkeypatch):
    initialize(store, synthetic_file)
    assert store.count_profiles() == COUNT
    with store.get_connection() as conn:
        with pytest.raises(sqlite3.OperationalError, match="readonly"):
            conn.execute("DELETE FROM profiles")
        assert conn.execute("SELECT COUNT(DISTINCT id) FROM profiles_fts").fetchone()[0] == COUNT
        assert conn.execute("SELECT count(*) FROM profiles WHERE profile_json LIKE '%@%'").fetchone()[0] == 0
    original = Path(store.db_path)
    stamp = original.stat().st_mtime_ns
    monkeypatch.setattr(SqliteSearchService, "index_profiles", Mock(side_effect=AssertionError))
    initialize(SqliteSearchService(db_path=str(original)), synthetic_file)
    assert original.stat().st_mtime_ns == stamp
    restored = tmp_path / "restored.db"
    restored.write_bytes(original.read_bytes())
    initialize(SqliteSearchService(db_path=str(restored)), synthetic_file)
    with sqlite3.connect(original) as writable:
        writable.execute("UPDATE profiles SET full_name='Unexpected' WHERE id='demo-001'")
    writable.close()
    with pytest.raises(RuntimeError, match="Unrecognized"):
        initialize(store, synthetic_file)


def test_wrong_seed_never_falls_back(store, synthetic_file, tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    Path("data").mkdir()
    Path("data/candidates_300.json").write_bytes(payload())
    for data in [b"[]", payload().replace(b"Valewisp", b"WrongRow")]:
        synthetic_file.write_bytes(data)
        with pytest.raises(RuntimeError, match="fixture"):
            initialize(store, synthetic_file)
    with pytest.raises(RuntimeError, match="fixture"):
        initialize(store, tmp_path / "missing")
    assert not Path(store.db_path).exists()
    synthetic_file.write_bytes(payload())
    Path(store.db_path + "-wal").touch()
    with pytest.raises(RuntimeError, match="volume"):
        initialize(store, synthetic_file)


@pytest.mark.parametrize(
    "env",
    [
        {"SEARCH_ENGINE": "auto"},
        {"DATABASE_URL": "sqlite:///:memory:"},
        {"DATABASE_URL": "postgres://db"},
        {"DEFAULT_DATASET_PATH": ""},
    ],
)
def test_config_refuses_unsafe_demo(env):
    with pytest.raises(ValidationError):
        Settings(
            **{
                "DEMO_MODE": True,
                "SEARCH_ENGINE": "database",
                "DATABASE_URL": "sqlite:///test.db",
                "DEFAULT_DATASET_PATH": "fixture",
                **env,
            }
        )


def test_database_only_and_privacy(demo, store):
    health = demo.get("/api/v1/health").json()
    assert health["services"]["elasticsearch"]["status"] == "disabled"
    assert health["services"]["ingest"] is False
    assert health["status"] == "healthy" and health["telemetry"] is None
    assert demo.get("/").json()["docsUrl"] is None
    for route in ["metrics", "ingest", "docs", "redoc", "openapi.json"]:
        assert demo.get("/api/v1/" + route).status_code == 404
    for path in ["ingest", "ingest/"]:
        assert demo.post(
            "/api/v1/" + path, files={"file": ("a.json", b"[{}]")}, follow_redirects=False
        ).status_code in (404, 405)
    assert demo.post("/api/v1/ingest", content=b"x" * 16000000).status_code == 404
    assert (
        demo.get("/api/v1/search", headers={"Origin": "https://example.invalid"}).headers.get(
            "access-control-allow-origin"
        )
        is None
    )
    headers = {"X-Search-Engine": "elasticsearch", "X-Request-ID": "do-not-reflect"}
    for suffix in [
        "search?engine=es",
        "facets?engine=auto",
        "profiles/demo-002",
        "search/autocomplete?prefix=Python",
    ]:
        response = demo.get("/api/v1/" + suffix, headers=headers)
        assert response.status_code == 200 and response.headers["x-request-id"] != "do-not-reflect"
        assert "@" not in response.text
    result = demo.get("/api/v1/search?engine=es").json()
    assert result["meta"]["engine"] == "database" and not result["meta"]["fallbackUsed"]
    assert result["meta"]["synthetic"] is True
    profile = demo.get("/api/v1/profiles/demo-002").json()
    assert not any(
        profile[key]
        for key in ["primaryEmail", "emails", "phoneNumbers", "linkedinUrl", "socialProfiles", "searchBlob"]
    )
    assert demo.get("/api/v1/profiles/missing").status_code == 404
    assert search_manager.is_healthy() and search_manager.count_profiles() == COUNT
    assert store.count_profiles() == COUNT


def test_degraded_storage_and_unexpected_errors(demo, store, monkeypatch):
    assert demo.get("/api/v1/ready").status_code == 200
    monkeypatch.setattr(store, "is_healthy", lambda: False)
    assert demo.get("/api/v1/ready").status_code == 503
    assert demo.get("/api/v1/live").status_code == 200
    monkeypatch.setattr(store, "search", Mock(side_effect=RuntimeError("private marker")))
    response = demo.get("/api/v1/search")
    assert response.status_code == 500 and "private marker" not in response.text


def test_budget_ignores_forwarding_headers(demo):
    for _ in range(600):
        assert global_rate_limiter.is_allowed("demo", 600)
    response = demo.get("/api/v1/search", headers={"X-Forwarded-For": "192.0.2.1"})
    assert response.status_code == 429 and int(response.headers["retry-after"]) > 0
    assert demo.get("/api/v1/ready").status_code == 200


def test_query_contract(demo):
    for path in ["search", "facets"]:
        for params in [
            {"minExperience": 7, "max_experience": 5},
            {"salaryMin": 20, "salary_max": 1},
            {"skills": "python,,sql"},
            {"skills": "p," * 21},
            {"lat": 10},
            {"radiusKm": 1},
            {"q": "!"},
            {"q": "ab " * 25},
            {"salaryMin": "inf"},
            {"minExperience": "NaN"},
        ]:
            assert demo.get("/api/v1/" + path, params=params).status_code == 422
    for suffix in ["?page=10001", "?limit=101", "?sortBy=unknown", "/autocomplete?prefix=" + "a" * 101]:
        assert demo.get("/api/v1/search" + suffix).status_code == 422
    assert demo.get("/api/v1/search/autocomplete", params={"prefix": "%"}).json() == []
    assert demo.get("/api/v1/search/autocomplete?prefix=py").json()[0]["text"] == "python"
    geo = demo.get("/api/v1/search?lat=0&lon=0&radiusKm=1").json()
    assert {r["id"] for r in geo["data"]} == {"demo-001", "demo-081", "demo-161", "demo-241"}
    params = {"skills": "Python,SQL", "sortBy": "experience", "sortOrder": "asc", "limit": 10}
    pages = [demo.get("/api/v1/search", params={**params, "page": page}).json() for page in [1, 2]]
    rows = pages[0]["data"] + pages[1]["data"]
    assert len({r["id"] for r in rows}) == 20
    assert all({"python", "sql"}.issubset(r["skills"]) for r in rows)
    years = [r["inferredYearsExperience"] for r in rows]
    assert years == sorted(years)
    assert pages[0]["facets"] == demo.get("/api/v1/facets?skills=Python,SQL").json()["facets"]


def test_development_import_bounds_and_duplicate_id(store, monkeypatch):
    monkeypatch.setattr(settings, "DEMO_MODE", False)
    monkeypatch.setattr(settings, "DEFAULT_DATASET_PATH", "")
    with TestClient(create_app()) as client:

        def upload(filename, content, mime="application/octet-stream"):
            return client.post("/api/v1/ingest", files={"file": (filename, content, mime)})

        assert upload("x.json", b"broken").status_code == 400
        assert upload("x.json", b'[{"id":"ok"},12]').status_code == 400
        assert upload("x.jsonl", b'{"id":"ok"}\n{bad}').status_code == 400
        assert upload("x.csv", bytes(10)).status_code == 400
        assert upload("x.json", b"[]", "image/jpeg").status_code == 415
        assert upload("x", b"[]").status_code == 415
        assert upload("x.json", json.dumps([{"id": "demo"}] * 1001).encode()).status_code == 413
        for _ in range(2):
            assert upload("demo.json", payload()).status_code == 201
            assert store.count_profiles() == COUNT
        assert upload("sample.jsonl", b'{"id":"one"}\n{"id":"two"}').status_code == 201
        assert store.count_profiles() == COUNT + 2


def test_export_requires_explicit_file(tmp_path):
    from app.etl.exporter import run_export

    with pytest.raises(FileNotFoundError):
        run_export(input_file=tmp_path / "absent.json", output_dir=tmp_path)


def test_failed_batch_cannot_publish_partial_rows(store):
    from app.etl.sanitizer import ProfileSanitizer

    assert store.create_index_if_not_exists()
    with store.get_connection() as conn:
        conn.execute("""CREATE TRIGGER reject_second BEFORE INSERT ON profiles
                        WHEN new.id='demo-002' BEGIN SELECT RAISE(FAIL,'fixture failure'); END""")
    batch = ProfileSanitizer.sanitize_profiles(records()[:2])
    assert store.index_profiles(batch) == (0, 2)
    assert store.count_profiles() == 0
    with store.get_connection() as conn:
        assert conn.execute("SELECT count(*) FROM profiles_fts").fetchone()[0] == 0


@pytest.mark.parametrize(
    "route", ["search?q=python&limit=3", "search/autocomplete?prefix=py", "facets", "profiles/demo-001"]
)
def test_demo_validators(demo, route):
    response = demo.get("/api/v1/" + route)
    assert response.status_code == 200
    assert response.headers["cache-control"] == "public, max-age=60, stale-while-revalidate=300"
    tag = response.headers["etag"]
    assert tag.startswith('W/"')
    for match in [tag, "*", '"older", ' + tag[2:]]:
        fresh = demo.get("/api/v1/" + route, headers={"If-None-Match": match})
        assert fresh.status_code == 304 and not fresh.content
        assert fresh.headers["etag"] == tag
        assert fresh.headers["cache-control"] == response.headers["cache-control"]
        assert fresh.headers["x-frame-options"] == "DENY"
        assert "content-encoding" not in fresh.headers


def test_gzip_and_cache_key(demo):
    url = "/api/v1/search?"
    response = demo.get(url + "q=python&limit=10", headers={"Accept-Encoding": "gzip"})
    assert response.headers["content-encoding"] == "gzip"
    assert "Accept-Encoding" in response.headers["vary"]
    headers = {"If-None-Match": response.headers["etag"]}
    assert demo.get(url + "limit=10&q=python", headers=headers).status_code == 304
    for args in ["q=python&limit=20", "limit=10&q=python&q=react", "q=sql&limit=10"]:
        assert demo.get(url + args, headers=headers).status_code == 200
    assert (
        demo.get(url + "q=python&q=react").headers["etag"]
        != demo.get(url + "q=react&q=python").headers["etag"]
    )


def test_no_store_and_error_envelope(demo):
    for path in ["health", "live", "ready"]:
        assert demo.get("/api/v1/" + path).headers["cache-control"] == "no-store"
    for method, route, status in [
        ("GET", "unknown-hidden-marker", 404),
        ("POST", "search", 405),
        ("GET", "search?limit=invalid-marker", 422),
        ("GET", "profiles/missing", 404),
    ]:
        response = demo.request(method, "/api/v1/" + route, headers={"If-None-Match": "*"})
        assert response.status_code == status
        assert set(response.json()["error"]) == {"code", "message", "details"}
        assert "marker" not in response.text and "Traceback" not in response.text
        assert response.headers["cache-control"] == "no-store"
        assert "etag" not in response.headers


def test_dev_never_uses_shared_cache(store, monkeypatch):
    monkeypatch.setattr(settings, "DEMO_MODE", False)
    monkeypatch.setattr(settings, "DEFAULT_DATASET_PATH", "")
    with TestClient(create_app()) as client:
        for route in [
            "health",
            "metrics",
            "search",
            "profiles/missing",
            "search/autocomplete?prefix=py",
            "facets",
            "openapi.json",
        ]:
            response = client.get("/api/v1/" + route, headers={"If-None-Match": "*"})
            assert response.headers["cache-control"] == "no-store"
            assert "etag" not in response.headers and response.status_code != 304
