"""
RFC 7807 problem details and standardized error formatting handlers.

Ensures all client-facing error responses conform to a unified schema:
{
    "error": {
        "code": "<MACHINE_READABLE_CODE>",
        "message": "<HUMAN_READABLE_MESSAGE>",
        "details": <OPTIONAL_DETAILS>
    }
}

Documentation references:
- RFC 7807 Problem Details: https://datatracker.ietf.org/doc/html/rfc7807
- FastAPI Exception Handling: https://fastapi.tiangolo.com/tutorial/handling-errors/
"""

import logging
from typing import Any, Dict, List
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.security import RateLimitExceeded
from app.core.config import settings

logger = logging.getLogger("app.errors")

STATUS_CODE_MAP: Dict[int, str] = {
    400: "BAD_REQUEST",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    409: "CONFLICT",
    413: "PAYLOAD_TOO_LARGE",
    415: "UNSUPPORTED_MEDIA_TYPE",
    422: "VALIDATION_ERROR",
    429: "TOO_MANY_REQUESTS",
    500: "INTERNAL_SERVER_ERROR",
    502: "BAD_GATEWAY",
    503: "SERVICE_UNAVAILABLE",
    504: "GATEWAY_TIMEOUT",
}


def get_error_code(status_code: int) -> str:
    """Map HTTP status code to uppercase snake-case machine-readable error code."""
    return STATUS_CODE_MAP.get(status_code, "ERROR")


async def http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    """Standardized handler for HTTPExceptions."""
    code = get_error_code(exc.status_code)
    message = str(exc.detail) if exc.detail else "An HTTP error occurred."

    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": {
                "code": code,
                "message": message,
                "details": None,
            }
        },
        headers=getattr(exc, "headers", None),
    )


async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    """Standardized handler for Pydantic input validation failures."""
    formatted_details: List[Dict[str, Any]] = []
    for err in exc.errors():
        loc_str = " -> ".join(str(x) for x in err.get("loc", []))
        formatted_details.append(
            {
                "field": str(err.get("loc", ["unknown"])[-1]),
                "location": loc_str,
                "message": err.get("msg", "Invalid parameter"),
                "type": err.get("type", "value_error"),
            }
        )

    return JSONResponse(
        status_code=422,
        content={
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Input validation failed for request parameters or body.",
                "details": formatted_details,
            }
        },
    )


async def value_error_handler(request: Request, exc: ValueError) -> JSONResponse:
    """Handle boundary validation failures (e.g. invalid ID format, path traversal)."""
    return JSONResponse(
        status_code=400,
        content={
            "error": {
                "code": "BAD_REQUEST",
                "message": "Invalid parameter." if settings.DEMO_MODE else str(exc),
                "details": None,
            }
        },
    )


async def key_error_handler(request: Request, exc: KeyError) -> JSONResponse:
    """Handle missing key parameters cleanly."""
    return JSONResponse(
        status_code=400,
        content={
            "error": {
                "code": "BAD_REQUEST",
                "message": "Missing required parameter.",
                "details": None,
            }
        },
    )


async def rate_limit_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    """Handle rate limit breach with Retry-After header."""
    return JSONResponse(
        status_code=429,
        content={
            "error": {
                "code": "TOO_MANY_REQUESTS",
                "message": exc.message,
                "details": {"retryAfter": exc.retry_after},
            }
        },
        headers={"Retry-After": str(exc.retry_after)},
    )


async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Catch-all handler for unhandled internal server errors, preventing stack trace leakage."""
    request_id = getattr(request.state, "request_id", "unknown")
    logger.exception("Unhandled server exception for request %s: %s", request_id, exc)

    return JSONResponse(
        status_code=500,
        headers={"Cache-Control": "no-store"},
        content={
            "error": {
                "code": "INTERNAL_SERVER_ERROR",
                "message": "An unexpected error occurred. Please contact system support.",
                "details": None,
            }
        },
    )


def register_error_handlers(app: FastAPI) -> None:
    """Register custom exception handlers with the FastAPI application."""
    app.exception_handler(StarletteHTTPException)(http_exception_handler)
    app.exception_handler(RequestValidationError)(validation_exception_handler)
    app.exception_handler(RateLimitExceeded)(rate_limit_handler)
    app.exception_handler(ValueError)(value_error_handler)
    app.exception_handler(KeyError)(key_error_handler)
    app.exception_handler(Exception)(unhandled_exception_handler)
