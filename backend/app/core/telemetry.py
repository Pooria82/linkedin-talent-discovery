"""
Telemetry, structured JSON logging, and RED metrics instrumentation.

Provides:
- request_id_ctx: ContextVar for thread-safe asynchronous correlation ID propagation.
- JSONLogFormatter: Python logging formatter producing standardized single-line JSON logs.
- TelemetryCollector: Thread-safe in-memory RED metrics accumulator (Rate, Errors, Duration).
- configure_logging: Configures standard library loggers with structured formatting.

Documentation references:
- Python ContextVar: https://docs.python.org/3/library/contextvars.html
- Python Logging: https://docs.python.org/3/library/logging.html
- OpenTelemetry Guidelines: https://opentelemetry.io/docs/specs/semconv/
"""

from contextvars import ContextVar
from datetime import datetime, timezone
import json
import logging
import math
import sys
import threading
from typing import Any, Dict, List

# Context variable propagating correlation ID across async task scopes
request_id_ctx: ContextVar[str] = ContextVar("request_id_ctx", default="system")


class JSONLogFormatter(logging.Formatter):
    """
    Formats standard library LogRecord objects into machine-readable,
    single-line JSON output with automatic correlation ID injection.
    """

    RESERVED_RECORD_ATTRS = {
        "args",
        "asctime",
        "created",
        "exc_info",
        "exc_text",
        "filename",
        "funcName",
        "levelname",
        "levelno",
        "lineno",
        "module",
        "msecs",
        "message",
        "msg",
        "name",
        "pathname",
        "process",
        "processName",
        "relativeCreated",
        "stack_info",
        "thread",
        "threadName",
    }

    def format(self, record: logging.LogRecord) -> str:
        record.message = record.getMessage()
        created_dt = datetime.fromtimestamp(record.created, tz=timezone.utc)

        # Base structured fields
        log_obj: Dict[str, Any] = {
            "timestamp": created_dt.isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.message,
            "requestId": getattr(record, "request_id", None) or request_id_ctx.get(),
        }

        # Event name (default to 'log' if not explicitly defined)
        log_obj["event"] = getattr(record, "event", "log")

        # Collect user-supplied 'extra' dictionary attributes
        for key, val in record.__dict__.items():
            if key not in self.RESERVED_RECORD_ATTRS and key not in log_obj:
                try:
                    # Test JSON serializability
                    json.dumps(val)
                    log_obj[key] = val
                except (TypeError, OverflowError):
                    log_obj[key] = str(val)

        # Exception information if present
        if record.exc_info:
            log_obj["exception"] = self.formatException(record.exc_info)

        return json.dumps(log_obj, ensure_ascii=False)


