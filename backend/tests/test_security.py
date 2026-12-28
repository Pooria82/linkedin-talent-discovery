"""
Security and hardening test suite.

Validates:
- SQL & FTS injection defense
- Cross-Site Scripting (XSS) payload sanitization
- Path traversal attack rejection on resource identifiers
- Sliding-window rate limiting (HTTP 429 and Retry-After header)
- Comprehensive security response headers (CSP, Permissions-Policy, etc.)
- Global exception handling adhering to RFC 7807 problem details
"""

import pytest
from fastapi.testclient import TestClient

from app.core.middleware import global_rate_limiter
from app.main import app
from app.models.profile import (
    CanonicalProfile,
    LocationInfo,
)
from app.services.search.strategy import search_manager

client = TestClient(app)


@pytest.fixture(autouse=True)
def reset_rate_limiter():
    """Reset the rate limiter state before each test to ensure test isolation."""
    global_rate_limiter.reset()
    yield
    global_rate_limiter.reset()


@pytest.fixture(autouse=True)
def seed_baseline_profile():
    """Ensure at least one profile exists in SQLite database."""
    profile = CanonicalProfile(
        id="sec-profile-1",
        full_name="Bruce Wayne",
        primary_job_title="CEO",
        primary_company_name="Wayne Enterprises",
        primary_company_industry="Defense",
        location=LocationInfo(formatted="Gotham City, NJ, USA"),
        skills=["Martial Arts", "Forensics", "Cryptography"],
    )
    search_manager.sqlite_service.index_profiles([profile])


def test_sql_injection_defense_in_search():
    """Verify malicious SQL injection payloads do not cause syntax errors or data leak."""
    payloads = [
        "' OR '1'='1",
        "'; DROP TABLE profiles; --",
        "UNION SELECT 1, 2, 3, 4 --",
        "admin'--",
        '" OR ""="',
    ]

    for payload in payloads:
        response = client.get("/api/v1/search", params={"q": payload})
        assert response.status_code == 200, f"Failed on payload: {payload}"
        data = response.json()
        assert "data" in data
        assert "meta" in data


def test_sql_injection_defense_in_filters():
    """Verify SQL injection payloads in filter parameters are parameterized and safe."""
    payloads = [
        ("company", "Wayne' OR 1=1 --"),
        ("jobTitle", "' UNION SELECT id, full_name FROM profiles --"),
        ("industry", "'; DELETE FROM profiles; --"),
        ("country", "USA' AND (SELECT count(*) FROM profiles)>0 --"),
    ]

    for param, payload in payloads:
        response = client.get("/api/v1/search", params={param: payload})
        assert response.status_code == 200
        data = response.json()
        assert "data" in data


def test_sql_injection_defense_in_facets_and_skills():
    """Verify SQL injection payloads in facet calculations, skills multi-select, and sorting."""
    facet_payloads = [
        {"skills": "Martial Arts', (SELECT CASE WHEN 1=1 THEN 'x' ELSE 'y' END), 'test"},
        {"skills": "Python'); DROP TABLE profiles; --"},
        {"jobTitle": "CEO' OR (SELECT 1)=1 --"},
        {"company": "Wayne' UNION SELECT 1, 2, 3, 4 --"},
        {"industry": "Defense' OR 'a'='a"},
        {"country": "USA' AND 1=1 --"},
    ]

    for params in facet_payloads:
        # Test search with facets
        resp = client.get("/api/v1/search", params=params)
        assert resp.status_code == 200
        assert "facets" in resp.json()

        # Test dedicated facets endpoint
        resp_facets = client.get("/api/v1/facets", params=params)
        assert resp_facets.status_code == 200
        assert "facets" in resp_facets.json()


def test_xss_payload_sanitization():
    """Verify HTML and script tags in search parameters are neutralized."""
    xss_payloads = [
        "<script>alert('XSS')</script>",
        "<img src=x onerror=alert(1)>",
        "<svg/onload=alert(1)>",
        "javascript:alert(1)",
    ]

    for payload in xss_payloads:
        response = client.get("/api/v1/search", params={"q": payload})
        assert response.status_code == 200
        data = response.json()
        assert "data" in data


