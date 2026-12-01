from collections import defaultdict, deque
from time import monotonic

from fastapi import HTTPException, Request, status


class AuthenticationRateLimiter:
    def __init__(self, limit: int = 10, window_seconds: int = 60) -> None:
        self.limit = limit
        self.window_seconds = window_seconds
        self.requests: dict[str, deque[float]] = defaultdict(deque)

    async def check(self, request: Request) -> None:
        if not request.url.path.startswith("/api/v1/auth"):
            return
        if request.method not in {"POST", "PUT", "PATCH"}:
            return
        client = request.client.host if request.client else "unknown"
        key = f"{client}:{request.url.path}"
        now = monotonic()
        timestamps = self.requests[key]
        while timestamps and now - timestamps[0] > self.window_seconds:
            timestamps.popleft()
        if len(timestamps) >= self.limit:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many authentication attempts",
            )
        timestamps.append(now)
