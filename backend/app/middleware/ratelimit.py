from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from ..services import ratelimit


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Per-IP request throttling middleware using the shared rate limiter."""

    async def dispatch(self, request: Request, call_next):
        if request.url.path == "/health":
            return await call_next(request)
        ip = request.client.host if request.client else "unknown"
        if request.url.path.startswith("/api/v1/auth"):
            bucket, limit = f"mw:auth:{ip}", 60
        elif request.url.path.startswith("/api/v1/disputes"):
            bucket, limit = f"mw:disputes:{ip}", 60
        else:
            bucket, limit = f"mw:api:{ip}", 180
        try:
            ratelimit.check(bucket, limit, 60)
        except HTTPException as exc:
            return JSONResponse({"detail": exc.detail}, status_code=exc.status_code)
        return await call_next(request)
