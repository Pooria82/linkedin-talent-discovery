"""
Integration test suite for API v1 controllers and security mechanisms.

Validates:
- GET /api/v1/search (querying, filtering, sorting, pagination, engine switching)
- GET /api/v1/facets (aggregations distribution)
- GET /api/v1/profiles/{id} (single profile retrieval and 404 problem details)
- POST /api/v1/ingest (multipart file uploads: CSV/JSON/TXT, limits, error responses)
- GET /api/v1/health (readiness and service statuses)
- Observability (X-Request-ID propagation, X-Response-Time, structured logs)
- Security (Security headers, 413 payload limit, 415 media type, 422 validation details)
"""

import io
import json
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.models.profile import (
    CanonicalProfile,
    EducationItem,
    ExperienceItem,
    LocationInfo,
)
from app.services.search.strategy import search_manager

client = TestClient(app)


@pytest.fixture(autouse=True)
def seed_test_profile():
    """Seed test profile into SQLite and verify index presence."""
    profile = CanonicalProfile(
        id="test-profile-api-1",
        full_name="Sarah Connor",
        first_name="Sarah",
        last_name="Connor",
        gender="female",
        primary_job_title="Lead Security Architect",
        primary_company_name="Cyberdyne Systems",
        primary_company_industry="Defense & Space",
        location=LocationInfo(
            formatted="Los Angeles, California, United States",
            locality="Los Angeles",
            region="California",
            country="United States",
        ),
        inferred_years_experience=12.0,
        inferred_salary_range="$140k-$180k",
        salary_min=140000.0,
        salary_max=180000.0,
        skills=["Python", "FastAPI", "Kubernetes", "Cryptography"],
        experiences=[
            ExperienceItem(
                company_name="Cyberdyne Systems",
                title="Lead Security Architect",
                is_primary=True,
                summary="Hardening enterprise systems against rogue AI.",
            )
        ],
        education=[
            EducationItem(
                school_name="MIT",
                degrees=["Bachelor of Science"],
                majors=["Computer Science"],
            )
        ],
    )
    search_manager.index_profiles([profile], sync_both=True)
    return profile


def test_health_endpoint_comprehensive():
    """Verify /health reports active engine, services status, and database metrics."""
    response = client.get("/api/v1/health")
    assert response.status_code == 200

    data = response.json()
    assert data["status"] in ("healthy", "degraded")
    assert "timestamp" in data
    assert "activeEngine" in data
    assert "version" in data
    assert data["services"]["api"] == "online"
    assert data["services"]["database"]["status"] == "healthy"
    assert data["services"]["database"]["profilesCount"] >= 1
    assert "elasticsearch" in data["services"]


def test_search_basic():
    """Verify search endpoint returns matches with metadata, pagination, and highlights."""
    response = client.get("/api/v1/search?q=Sarah")
    assert response.status_code == 200

    data = response.json()
    assert "data" in data
    assert "pagination" in data
    assert "meta" in data
    assert len(data["data"]) >= 1

    first_item = data["data"][0]
    assert first_item["fullName"] == "Sarah Connor"
    assert first_item["primaryJobTitle"] == "Lead Security Architect"
    assert first_item["primaryCompanyName"] == "Cyberdyne Systems"
    assert "Python" in first_item["skills"]


def test_search_filtering_and_sorting():
    """Verify search filtering by skills, industry, country, and experience."""
    params = {
        "skills": "Python,Kubernetes",
        "industry": "Defense & Space",
        "country": "United States",
        "minExperience": 5.0,
        "maxExperience": 20.0,
        "salaryMin": 100000.0,
        "sortBy": "experience",
        "sortOrder": "desc",
        "page": 1,
        "limit": 10,
    }
    response = client.get("/api/v1/search", params=params)
    assert response.status_code == 200

    data = response.json()
    assert len(data["data"]) >= 1
    assert data["pagination"]["page"] == 1
    assert data["pagination"]["limit"] == 10
    assert data["pagination"]["totalItems"] >= 1


def test_search_engine_header_switching():
    """Verify transparent switching via X-Search-Engine header and query param."""
    # Force database engine via header
    headers = {"X-Search-Engine": "database"}
    resp_db = client.get("/api/v1/search?q=Connor", headers=headers)
    assert resp_db.status_code == 200
    assert resp_db.json()["meta"]["engine"] == "database"

    # Query param engine override
    resp_query = client.get("/api/v1/search?q=Connor&engine=db")
    assert resp_query.status_code == 200
    assert resp_query.json()["meta"]["engine"] == "database"


def test_facets_endpoint():
    """Verify /facets returns aggregated distributions for UI sidebar."""
    response = client.get("/api/v1/facets")
    assert response.status_code == 200

    data = response.json()
    assert "facets" in data
    facets = data["facets"]
    assert "industries" in facets
    assert "skills" in facets
    assert "countries" in facets
    assert "jobLevels" in facets
    assert "experienceTiers" in facets
    assert len(facets["skills"]) >= 1

    # Verify contextual facets with query filter matching seeded profile
    resp_filtered = client.get("/api/v1/facets?q=Sarah")
    assert resp_filtered.status_code == 200
    filtered_skills = [b["key"] for b in resp_filtered.json()["facets"]["skills"]]
    assert any("python" in k.lower() for k in filtered_skills)


def test_get_profile_by_id_success():
    """Verify /profiles/{id} retrieves complete canonical profile."""
    response = client.get("/api/v1/profiles/test-profile-api-1")
    assert response.status_code == 200

    data = response.json()
    assert data["id"] == "test-profile-api-1"
    assert data["fullName"] == "Sarah Connor"
    assert data["primaryCompanyName"] == "Cyberdyne Systems"
    assert len(data["experiences"]) >= 1
    assert data["experiences"][0]["title"] == "Lead Security Architect"
    assert len(data["education"]) >= 1
    assert data["education"][0]["schoolName"] == "MIT"


