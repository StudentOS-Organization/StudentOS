from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app

ORIGIN = "http://localhost:3000"
client = TestClient(create_app(Settings(_env_file=None, app_env="test", cors_allowed_origins=ORIGIN)))


def test_health_returns_ok() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "studentos-api"}


def test_cors_allows_only_configured_origin() -> None:
    allowed = client.get("/health", headers={"Origin": ORIGIN})
    other = client.get("/health", headers={"Origin": "http://evil.example"})
    assert allowed.headers["access-control-allow-origin"] == ORIGIN
    assert "access-control-allow-origin" not in other.headers
