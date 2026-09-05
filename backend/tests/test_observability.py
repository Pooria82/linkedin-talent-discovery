"""
Unit and integration tests for Observability & Monitoring:
- Structured JSON Logging (JSONLogFormatter).
- Asynchronous correlation ID propagation via ContextVar.
- RED Metrics Telemetry (Rate, Errors, Duration).
- Endpoint performance tracking and metrics exposition.
"""

import asyncio
import json
import logging
import pytest
from fastapi.testclient import TestClient

from app.core.telemetry import (
    JSONLogFormatter,
    TelemetryCollector,
    configure_logging,
    request_id_ctx,
    telemetry,
)
from app.main import app

client = TestClient(app)


@pytest.fixture(autouse=True)
def reset_telemetry_state():
    """Ensure clean telemetry collector state between tests."""
    telemetry.reset()
    yield
    telemetry.reset()


def test_json_log_formatter_standard_fields():
    """Verify JSONLogFormatter outputs valid single-line JSON with essential fields."""
    formatter = JSONLogFormatter()
    record = logging.LogRecord(
        name="test.logger",
        level=logging.INFO,
        pathname=__file__,
        lineno=42,
        msg="Database query executed",
        args=(),
        exc_info=None,
    )
    formatted = formatter.format(record)
    parsed = json.loads(formatted)

    assert parsed["level"] == "INFO"
    assert parsed["logger"] == "test.logger"
    assert parsed["message"] == "Database query executed"
    assert "timestamp" in parsed
    assert parsed["requestId"] == "system"
    assert parsed["event"] == "log"


def test_json_log_formatter_extra_metadata():
    """Verify custom attributes passed in extra dict are preserved in JSON payload."""
    formatter = JSONLogFormatter()
    record = logging.LogRecord(
        name="app.access",
        level=logging.INFO,
        pathname=__file__,
        lineno=50,
        msg="Request completed",
        args=(),
        exc_info=None,
    )
    record.event = "http_request"
    record.method = "GET"
    record.path = "/api/v1/search"
    record.statusCode = 200
    record.durationMs = 12.34

    formatted = formatter.format(record)
    parsed = json.loads(formatted)

    assert parsed["event"] == "http_request"
    assert parsed["method"] == "GET"
    assert parsed["path"] == "/api/v1/search"
    assert parsed["statusCode"] == 200
    assert parsed["durationMs"] == 12.34


def test_json_log_formatter_exception_trace():
    """Verify exceptions are formatted and included under 'exception' attribute."""
    formatter = JSONLogFormatter()
    try:
        raise ValueError("Invalid filter condition")
    except ValueError:
        import sys
        record = logging.LogRecord(
            name="app.errors",
            level=logging.ERROR,
            pathname=__file__,
            lineno=75,
            msg="Unhandled failure",
            args=(),
            exc_info=sys.exc_info(),
        )

    formatted = formatter.format(record)
    parsed = json.loads(formatted)

    assert parsed["level"] == "ERROR"
    assert "exception" in parsed
    assert "ValueError: Invalid filter condition" in parsed["exception"]


def test_contextvar_correlation_id_propagation():
    """Verify ContextVar request_id_ctx propagates into JSON formatter across async tasks."""
    formatter = JSONLogFormatter()

    async def async_worker(task_id: str):
        token = request_id_ctx.set(task_id)
        try:
            await asyncio.sleep(0.01)
            record = logging.LogRecord(
                name="async.worker",
                level=logging.INFO,
                pathname=__file__,
                lineno=95,
                msg=f"Processed by {task_id}",
                args=(),
                exc_info=None,
            )
            return json.loads(formatter.format(record))
        finally:
            request_id_ctx.reset(token)

    async def run_parallel():
        res1, res2 = await asyncio.gather(
            async_worker("req-111"),
            async_worker("req-222"),
        )
        return res1, res2

    out1, out2 = asyncio.run(run_parallel())
    assert out1["requestId"] == "req-111"
    assert out2["requestId"] == "req-222"