def test_get_profile_by_id_not_found():
    """Verify 404 response for non-existent profile adheres to RFC 7807 problem details."""
    response = client.get("/api/v1/profiles/non-existent-user-999")
    assert response.status_code == 404

    data = response.json()
    assert "error" in data
    assert data["error"]["code"] == "NOT_FOUND"
    assert "non-existent-user-999" in data["error"]["message"]


def test_ingest_json_file():
    """Verify POST /ingest with a valid JSON file upload."""
    sample_profiles = [
        {
            "id": "ingest-user-1",
            "full_name": "Alan Turing",
            "first_name": "Alan",
            "last_name": "Turing",
            "primary_job_title": "Cryptanalyst",
            "primary_company_name": "Bletchley Park",
            "primary_company_industry": "Government Administration",
            "country": "United Kingdom",
            "locality": "Milton Keynes",
            "skills": "['Cryptography', 'Mathematics', 'Logic']",
            "inferred_years_experience": "10",
        }
    ]
    file_bytes = json.dumps(sample_profiles).encode("utf-8")
    files = {"file": ("test_profiles.json", io.BytesIO(file_bytes), "application/json")}

    response = client.post("/api/v1/ingest", files=files)
    assert response.status_code == 201

    data = response.json()
    assert data["status"] == "success"
    assert data["filename"] == "test_profiles.json"
    assert data["detectedFormat"] == "json"
    assert data["recordsParsed"] == 1
    assert data["recordsSanitized"] == 1
    assert data["indexed"]["sqlite"]["success"] == 1

    # Verify newly ingested profile is searchable
    search_resp = client.get("/api/v1/search?q=Turing")
    assert search_resp.status_code == 200
    assert any(p["fullName"] == "Alan Turing" for p in search_resp.json()["data"])


def test_ingest_csv_file():
    """Verify POST /ingest with a CSV file upload."""
    csv_content = (
        "id,full_name,primary_job_title,primary_company_name,primary_company_industry,country,locality,skills\n"
        "ingest-user-2,Grace Hopper,Systems Architect,US Navy,Defense,United States,Arlington,\"['COBOL','Compilers','Architecture']\"\n"
    )
    files = {"file": ("hopper.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}

    response = client.post("/api/v1/ingest", files=files)
    assert response.status_code == 201

    data = response.json()
    assert data["status"] == "success"
    assert data["filename"] == "hopper.csv"
    assert data["detectedFormat"] == "csv"
    assert data["recordsParsed"] == 1
    assert data["recordsSanitized"] == 1


def test_ingest_empty_file_fails():
    """Verify POST /ingest with empty file returns 400 Bad Request."""
    files = {"file": ("empty.csv", io.BytesIO(b""), "text/csv")}
    response = client.post("/api/v1/ingest", files=files)
    assert response.status_code == 400
    data = response.json()
    assert data["error"]["code"] == "BAD_REQUEST"


def test_ingest_unsupported_extension():
    """Verify POST /ingest with prohibited file type returns 415 Unsupported Media Type."""
    files = {"file": ("malicious.exe", io.BytesIO(b"binary payload"), "application/octet-stream")}
    response = client.post("/api/v1/ingest", files=files)
    assert response.status_code == 415
    data = response.json()
    assert data["error"]["code"] == "UNSUPPORTED_MEDIA_TYPE"


def test_ingest_payload_too_large():
    """Verify POST /ingest rejects payloads exceeding 15MB with 413."""
    from app.api.v1.endpoints import ingest as ingest_module

    original_limit = ingest_module.MAX_FILE_SIZE_BYTES
    try:
        # Lower limit temporarily to test streaming boundary without generating 15MB in memory
        ingest_module.MAX_FILE_SIZE_BYTES = 500  # 500 bytes limit
        oversized = b"A" * 1000
        files = {"file": ("oversized.csv", io.BytesIO(oversized), "text/csv")}
        response = client.post("/api/v1/ingest", files=files)
        assert response.status_code == 413
        data = response.json()
        assert data["error"]["code"] == "PAYLOAD_TOO_LARGE"
    finally:
        ingest_module.MAX_FILE_SIZE_BYTES = original_limit


def test_observability_headers():
    """Verify X-Request-ID and X-Response-Time are included in HTTP responses."""
    # 1. Server generates X-Request-ID when not provided
    resp1 = client.get("/api/v1/health")
    assert "X-Request-ID" in resp1.headers
    assert len(resp1.headers["X-Request-ID"]) > 10
    assert "X-Response-Time" in resp1.headers
    assert resp1.headers["X-Response-Time"].endswith("ms")

    # 2. Server preserves client-provided X-Request-ID
    custom_id = "trace-custom-uuid-12345"
    resp2 = client.get("/api/v1/health", headers={"X-Request-ID": custom_id})
    assert resp2.headers.get("X-Request-ID") == custom_id


def test_security_response_headers():
    """Verify defensive security headers are applied to all API responses."""
    response = client.get("/")
    assert response.headers.get("X-Content-Type-Options") == "nosniff"
    assert response.headers.get("X-Frame-Options") == "DENY"
    assert response.headers.get("X-XSS-Protection") == "1; mode=block"
    assert response.headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"


def test_validation_error_format():
    """Verify Pydantic input validation failures conform to RFC 7807 structure."""
    # Pass invalid limit (exceeding max 100)
    response = client.get("/api/v1/search?limit=999")
    assert response.status_code == 422

    data = response.json()
    assert "error" in data
    assert data["error"]["code"] == "VALIDATION_ERROR"
    assert isinstance(data["error"]["details"], list)
    assert len(data["error"]["details"]) >= 1
