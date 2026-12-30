"""API key checks: which key opens which path."""
import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from core.auth import APIKeyMiddleware, require_admin

KEYS = {"app": "a" * 32, "admin": "b" * 32, "metrics": "c" * 32}
ENV = {"app": "TXN_API_KEY", "admin": "TXN_ADMIN_KEY", "metrics": "TXN_METRICS_KEY"}


@pytest.fixture
def client(monkeypatch):
    for role, name in ENV.items():
        monkeypatch.setenv(name, KEYS[role])

    app = FastAPI()
    app.add_middleware(APIKeyMiddleware)
    for path in ("/", "/health", "/new-endpoint", "/metrics"):
        app.get(path)(lambda: "ok")
    app.post("/train", dependencies=[Depends(require_admin)])(lambda: "ok")
    return TestClient(app)


@pytest.mark.parametrize(
    "role, expected",
    [
        (None, {"/": 200, "/health": 200, "/new-endpoint": 401, "/metrics": 401, "/train": 401}),
        ("wrong", {"/": 200, "/health": 200, "/new-endpoint": 401, "/metrics": 401, "/train": 401}),
        ("metrics", {"/health": 200, "/new-endpoint": 401, "/metrics": 200, "/train": 401}),
        ("app", {"/health": 200, "/new-endpoint": 200, "/metrics": 200, "/train": 403}),
        ("admin", {"/health": 200, "/new-endpoint": 200, "/metrics": 200, "/train": 200}),
    ],
)
def test_each_key_opens_only_its_paths(client, role, expected):
    key = KEYS.get(role, "wrong" * 8) if role else None
    for headers in ({"X-API-Key": key}, {"Authorization": f"Bearer {key}"}) if key else ({},):
        for path, status in expected.items():
            method = "POST" if path == "/train" else "GET"
            assert client.request(method, path, headers=headers).status_code == status, path


def test_missing_or_short_keys_never_match(client, monkeypatch):
    monkeypatch.setenv("TXN_API_KEY", "short")
    assert client.get("/new-endpoint", headers={"X-API-Key": "short"}).status_code == 401
    for name in ENV.values():
        monkeypatch.delenv(name, raising=False)
    assert client.get("/new-endpoint").status_code == 503
    assert client.get("/health").status_code == 200
