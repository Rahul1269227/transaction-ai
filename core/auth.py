"""
API access control.

Every request needs a key unless its path is public, so a new endpoint is
private by default. Keys come from the environment:

- TXN_API_KEY      everyday actions (the dashboard uses this one)
- TXN_ADMIN_KEY    everything, including training and model reload
- TXN_METRICS_KEY  reading /metrics only (for Prometheus)

Send a key as "X-API-Key: <key>" or "Authorization: Bearer <key>".
A key that is missing or too short counts as unset and never matches.
"""

import hmac
import logging
import os
from typing import Optional

from fastapi import HTTPException, Request, Security, status
from fastapi.security import APIKeyHeader
from starlette.datastructures import Headers
from starlette.responses import JSONResponse

logger = logging.getLogger(__name__)

MIN_KEY_LENGTH = 32
PUBLIC_PATHS = frozenset({"/", "/health"})
DOCS_PATHS = frozenset({"/docs", "/redoc", "/openapi.json"})
METRICS_PATH = "/metrics"

# Only declares the header, so the API docs show an "Authorize" button
api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def _configured_key(name: str) -> Optional[str]:
    value = os.getenv(name, "").strip()
    return value if len(value) >= MIN_KEY_LENGTH else None


def role_for_key(given: Optional[str]) -> Optional[str]:
    """Return "admin", "app", "metrics", or None for a wrong or missing key."""
    if not given:
        return None
    for role, name in (
        ("admin", "TXN_ADMIN_KEY"),
        ("app", "TXN_API_KEY"),
        ("metrics", "TXN_METRICS_KEY"),
    ):
        expected = _configured_key(name)
        if expected and hmac.compare_digest(given.encode(), expected.encode()):
            return role
    return None


def _given_key(headers: Headers) -> Optional[str]:
    key = headers.get("x-api-key")
    if key:
        return key
    scheme, _, token = headers.get("authorization", "").partition(" ")
    return token.strip() if scheme.lower() == "bearer" else None


class APIKeyMiddleware:
    """Refuse requests without a valid key before their body is read."""

    def __init__(self, app, docs_public: bool = False):
        self.app = app
        self.public_paths = PUBLIC_PATHS | (DOCS_PATHS if docs_public else frozenset())
        for name in ("TXN_API_KEY", "TXN_ADMIN_KEY", "TXN_METRICS_KEY"):
            if os.getenv(name) and not _configured_key(name):
                logger.error("%s is ignored: use at least %d characters", name, MIN_KEY_LENGTH)

    async def __call__(self, scope, receive, send):
        if scope["type"] not in ("http", "websocket"):
            return await self.app(scope, receive, send)

        path = scope["path"]
        role = role_for_key(_given_key(Headers(scope=scope)))
        scope.setdefault("state", {})["api_role"] = role

        if scope["type"] == "http" and path in self.public_paths:
            return await self.app(scope, receive, send)
        if role in ("app", "admin") or (role == "metrics" and path == METRICS_PATH):
            return await self.app(scope, receive, send)

        if scope["type"] == "websocket":
            return await send({"type": "websocket.close", "code": 1008})

        if not (_configured_key("TXN_API_KEY") or _configured_key("TXN_ADMIN_KEY")):
            code, message = 503, "API keys are not set up. Set TXN_API_KEY on the server."
        else:
            code, message = 401, "Invalid or missing API key"
        response = JSONResponse(
            {"error": "HTTPException", "message": message, "details": None},
            status_code=code,
            headers={"WWW-Authenticate": "Bearer"} if code == 401 else None,
        )
        await response(scope, receive, send)


def require_admin(request: Request, _: Optional[str] = Security(api_key_header)) -> None:
    """Dependency for training and model actions."""
    if getattr(request.state, "api_role", None) != "admin":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This action needs the admin key")
