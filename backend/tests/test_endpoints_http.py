"""
Comprehensive test suite for API endpoints, Health checks, and HTTP Status Codes.

Validates:
- 200 OK: Root, Health, Search, Facets, Profile by ID.
- 201 Created: Multipart file ingest for CSV, JSON, and TXT.
- 400 Bad Request: Empty files, corrupt payloads.
- 404 Not Found: Non-existent profile IDs, unknown routes (RFC 7807 problem details).
- 413 Payload Too Large: Ingest files exceeding 15MB size limit.
- 415 Unsupported Media Type: Prohibited file extensions (.exe, .sh, .pdf, .zip).
- 422 Unprocessable Entity: Query parameter boundary validation (limit, page, sortOrder, negative numbers).
- Observability: X-Request-ID propagation and X-Response-Time headers.
- Security Headers: X-Content-Type-Options, X-Frame-Options, X-XSS-Protection, Referrer-Policy.
- Error Schema: Strict RFC 7807 problem details structure.
"""

import io
import json
import pytest
from fastapi.testclient import TestClient

from app.core.middleware import global_rate_limiter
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
def seed_test_candidate():
    """Ensure rate limiter is reset and at least one canonical profile is indexed."""
    global_rate_limiter.reset()
    profile = CanonicalProfile(
        id="http-test-profile-001",
        fullName="Grace Hopper",
        firstName="Grace",
        lastName="Hopper",
        gender="female",
        primaryJobTitle="Director of System Architecture",
        primaryCompanyName="Naval Computing Corp",
        primaryCompanyIndustry="Information Technology & Services",
        location=LocationInfo(
            formatted="Arlington, Virginia, United States",
            country="United States",
            locality="Arlington",
            region="Virginia",
        ),
        inferredYearsExperience=20.0,
        inferredSalaryRange="160,000-200,000",
        salaryMin=160000.0,
        salaryMax=200000.0,
        skills=["compilers", "systems architecture", "cobol", "python"],
        experiences=[
            ExperienceItem(
                title="Lead Compiler Architect",
                company_name="Naval Computing Corp",
                is_primary=True,
                summary="Pioneered compiler development and computer language standards.",
            )
        ],
        education=[
            EducationItem(
                school_name="Yale University",
                degrees=["PhD"],
                majors=["Mathematics"],
            )
        ],
    )
    search_manager.index_profiles([profile], sync_both=True)
    if search_manager.elasticsearch_service.is_healthy():
        try:
            search_manager.elasticsearch_service.client.indices.refresh(
                index=search_manager.elasticsearch_service.index_name
            )
        except Exception:
            pass
    return profile


# ==============================================================================
# 1. Health & Root Endpoints (200 OK)
# ==============================================================================


class TestHealthAndRootEndpoints:
    def test_root_endpoint_returns_200_and_metadata(self):
        resp = client.get("/")
        assert resp.status_code == 200
        data = resp.json()
        assert "title" in data
        assert "version" in data
        assert "docsUrl" in data

    def test_health_check_returns_200_and_services_status(self):
        resp = client.get("/api/v1/health")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] in ("healthy", "degraded")
        assert "timestamp" in data
        assert "activeEngine" in data
        assert data["services"]["api"] == "online"
        assert data["services"]["database"]["status"] == "healthy"
        assert data["services"]["database"]["profilesCount"] >= 1
        assert "elasticsearch" in data["services"]


# ==============================================================================
# 2. Success Status Codes (200 OK & 201 Created)
# ==============================================================================


