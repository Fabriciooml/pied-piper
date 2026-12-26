"""Protections for a site that faces the internet: hide private paths on public hostnames,
and add security headers to every response."""

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

# Never served on a public hostname: the Admin tools and the metrics. The LAN hostname still has them,
# and so does Prometheus, which scrapes the pod directly (its Host header is the pod address).
PRIVATE_PREFIXES = ("/api/admin", "/admin", "/metrics")


def is_private_path(path: str) -> bool:
    return any(path == prefix or path.startswith(prefix + "/") for prefix in PRIVATE_PREFIXES)


def hostname(request: Request) -> str:
    return request.headers.get("host", "").split(":")[0].lower()


class HidePrivatePaths(BaseHTTPMiddleware):
    def __init__(self, app, *, public_hosts: tuple[str, ...]):
        super().__init__(app)
        self.public_hosts = {h.lower() for h in public_hosts}

    async def dispatch(self, request: Request, call_next):
        if hostname(request) in self.public_hosts and is_private_path(request.url.path):
            return JSONResponse({"detail": "Not Found"}, status_code=404)
        return await call_next(request)


# What the app needs from outside itself: Google Fonts (stylesheet and font files) and the OpenFreeMap
# tiles, styles and glyphs. Everything else must come from the app. If the map ever changes provider,
# change the tile host here too.
CONTENT_SECURITY_POLICY = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
    "font-src 'self' https://fonts.gstatic.com; "
    "img-src 'self' data: blob: https://tiles.openfreemap.org; "
    "connect-src 'self' https://tiles.openfreemap.org; "
    "worker-src 'self' blob:; "
    "frame-ancestors 'none'; "
    "base-uri 'self'; "
    "form-action 'self'; "
    "object-src 'none'"
)

SECURITY_HEADERS = {
    "Content-Security-Policy": CONTENT_SECURITY_POLICY,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    # The next-stop card asks for the location; nothing else needs sensor access.
    "Permissions-Policy": "geolocation=(self), camera=(), microphone=()",
}


class SecurityHeaders(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        for name, value in SECURITY_HEADERS.items():
            response.headers.setdefault(name, value)
        # Only say "always HTTPS" when this request really came over HTTPS (Traefik tells us).
        if request.headers.get("x-forwarded-proto") == "https" or request.url.scheme == "https":
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000")
        return response
