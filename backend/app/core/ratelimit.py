"""In-memory sliding-window limiter. Fine for one VPS / one worker.
If you run several workers or servers, swap `RateLimiter` for a Redis-backed one."""
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request

from app.core.http import client_ip


class RateLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str, limit: int, window: int) -> bool:
        now = time.monotonic()
        with self._lock:
            hits = self._hits[key]
            while hits and now - hits[0] > window:
                hits.popleft()
            if len(hits) >= limit:
                return False
            hits.append(now)
            return True


_limiter = RateLimiter()


def rate_limit(name: str, limit: int, window_seconds: int):
    """FastAPI dependency: `dependencies=[Depends(rate_limit("report", 5, 3600))]`."""

    def dependency(request: Request) -> None:
        if not _limiter.allow(f"{name}:{client_ip(request)}", limit, window_seconds):
            raise HTTPException(429, "rate_limited")

    return dependency