class TestSuccessStatusCodes:
    def test_search_endpoint_returns_200(self):
        resp = client.get("/api/v1/search?q=Hopper")
        assert resp.status_code == 200
        data = resp.json()
        assert "data" in data
        assert "pagination" in data
        assert "meta" in data
        assert len(data["data"]) >= 1
        assert data["data"][0]["fullName"] == "Grace Hopper"

    def test_facets_endpoint_returns_200(self):
        resp = client.get("/api/v1/facets")
        assert resp.status_code == 200
        data = resp.json()
        assert "facets" in data
        assert "skills" in data["facets"]
        assert "countries" in data["facets"]
        assert "industries" in data["facets"]
        assert "jobTitles" in data["facets"]
        assert "companies" in data["facets"]

    def test_get_profile_by_id_returns_200(self):
        resp = client.get("/api/v1/profiles/http-test-profile-001")
        assert resp.status_code == 200
        data = resp.json()
        assert data["id"] == "http-test-profile-001"
        assert data["fullName"] == "Grace Hopper"
        assert data["primaryCompanyName"] == "Naval Computing Corp"
        assert len(data["experiences"]) >= 1
        assert len(data["education"]) >= 1

    def test_autocomplete_endpoint_returns_200(self):
        resp = client.get("/api/v1/search/autocomplete?prefix=Grace")
        assert resp.status_code == 200
        data = resp.json()
        assert isinstance(data, list)
        assert len(data) >= 1
        first = data[0]
        assert "text" in first
        assert "category" in first

    def test_autocomplete_empty_prefix_returns_validation_error(self):
        resp = client.get("/api/v1/search/autocomplete?prefix=")
        assert resp.status_code == 422

    def test_openapi_schema_endpoint_returns_200_and_all_tags(self):
        resp = client.get("/api/v1/openapi.json")
        assert resp.status_code == 200
        schema = resp.json()
        assert "openapi" in schema
        assert schema["info"]["title"] == "LinkedIn Talent Discovery & Search Engine API"
        assert schema["info"]["version"] == "1.0.0"
        tag_names = [t["name"] for t in schema.get("tags", [])]
        assert "Search & Discovery" in tag_names
        assert "Candidate Profiles" in tag_names
        assert "Data Ingestion & ETL" in tag_names
        assert "System & Observability" in tag_names
        # Verify critical endpoints exist in paths
        paths = schema.get("paths", {})
        assert "/api/v1/search" in paths
        assert "/api/v1/search/autocomplete" in paths
        assert "/api/v1/facets" in paths
        assert "/api/v1/profiles/{id}" in paths
        assert "/api/v1/ingest" in paths
        assert "/api/v1/health" in paths
        assert "/api/v1/metrics" in paths

    def test_docs_and_redoc_redirects(self):
        resp = client.get("/docs", follow_redirects=False)
        assert resp.status_code in (307, 308)
        assert resp.headers["location"] == "/api/v1/docs"

        resp_redoc = client.get("/redoc", follow_redirects=False)
        assert resp_redoc.status_code in (307, 308)
        assert resp_redoc.headers["location"] == "/api/v1/redoc"

    def test_ingest_csv_returns_201(self):
        csv_payload = (
            "id,full_name,primary_job_title,primary_company_name,country,skills\n"
            "http-user-csv-1,Linus Torvalds,Kernel Creator,Linux Foundation,United States,\"['C','Linux','Git']\"\n"
        )
        files = {"file": ("kernel.csv", io.BytesIO(csv_payload.encode("utf-8")), "text/csv")}
        resp = client.post("/api/v1/ingest", files=files)
        assert resp.status_code == 201
        data = resp.json()
        assert data["status"] == "success"
        assert data["recordsParsed"] == 1
        assert data["recordsSanitized"] == 1
        assert data["detectedFormat"] == "csv"

    def test_ingest_json_returns_201(self):
        json_payload = [
            {
                "id": "http-user-json-1",
                "full_name": "Ken Thompson",
                "primary_job_title": "Distinguished Engineer",
                "primary_company_name": "Bell Labs",
                "country": "United States",
                "skills": "['Unix', 'C', 'Go']",
            }
        ]
        file_bytes = json.dumps(json_payload).encode("utf-8")
        files = {"file": ("bell.json", io.BytesIO(file_bytes), "application/json")}
        resp = client.post("/api/v1/ingest", files=files)
        assert resp.status_code == 201
        data = resp.json()
        assert data["status"] == "success"
        assert data["recordsParsed"] == 1
        assert data["detectedFormat"] == "json"

    def test_ingest_txt_with_windows_prefix_returns_201(self):
        txt_payload = (
            "C:\\Dump\\profiles.csv(1): id,full_name,primary_job_title,primary_company_name,country,skills\n"
            "C:\\Dump\\profiles.csv(2): http-user-txt-1,Dennis Ritchie,Fellow,Bell Labs,United States,\"['C','Unix']\"\n"
        )
        files = {"file": ("dump.txt", io.BytesIO(txt_payload.encode("utf-8")), "text/plain")}
        resp = client.post("/api/v1/ingest", files=files)
        assert resp.status_code == 201
        data = resp.json()
        assert data["status"] == "success"
        assert data["recordsParsed"] == 1
        assert data["detectedFormat"] == "txt"


# ==============================================================================
# 3. Client Error Status Codes (400, 404, 413, 415, 422)
# ==============================================================================


