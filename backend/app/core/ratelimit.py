import math
import time
from collections import deque

from fastapi import HTTPException, Request

from app.core.config import get_settings

settings = get_settings()


class SlidingWindowLimiter:
    """Counts hits per key over a window. Kept in memory, so it is per server process."""

    MAX_KEYS = 10_000

    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = {}

    def reset(self) -> None:
        self._hits.clear()

    def check(self, key: str, limit: int, window: float = 60.0) -> float | None:
        """Record a hit. Returns None if allowed, or the seconds to wait if over the limit."""
        now = time.monotonic()
        if len(self._hits) > self.MAX_KEYS:
            self._hits.clear()
        hits = self._hits.setdefault(key, deque())
        while hits and now - hits[0] >= window:
            hits.popleft()
        if len(hits) >= limit:
            return max(window - (now - hits[0]), 1.0)
        hits.append(now)
        return None


login_limiter = SlidingWindowLimiter()


def enforce_login_rate_limit(request: Request) -> None:
    limit = settings.login_rate_limit_per_minute
    if limit <= 0:
        return
    key = request.client.host if request.client else "unknown"
    wait = login_limiter.check(key, limit)
    if wait is not None:
        raise HTTPException(
            status_code=429,
            detail="Too many sign-in attempts. Wait a minute and try again.",
            headers={"Retry-After": str(math.ceil(wait))},
        )