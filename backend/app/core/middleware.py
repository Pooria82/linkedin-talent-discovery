"""
Observability and security middleware components.

Provides:
- RequestTracingMiddleware: Correlation ID generation/propagation, latency measurement,
  and structured access logging.
- SecurityHeadersMiddleware: Defensive HTTP response headers (CSP, HSTS, X-Content-Type-Options,
  Permissions-Policy) mitigating common web vulnerabilities.
- RateLimitMiddleware: Sliding-window rate limiter per client IP protecting against brute-force and DoS.

Documentation references:
- FastAPI Middleware: https://fastapi.tiangolo.com/tutorial/middleware/
- Starlette BaseHTTPMiddleware: https://www.starlette.io/middleware/#basehttpmiddleware
- OWASP Secure Headers Project: https://owasp.org/www-project-secure-headers/
"""

import hashlib
import json
import re
from app.demo import EXPECTED
from app.core.config import settings
import logging
import time
import uuid
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.core.security import SlidingWindowRateLimiter
from app.core.telemetry import request_id_ctx, telemetry

logger = logging.getLogger("app.access")

# Global singleton rate limiter instance
global_rate_limiter = SlidingWindowRateLimiter(default_limit=120, window_seconds=60)


class RequestTracingMiddleware(BaseHTTPMiddleware):
    """
    Middleware that establishes a correlation ID (X-Request-ID) across request lifecycles,
    binds it to request_id_ctx, calculates execution duration, and records telemetry.
    """

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        # Extract or generate correlation ID
        incoming = request.headers.get("X-Request-ID", "")
        request_id = (
            incoming
            if not settings.DEMO_MODE and re.fullmatch(r"[a-zA-Z0-9._:-]{1,80}", incoming)
            else str(uuid.uuid4())
        )
        route = "[demo]" if settings.DEMO_MODE else request.url.path
        request.state.request_id = request_id

        # Bind to asynchronous contextvar for automatic downstream logging propagation
        ctx_token = request_id_ctx.set(request_id)
        start_time = time.perf_counter()

        try:
            response = await call_next(request)
        except Exception:
            duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
            telemetry.record_request(
                method=request.method,
                path=route,
                status_code=500,
                duration_ms=duration_ms,
            )
            logger.error(
                "HTTP request exception",
                extra={
                    "event": "http_request_exception",
                    "requestId": request_id,
                    "method": request.method,
                    "path": route,
                    "durationMs": duration_ms,
                    "clientIp": request.client.host if request.client and not settings.DEMO_MODE else None,
                },
            )
            if settings.DEMO_MODE:
                return JSONResponse(
                    status_code=500,
                    content={
                        "error": {
                            "code": "INTERNAL_SERVER_ERROR",
                            "message": "Search service unavailable.",
                            "details": None,
                        }
                    },
                )
            raise
        finally:
            request_id_ctx.reset(ctx_token)

        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)

        # Record RED telemetry metrics
        telemetry.record_request(
            method=request.method,
            path=route,
            status_code=response.status_code,
            duration_ms=duration_ms,
        )

        # Inject correlation and timing headers into response
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Response-Time"] = f"{duration_ms}ms"

        # Structured access log
        logger.info(
            "HTTP request completed: %s %s -> %d (%.2fms)",
            request.method,
            route,
            response.status_code,
            duration_ms,
            extra={
                "event": "http_request",
                "requestId": request_id,
                "method": request.method,
                "path": route,
                "statusCode": response.status_code,
                "durationMs": duration_ms,
                "clientIp": request.client.host if request.client and not settings.DEMO_MODE else None,
            },
        )

        return response


def cache_policy(request: Request, response: Response) -> Response:
    """Only revalidate verified, successful reads after validation and rate limiting."""
    response.headers["Cache-Control"] = "no-store"
    if not settings.DEMO_MODE or request.method != "GET" or response.status_code != 200:
        return response
    path = request.url.path.removeprefix(settings.API_V1_STR)
    if path not in {"/search", "/search/autocomplete", "/facets"} and not path.startswith("/profiles/"):
        return response
    # Stable key order but retain the order of repeated values (last one wins).
    params = sorted(request.query_params.multi_items(), key=lambda item: item[0])
    key = json.dumps([path, params], separators=(",", ":")).encode()
    tag = f'"v1-{EXPECTED[:12]}-{hashlib.sha256(key).hexdigest()[:32]}"'
    headers = {
        "ETag": "W/" + tag,
        "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
        "Vary": "Accept-Encoding",
    }
    for field in request.headers.getlist("if-none-match"):
        if any(value.strip().removeprefix("W/") in {"*", tag} for value in field.split(",")):
            return Response(status_code=304, headers=headers)
    response.headers.update(headers)
    return response


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """
    Middleware that enforces baseline defense-in-depth security response headers
    protecting against MIME sniffing, clickjacking, XSS, and unauthorized feature access.
    """

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        response = await call_next(request)

        response = cache_policy(request, response)
        # Anti-sniffing & framing defenses
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"

        # Content-Security-Policy
        path = request.url.path
        if not settings.DEMO_MODE and path in {
            settings.API_V1_STR + suffix for suffix in ("/docs", "/redoc", "/openapi.json")
        }:
            # Allow Swagger UI and ReDoc to load CDN bundles, styles, and inline scripts
            response.headers["Content-Security-Policy"] = (
                "default-src 'self' https://cdn.jsdelivr.net; "
                "img-src 'self' data: https:; "
                "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
                "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net; "
                "connect-src 'self' http: https: ws:;"
            )
        else:
            response.headers["Content-Security-Policy"] = (
                "default-src 'self'; "
                "img-src 'self' data: https:; "
                "style-src 'self' 'unsafe-inline'; "
                "script-src 'self'; "
                "connect-src 'self' http: https: ws:;"
            )

        # Permissions Policy restricting unused browser APIs
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"

        return response


class RateLimitMiddleware(BaseHTTPMiddleware):
    """
    Sliding-window rate limiter per client IP address.
    Applies stricter limits to resource-heavy endpoints (e.g. /ingest).
    """

    def __init__(self, app, limiter: SlidingWindowRateLimiter = global_rate_limiter) -> None:
        super().__init__(app)
        self.limiter = limiter

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        # Internal probes remain available during traffic spikes.
        path = request.url.path
        if path in {f"{settings.API_V1_STR}/live", f"{settings.API_V1_STR}/ready"}:
            return await call_next(request)

        client_ip = request.client.host if request.client else "unknown"

        # No proxy headers are trusted by the demo backend. Nginx enforces
        # per-peer limits. This is the aggregate in-process budget.
        if settings.DEMO_MODE:
            client_ip = "demo"
        limit = 600 if settings.DEMO_MODE else self.limiter.default_limit
        if not settings.DEMO_MODE and path == f"{settings.API_V1_STR}/ingest":
            limit = min(15, limit)
            client_ip += ":ingest"

        if not self.limiter.is_allowed(client_ip, limit=limit):
            retry_after = self.limiter.get_retry_after(client_ip)
            logger.warning("Rate limit exceeded")
            return JSONResponse(
                status_code=429,
                content={
                    "error": {
                        "code": "TOO_MANY_REQUESTS",
                        "message": f"Rate limit exceeded. Please retry in {retry_after} seconds.",
                        "details": {"retryAfter": retry_after},
                    }
                },
                headers={"Retry-After": str(retry_after)},
            )

        return await call_next(request)
