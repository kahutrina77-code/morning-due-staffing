from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.core.config import Settings

# Only sent in production. The app serves its own scripts, styles and images, and nothing else.
CSP = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data:; "
    "connect-src 'self'; "
    "manifest-src 'self'; "
    "worker-src 'self'; "
    "object-src 'none'; "
    "base-uri 'self'; "
    "form-action 'self'; "
    "frame-ancestors 'none'"
)


def install_security_middleware(app: FastAPI, settings: Settings) -> None:
    # Added first, so it runs inside the header middleware below and its refusals get headers too
    @app.middleware("http")
    async def limit_body_size(request: Request, call_next):
        length = request.headers.get("content-length")
        if length is not None and length.isdigit() and int(length) > settings.max_request_bytes:
            return JSONResponse(status_code=413, content={"detail": "The request is too large."})
        return await call_next(request)

    @app.middleware("http")
    async def add_security_headers(request: Request, call_next):
        response = await call_next(request)
        headers = response.headers
        headers.setdefault("X-Content-Type-Options", "nosniff")
        headers.setdefault("X-Frame-Options", "DENY")
        headers.setdefault("Referrer-Policy", "same-origin")
        if request.url.path.startswith("/api/"):
            headers.setdefault("Cache-Control", "no-store")
        if settings.is_production:
            headers.setdefault("Strict-Transport-Security", "max-age=31536000")
            headers.setdefault("Content-Security-Policy", CSP)
        return response