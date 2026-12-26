"""Limits login attempts per client address, in memory (one process serves the app)."""

import time
from collections import defaultdict, deque

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

LIMITED_PATHS = {"/auth/login"}


class LoginRateLimit(BaseHTTPMiddleware):
    def __init__(self, app, *, attempts: int = 10, window_seconds: int = 300):
        super().__init__(app)
        self.attempts = attempts
        self.window = window_seconds
        self._seen: dict[str, deque[float]] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next):
        if request.method != "POST" or request.url.path not in LIMITED_PATHS:
            return await call_next(request)
        # Behind Traefik the socket address is the proxy, so use the forwarded client address.
        forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
        client = forwarded or (request.client.host if request.client else "unknown")
        now = time.monotonic()
        attempts = self._seen[client]
        while attempts and now - attempts[0] > self.window:
            attempts.popleft()
        if len(attempts) >= self.attempts:
            return JSONResponse(
                {"detail": "Muitas tentativas. Tente de novo em alguns minutos."}, status_code=429
            )
        attempts.append(now)
        return await call_next(request)