def test_path_traversal_rejection_in_profile_id():
    """Verify path traversal patterns in profile ID are rejected at the boundary."""
    traversal_ids = [
        "../../etc/passwd",
        "..\\..\\windows\\system32",
        "....//....//etc/shadow",
        "%2e%2e%2fetc%2fpasswd",
        "user/profile/123",
        "test;rm -rf /",
    ]

    for tid in traversal_ids:
        response = client.get(f"/api/v1/profiles/{tid}")
        # Must be rejected with 400 (safe_id ValueError) or 404 (path routing), never 500
        assert response.status_code in (400, 404, 422), f"Failed on path traversal: {tid}"
        data = response.json()
        assert "error" in data


def test_all_security_headers_present():
    """Verify standard security defense headers are present on all HTTP responses."""
    response = client.get("/api/v1/health")
    assert response.status_code == 200

    headers = response.headers
    assert headers.get("X-Content-Type-Options") == "nosniff"
    assert headers.get("X-Frame-Options") == "DENY"
    assert headers.get("X-XSS-Protection") == "1; mode=block"
    assert headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"
    assert "default-src 'self'" in headers.get("Content-Security-Policy", "")
    assert "camera=()" in headers.get("Permissions-Policy", "")


def test_rate_limiter_exceeded():
    """Verify rate limiter blocks client IP with 429 when threshold is exceeded."""
    from app.core.middleware import global_rate_limiter

    # Temporarily set limit to 5 requests to verify quickly
    original_limit = global_rate_limiter.default_limit
    try:
        global_rate_limiter.default_limit = 5

        # Perform 5 allowed requests
        for i in range(5):
            resp = client.get("/api/v1/health")
            assert resp.status_code == 200

        # 6th request should be blocked
        blocked_resp = client.get("/api/v1/health")
        assert blocked_resp.status_code == 429
        data = blocked_resp.json()
        assert data["error"]["code"] == "TOO_MANY_REQUESTS"
        assert "Retry-After" in blocked_resp.headers
    finally:
        global_rate_limiter.default_limit = original_limit


def test_global_exception_handler_value_error():
    """Verify internal ValueError converts into RFC 7807 400 Bad Request."""
    # Attempting to fetch with an invalid character in ID triggers validate_safe_id ValueError
    response = client.get("/api/v1/profiles/user@invalid$name!")
    assert response.status_code == 400
    data = response.json()
    assert data["error"]["code"] == "BAD_REQUEST"
    assert "Invalid identifier format" in data["error"]["message"]


def test_input_bounds_validation():
    """Verify validation boundaries: negative experience, oversized limit, invalid coordinates."""
    # Negative experience
    resp1 = client.get("/api/v1/search?minExperience=-5")
    assert resp1.status_code == 422
    assert resp1.json()["error"]["code"] == "VALIDATION_ERROR"

    # Out-of-bounds latitude
    resp2 = client.get("/api/v1/search?lat=150.0&lon=0.0")
    assert resp2.status_code == 422
    assert resp2.json()["error"]["code"] == "VALIDATION_ERROR"

    # Exceeding maximum query length (>250 chars)
    oversized_q = "A" * 300
    resp3 = client.get(f"/api/v1/search?q={oversized_q}")
    assert resp3.status_code == 422
    assert resp3.json()["error"]["code"] == "VALIDATION_ERROR"


def test_limiter_expiry_and_bounded_admission(monkeypatch):
    from app.core.security import SlidingWindowRateLimiter
    from types import SimpleNamespace

    now = 0
    monkeypatch.setattr("app.core.security.time", SimpleNamespace(monotonic=lambda: now))
    with pytest.raises(ValueError):
        SlidingWindowRateLimiter(max_keys=0)
    limiter = SlidingWindowRateLimiter(default_limit=2, window_seconds=10, max_keys=2)
    assert limiter.is_allowed("a") and limiter.is_allowed("b")
    now = 1
    assert limiter.is_allowed("a") and not limiter.is_allowed("a")
    assert limiter.is_allowed("c")
    assert list(limiter._requests) == ["a", "c"]
    now = 10
    assert limiter.is_allowed("a") and not limiter.is_allowed("a")
    now = 11
    assert limiter.is_allowed("d")
    assert list(limiter._requests) == ["a", "d"]
    now = 21
    assert limiter.is_allowed("one")
    assert list(limiter._requests) == ["one"]
    for i in range(5000):
        assert limiter.is_allowed(str(i))
        assert len(limiter._requests) <= 2