def test_telemetry_collector_requests_and_rates():
    """Verify TelemetryCollector records requests, methods, and status classes."""
    collector = TelemetryCollector()

    collector.record_request("GET", "/api/v1/search", 200, 15.0)
    collector.record_request("GET", "/api/v1/search", 200, 25.0)
    collector.record_request("POST", "/api/v1/ingest", 400, 5.0)
    collector.record_request("GET", "/api/v1/profiles/invalid", 404, 3.0)

    snap = collector.get_snapshot()
    assert snap["requests"]["total"] == 4
    assert snap["requests"]["byMethod"]["GET"] == 3
    assert snap["requests"]["byMethod"]["POST"] == 1
    assert snap["requests"]["byStatusClass"]["2xx"] == 2
    assert snap["requests"]["byStatusClass"]["4xx"] == 2
    assert snap["requests"]["errorRatePercent"] == 50.0


def test_telemetry_collector_percentiles():
    """Verify TelemetryCollector accurately calculates p50, p95, and p99 percentiles."""
    collector = TelemetryCollector()
    for latency in [10.0, 20.0, 30.0, 40.0, 50.0, 60.0, 70.0, 80.0, 90.0, 100.0]:
        collector.record_request("GET", "/test", 200, latency)

    snap = collector.get_snapshot()
    lat = snap["requests"]["latencyMs"]
    assert lat["p50"] == 55.0
    assert lat["p95"] >= 95.0
    assert lat["p99"] >= 99.0


def test_telemetry_collector_query_durations_and_failover():
    """Verify search engine query tracking and failover counting."""
    collector = TelemetryCollector()

    collector.record_query("database", 4.2)
    collector.record_query("database", 5.8)
    collector.record_query("elasticsearch", 12.0)
    collector.record_failover()

    snap = collector.get_snapshot()
    assert snap["queries"]["total"] == 3
    assert snap["queries"]["byEngine"]["database"]["count"] == 2
    assert snap["queries"]["byEngine"]["elasticsearch"]["count"] == 1
    assert snap["failoverEventsCount"] == 1


def test_telemetry_collector_max_samples_bound():
    """Verify memory capping mechanism prevents unbounded growth."""
    collector = TelemetryCollector(max_samples=100)
    for i in range(250):
        collector.record_request("GET", "/ping", 200, float(i))

    assert len(collector._request_latencies) == 100
    assert collector._request_latencies[0] == 150.0
    assert collector._request_latencies[-1] == 249.0


def test_request_tracing_middleware_generates_and_preserves_request_id():
    """Verify middleware assigns unique X-Request-ID or preserves incoming."""
    # Auto-generate request ID
    resp1 = client.get("/api/v1/health")
    assert resp1.status_code == 200
    assert "X-Request-ID" in resp1.headers
    req_id_generated = resp1.headers["X-Request-ID"]
    import uuid
    # Validate that it is a valid UUID string
    assert uuid.UUID(req_id_generated)

    # Preserve client-supplied request ID
    custom_id = "test-custom-trace-uuid-12345"
    resp2 = client.get("/api/v1/health", headers={"X-Request-ID": custom_id})
    assert resp2.status_code == 200
    assert resp2.headers.get("X-Request-ID") == custom_id


def test_metrics_endpoint_exposition():
    """Verify GET /api/v1/metrics returns complete RED snapshot."""
    client.get("/api/v1/health")
    resp = client.get("/api/v1/metrics")
    assert resp.status_code == 200

    data = resp.json()
    assert "requests" in data
    assert "queries" in data
    assert "failoverEventsCount" in data
    assert data["requests"]["total"] >= 1
    assert "latencyMs" in data["requests"]
    assert "p50" in data["requests"]["latencyMs"]


def test_health_endpoint_includes_telemetry_block():
    """Verify GET /api/v1/health includes operational telemetry stats."""
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200

    data = resp.json()
    assert "telemetry" in data
    assert data["telemetry"] is not None
    assert "requestsTotal" in data["telemetry"]
    assert "errorRatePercent" in data["telemetry"]
    assert "requestLatencyMs" in data["telemetry"]
    assert "queryLatencyMs" in data["telemetry"]


def test_search_query_records_query_telemetry():
    """Verify executing search queries records query latency in telemetry collector."""
    telemetry.reset()
    resp = client.get("/api/v1/search?q=engineer&engine=db")
    assert resp.status_code == 200

    snap = telemetry.get_snapshot()
    assert snap["queries"]["total"] >= 1
    assert snap["queries"]["byEngine"]["database"]["count"] >= 1
    assert snap["queries"]["latencyMs"]["p50"] >= 0.0