class TelemetryCollector:
    """
    Thread-safe in-memory RED metrics accumulator:
    - Rate: Total HTTP requests by method and route.
    - Errors: Total 4xx and 5xx response counts.
    - Duration: Query and request execution latencies with percentiles (p50, p95, p99).
    """

    def __init__(self, max_samples: int = 5000) -> None:
        self.max_samples = max_samples
        self._lock = threading.Lock()

        # Request counters
        self.total_requests = 0
        self.requests_by_method: Dict[str, int] = {}
        self.requests_by_status_class: Dict[str, int] = {"2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0}

        # Latency samples (milliseconds)
        self._request_latencies: List[float] = []
        self._query_latencies: Dict[str, List[float]] = {
            "all": [],
            "elasticsearch": [],
            "database": [],
        }

        # Failover tracking
        self.failover_events_count = 0

    def record_request(
        self,
        method: str,
        path: str,
        status_code: int,
        duration_ms: float,
    ) -> None:
        """Record an incoming HTTP request execution."""
        status_class = f"{status_code // 100}xx"

        with self._lock:
            self.total_requests += 1
            self.requests_by_method[method] = self.requests_by_method.get(method, 0) + 1
            self.requests_by_status_class[status_class] = (
                self.requests_by_status_class.get(status_class, 0) + 1
            )

            self._request_latencies.append(duration_ms)
            if len(self._request_latencies) > self.max_samples:
                self._request_latencies = self._request_latencies[-self.max_samples :]

    def record_query(self, engine: str, duration_ms: float) -> None:
        """Record search engine query execution duration."""
        with self._lock:
            if engine not in self._query_latencies:
                self._query_latencies[engine] = []

            self._query_latencies[engine].append(duration_ms)
            if len(self._query_latencies[engine]) > self.max_samples:
                self._query_latencies[engine] = self._query_latencies[engine][-self.max_samples :]

            self._query_latencies["all"].append(duration_ms)
            if len(self._query_latencies["all"]) > self.max_samples:
                self._query_latencies["all"] = self._query_latencies["all"][-self.max_samples :]

    def record_failover(self) -> None:
        """Record a failover event from primary to fallback search engine."""
        with self._lock:
            self.failover_events_count += 1

    @staticmethod
    def _calculate_percentile(data: List[float], percentile: float) -> float:
        """Calculate percentile value from sorted numeric samples."""
        if not data:
            return 0.0
        sorted_data = sorted(data)
        k = (len(sorted_data) - 1) * (percentile / 100.0)
        f = math.floor(k)
        c = math.ceil(k)
        if f == c:
            return round(sorted_data[int(k)], 2)
        d0 = sorted_data[int(f)] * (c - k)
        d1 = sorted_data[int(c)] * (k - f)
        return round(d0 + d1, 2)

    def get_snapshot(self) -> Dict[str, Any]:
        """Return point-in-time metrics snapshot."""
        with self._lock:
            req_samples = list(self._request_latencies)
            query_all = list(self._query_latencies.get("all", []))
            query_es = list(self._query_latencies.get("elasticsearch", []))
            query_db = list(self._query_latencies.get("database", []))

            total_errors = self.requests_by_status_class.get("4xx", 0) + self.requests_by_status_class.get(
                "5xx", 0
            )
            error_rate = (
                round((total_errors / self.total_requests) * 100, 2) if self.total_requests > 0 else 0.0
            )

            return {
                "requests": {
                    "total": self.total_requests,
                    "byMethod": dict(self.requests_by_method),
                    "byStatusClass": dict(self.requests_by_status_class),
                    "errorRatePercent": error_rate,
                    "latencyMs": {
                        "p50": self._calculate_percentile(req_samples, 50),
                        "p95": self._calculate_percentile(req_samples, 95),
                        "p99": self._calculate_percentile(req_samples, 99),
                    },
                },
                "queries": {
                    "total": len(query_all),
                    "latencyMs": {
                        "p50": self._calculate_percentile(query_all, 50),
                        "p95": self._calculate_percentile(query_all, 95),
                        "p99": self._calculate_percentile(query_all, 99),
                    },
                    "byEngine": {
                        "elasticsearch": {
                            "count": len(query_es),
                            "p50Ms": self._calculate_percentile(query_es, 50),
                            "p95Ms": self._calculate_percentile(query_es, 95),
                        },
                        "database": {
                            "count": len(query_db),
                            "p50Ms": self._calculate_percentile(query_db, 50),
                            "p95Ms": self._calculate_percentile(query_db, 95),
                        },
                    },
                },
                "failoverEventsCount": self.failover_events_count,
            }

    def reset(self) -> None:
        """Reset metrics state for isolated test execution."""
        with self._lock:
            self.total_requests = 0
            self.requests_by_method.clear()
            self.requests_by_status_class = {"2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0}
            self._request_latencies.clear()
            self._query_latencies = {"all": [], "elasticsearch": [], "database": []}
            self.failover_events_count = 0


# Global singleton metrics collector
telemetry = TelemetryCollector()


def configure_logging(level: str = "INFO") -> None:
    """
    Configure application loggers to output structured JSON logs.
    """
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JSONLogFormatter())

    root_logger = logging.getLogger()
    root_logger.setLevel(getattr(logging, level.upper(), logging.INFO))

    # Remove existing plaintext handlers
    for h in list(root_logger.handlers):
        root_logger.removeHandler(h)

    root_logger.addHandler(handler)

    # Ensure app loggers propagate to root
    for name in ["app", "app.access", "app.errors", "app.main"]:
        app_logger = logging.getLogger(name)
        app_logger.handlers.clear()
        app_logger.propagate = True