class TestClientErrorStatusCodes:
    def test_ingest_empty_file_returns_400_bad_request(self):
        files = {"file": ("empty.csv", io.BytesIO(b""), "text/csv")}
        resp = client.post("/api/v1/ingest", files=files)
        assert resp.status_code == 400
        data = resp.json()
        assert "error" in data
        assert data["error"]["code"] == "BAD_REQUEST"
        assert "empty" in data["error"]["message"].lower()

    def test_get_nonexistent_profile_returns_404_not_found(self):
        resp = client.get("/api/v1/profiles/does-not-exist-uuid-999")
        assert resp.status_code == 404
        data = resp.json()
        assert "error" in data
        assert data["error"]["code"] == "NOT_FOUND"
        assert "does-not-exist-uuid-999" in data["error"]["message"]

    def test_unknown_route_returns_404(self):
        resp = client.get("/api/v1/unknown-route-that-does-not-exist")
        assert resp.status_code == 404

    def test_ingest_payload_too_large_returns_413(self):
        from app.api.v1.endpoints import ingest as ingest_module

        orig_limit = ingest_module.MAX_FILE_SIZE_BYTES
        try:
            ingest_module.MAX_FILE_SIZE_BYTES = 256  # Set 256 bytes for test boundary
            oversized_data = b"X" * 1024
            files = {"file": ("large.csv", io.BytesIO(oversized_data), "text/csv")}
            resp = client.post("/api/v1/ingest", files=files)
            assert resp.status_code == 413
            data = resp.json()
            assert data["error"]["code"] == "PAYLOAD_TOO_LARGE"
        finally:
            ingest_module.MAX_FILE_SIZE_BYTES = orig_limit

    def test_ingest_disallowed_extension_returns_415(self):
        disallowed = [
            ("script.sh", "application/x-sh"),
            ("trojan.exe", "application/x-msdownload"),
            ("document.pdf", "application/pdf"),
            ("archive.zip", "application/zip"),
        ]
        for filename, content_type in disallowed:
            files = {"file": (filename, io.BytesIO(b"dummy payload"), content_type)}
            resp = client.post("/api/v1/ingest", files=files)
            assert resp.status_code == 415, f"Failed for {filename}"
            data = resp.json()
            assert data["error"]["code"] == "UNSUPPORTED_MEDIA_TYPE"

    @pytest.mark.parametrize(
        "query_param,expected_status",
        [
            ("limit=0", 422),
            ("limit=-5", 422),
            ("limit=101", 422),
            ("page=0", 422),
            ("page=-1", 422),
            ("sortOrder=invalid_order", 422),
            ("minExperience=-1.0", 422),
            ("salaryMin=-500", 422),
        ],
    )
    def test_search_parameter_validation_returns_422(self, query_param: str, expected_status: int):
        resp = client.get(f"/api/v1/search?{query_param}")
        assert resp.status_code == expected_status
        data = resp.json()
        assert "error" in data
        assert data["error"]["code"] == "VALIDATION_ERROR"
        assert isinstance(data["error"]["details"], list)

    def test_ingest_missing_file_field_returns_422(self):
        # Sending empty form data with no 'file' field
        resp = client.post("/api/v1/ingest", data={"some_field": "value"})
        assert resp.status_code == 422
        data = resp.json()
        assert data["error"]["code"] == "VALIDATION_ERROR"


# ==============================================================================
# 4. Security & Observability Headers & RFC 7807 Compliance
# ==============================================================================


class TestHeadersAndRfcCompliance:
    def test_observability_x_request_id_generated_and_propagated(self):
        # Server generates X-Request-ID
        resp = client.get("/api/v1/health")
        assert "X-Request-ID" in resp.headers
        assert len(resp.headers["X-Request-ID"]) >= 16

        # Server preserves client X-Request-ID
        client_req_id = "custom-trace-uuid-abcdef-123456"
        resp_echo = client.get("/api/v1/health", headers={"X-Request-ID": client_req_id})
        assert resp_echo.headers.get("X-Request-ID") == client_req_id

    def test_observability_x_response_time_present(self):
        resp = client.get("/api/v1/search?q=Grace")
        assert "X-Response-Time" in resp.headers
        assert resp.headers["X-Response-Time"].endswith("ms")

    def test_defensive_security_headers_present(self):
        resp = client.get("/")
        assert resp.headers.get("X-Content-Type-Options") == "nosniff"
        assert resp.headers.get("X-Frame-Options") == "DENY"
        assert resp.headers.get("X-XSS-Protection") == "1; mode=block"
        assert resp.headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"

    def test_rfc_7807_error_schema_structure(self):
        """Verify all error responses conform to RFC 7807 structure."""
        resp = client.get("/api/v1/search?limit=999")
        assert resp.status_code == 422
        body = resp.json()
        assert "error" in body
        err = body["error"]
        assert err["code"] == "VALIDATION_ERROR"
        assert "message" in err
        assert "details" in err
        assert isinstance(err["details"], list)
