"""Limits how often one client address can call sensitive endpoints, in memory (one process serves the app)."""

import time
from collections import defaultdict, deque
from dataclasses import dataclass

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse


@dataclass(frozen=True)
class Rule:
    name: str
    attempts: int
    window_seconds: int

    def applies(self, request: Request) -> bool:  # overridden by the rules below
        raise NotImplementedError


class LoginRule(Rule):
    def applies(self, request: Request) -> bool:
        return request.method == "POST" and request.url.path == "/auth/login"


class InviteRule(Rule):
    """Trying invite links is a way to guess accounts' invites; keep it slow."""

    def applies(self, request: Request) -> bool:
        path = request.url.path
        return (
            request.method == "POST"
            and path.startswith("/api/invites/")
            and path.endswith("/accept")
        )


class WriteRule(Rule):
    """Every change to data. Reading is not limited."""

    def applies(self, request: Request) -> bool:
        return request.method in {"POST", "PUT", "PATCH", "DELETE"} and request.url.path.startswith(
            "/api/"
        )


def client_address(request: Request) -> str:
    """Who is calling. Cloudflare puts the real visitor in CF-Connecting-IP, and Traefik in X-Forwarded-For."""
    for header in ("cf-connecting-ip", "x-forwarded-for"):
        value = request.headers.get(header, "").split(",")[0].strip()
        if value:
            return value
    return request.client.host if request.client else "unknown"


class RateLimit(BaseHTTPMiddleware):
    def __init__(self, app, *, rules: list[Rule]):
        super().__init__(app)
        self.rules = rules
        self._seen: dict[tuple[str, str], deque[float]] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next):
        now = time.monotonic()
        client = client_address(request)
        for rule in self.rules:
            if not rule.applies(request):
                continue
            calls = self._seen[(rule.name, client)]
            while calls and now - calls[0] > rule.window_seconds:
                calls.popleft()
            if len(calls) >= rule.attempts:
                return JSONResponse(
                    {"detail": "Muitas tentativas. Tente de novo em alguns minutos."},
                    status_code=429,
                    headers={"Retry-After": str(rule.window_seconds)},
                )
            calls.append(now)
        return await call_next(request)


def default_rules(write_limit_per_minute: int) -> list[Rule]:
    return [
        LoginRule("login", attempts=10, window_seconds=300),
        InviteRule("invite", attempts=10, window_seconds=300),
        WriteRule("write", attempts=write_limit_per_minute, window_seconds=60),
    ]
