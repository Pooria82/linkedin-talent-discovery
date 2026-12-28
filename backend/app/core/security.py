"""
Security utilities, boundary sanitization, and rate limiting mechanisms.

Provides:
- sanitize_text: Strips control characters, dangerous HTML/script tags, and truncates text.
- validate_safe_id: Validates resource identifiers against path traversal and SQL injection characters.
- SlidingWindowRateLimiter: Thread-safe, memory-efficient sliding-window rate limiter per client IP.

Documentation references:
- OWASP Input Validation Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html
- OWASP Cross Site Scripting Prevention: https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
"""

from collections import OrderedDict, deque
import html
import re
import threading
import time
from typing import Optional


class RateLimitExceeded(Exception):
    """Raised when an incoming IP address exceeds its allowed request quota."""

    def __init__(self, message: str = "Rate limit exceeded.", retry_after: int = 60) -> None:
        super().__init__(message)
        self.message = message
        self.retry_after = retry_after


# Compiled regex patterns
SAFE_ID_PATTERN = re.compile(r"^[a-zA-Z0-9_\-\.:]{1,128}$")
HTML_TAG_PATTERN = re.compile(r"<[^>]*?>")
CONTROL_CHARS_PATTERN = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def sanitize_text(val: Optional[str], max_len: int = 250) -> Optional[str]:
    """
    Sanitize untrusted text input by:
    1. Removing ASCII control characters.
    2. Stripping HTML tags to neutralize reflected XSS.
    3. Unescaping HTML entities into normalized plaintext.
    4. Truncating to safe upper-bound length.

    Args:
        val: Input string or None.
        max_len: Maximum permitted length.

    Returns:
        Sanitized string or None.
    """
    if val is None:
        return None

    if not isinstance(val, str):
        val = str(val)

    # 1. Remove control characters
    cleaned = CONTROL_CHARS_PATTERN.sub("", html.unescape(val))

    # 2. Strip HTML tags
    cleaned = HTML_TAG_PATTERN.sub("", cleaned)

    # 3. Strip whitespace after decoding and removing markup
    cleaned = cleaned.strip()

    # 4. Truncate
    if len(cleaned) > max_len:
        cleaned = cleaned[:max_len].strip()

    return cleaned if cleaned else None


def validate_safe_id(id_str: str) -> str:
    """
    Validate that an identifier matches safe alphanumeric/dash/underscore/dot/colon patterns.
    Rejects directory traversal (../) or SQL special characters.

    Raises:
        ValueError if the identifier contains illegal or suspicious characters.
    """
    if not id_str or not isinstance(id_str, str):
        raise ValueError("Identifier must be a non-empty string.")

    cleaned = id_str.strip()

    # Reject directory traversal attempts immediately
    if ".." in cleaned or "/" in cleaned or "\\" in cleaned:
        raise ValueError("Invalid identifier: path traversal patterns are strictly forbidden.")

    if not SAFE_ID_PATTERN.match(cleaned):
        raise ValueError(
            "Invalid identifier format. Allowed characters: alphanumeric, dash, underscore, colon, dot."
        )

    return cleaned


class SlidingWindowRateLimiter:
    """
    Thread-safe, sliding-window in-memory rate limiter per IP address.
    """

    def __init__(self, default_limit: int = 120, window_seconds: int = 60, max_keys: int = 4096) -> None:
        self.default_limit = default_limit
        self.window_seconds = window_seconds
        if max_keys < 1:
            raise ValueError("max_keys must be positive")
        self.max_keys = max_keys
        self._requests: OrderedDict[str, deque[float]] = OrderedDict()
        self._lock = threading.Lock()

    def is_allowed(self, client_ip: str, limit: Optional[int] = None) -> bool:
        """
        Record a request timestamp and check whether client IP is within limit.

        Args:
            client_ip: Remote host or identifier.
            limit: Custom limit override for specific endpoints.

        Returns:
            True if allowed, False if exceeded.
        """
        max_limit = limit if limit is not None else self.default_limit
        with self._lock:
            now = time.monotonic()
            cutoff = now - self.window_seconds
            # Sorted by most recent admission. Only a stale prefix can expire.
            while self._requests and next(iter(self._requests.values()))[-1] <= cutoff:
                self._requests.popitem(last=False)
            timestamps = self._requests.get(client_ip, deque())
            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()
            if len(timestamps) >= max_limit:
                return False
            if client_ip not in self._requests and len(self._requests) == self.max_keys:
                self._requests.popitem(last=False)
            timestamps.append(now)
            self._requests[client_ip] = timestamps
            self._requests.move_to_end(client_ip)
            return True

    def get_retry_after(self, client_ip: str) -> int:
        """Calculate seconds until client can retry."""
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            timestamps = [t for t in self._requests.get(client_ip, []) if t > cutoff]
            if not timestamps:
                return 1
            oldest = timestamps[0]
            remaining = int(self.window_seconds - (now - oldest)) + 1
            return max(remaining, 1)

    def reset(self) -> None:
        """Clear all rate limit state (useful for test isolation)."""
        with self._lock:
            self._requests.clear()
