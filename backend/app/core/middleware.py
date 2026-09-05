"""
Observability and security middleware components.

Provides:
- RequestTracingMiddleware: Correlation ID generation/propagation, latency measurement,
  and structured access logging.
- SecurityHeadersMiddleware: Defensive HTTP response headers mitigating common web vulnerabilities.

Documentation references:
- FastAPI Middleware: https://fastapi.tiangolo.com/tutorial/middleware/
- Starlette BaseHTTPMiddleware: https://www.starlette.io/middleware/#basehttpmiddleware
- OWASP Secure Headers Project: https://owasp.org/www-project-secure-headers/
"""

import json
import logging
import time
import uuid
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response

logger = logging.getLogger("app.access")


class RequestTracingMiddleware(BaseHTTPMiddleware):
    """
    Middleware that establishes a correlation ID (X-Request-ID) across request lifecycles,
    calculates endpoint execution duration, and emits structured telemetry.
    """

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        # Extract or generate correlation ID
        request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        request.state.request_id = request_id

        start_time = time.perf_counter()

        try:
            response = await call_next(request)
        except Exception:
            # Let the exception bubble to the custom exception handlers while logging duration
            duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
            log_payload = {
                "event": "http_request_exception",
                "requestId": request_id,
                "method": request.method,
                "path": request.url.path,
                "durationMs": duration_ms,
                "clientIp": request.client.host if request.client else None,
            }
            logger.error(json.dumps(log_payload))
            raise

        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)

        # Inject correlation and timing headers into response
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Response-Time"] = f"{duration_ms}ms"

        # Structured JSON access log
        log_payload = {
            "event": "http_request",
            "requestId": request_id,
            "method": request.method,
            "path": request.url.path,
            "statusCode": response.status_code,
            "durationMs": duration_ms,
            "clientIp": request.client.host if request.client else None,
        }
        logger.info(json.dumps(log_payload))

        return response


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """
    Middleware that enforces baseline defense-in-depth security response headers
    protecting against MIME sniffing, clickjacking, and XSS.
    """

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        response = await call_next(request)

        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"

        return response
