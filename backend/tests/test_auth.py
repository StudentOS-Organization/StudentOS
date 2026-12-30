"""Mocked unit tests for backend authentication and /api/v1/me.

These tests use `httpx2.MockTransport` and do NOT prove live Supabase
connectivity. Run the manual integration tests against `studentos-db-test-clean`
separately.
"""

from collections.abc import Callable
import logging
from typing import Any

from fastapi.testclient import TestClient
import httpx2
import pytest

from app.core.auth import AUTH_USER_PATH, RPC_ACCESS_STATUS_PATH, get_http_client
from app.core.config import Settings, get_settings
from app.main import create_app

SUPABASE_URL = "https://test-project.supabase.co"
PUBLISHABLE_KEY = "sb_publishable_test_key"
SAMPLE_USER_ID = "11111111-1111-4111-8111-111111111111"
SAMPLE_TOKEN = "mock.access.token.secret_value_should_never_be_logged"


def _make_settings(**overrides: Any) -> Settings:
    defaults: dict[str, Any] = {
        "_env_file": None,
        "app_env": "test",
        "cors_allowed_origins": "http://localhost:3000",
        "supabase_url": SUPABASE_URL,
        "supabase_publishable_key": PUBLISHABLE_KEY,
    }
    defaults.update(overrides)
    return Settings(**defaults)


def _make_client(
    handler: Callable[[httpx2.Request], httpx2.Response],
    *,
    settings: Settings | None = None,
) -> TestClient:
    cfg = settings or _make_settings()
    app = create_app(cfg)

    def _override_settings() -> Settings:
        return cfg

    def _override_http_client() -> httpx2.Client:
        return httpx2.Client(transport=httpx2.MockTransport(handler))

    app.dependency_overrides[get_settings] = _override_settings
    app.dependency_overrides[get_http_client] = _override_http_client
    return TestClient(app)


def _supabase_handler(
    *,
    auth_status: int = 200,
    auth_user_id: Any = SAMPLE_USER_ID,
    auth_email_confirmed_at: Any = "2026-01-01T00:00:00Z",
    rpc_status: int = 200,
    rpc_rows: Any = None,
    recorded_requests: list[httpx2.Request] | None = None,
) -> Callable[[httpx2.Request], httpx2.Response]:
    def handler(request: httpx2.Request) -> httpx2.Response:
        if recorded_requests is not None:
            recorded_requests.append(request)

        if request.url.path == AUTH_USER_PATH:
            if auth_status != 200:
                return httpx2.Response(auth_status, json={"error": "invalid"})
            user_payload: dict[str, Any] = {"id": auth_user_id, "email": "user@example.com"}
            if auth_email_confirmed_at is not None:
                user_payload["email_confirmed_at"] = auth_email_confirmed_at
            return httpx2.Response(200, json=user_payload)

        if request.url.path == RPC_ACCESS_STATUS_PATH:
            if rpc_status != 200:
                return httpx2.Response(rpc_status, json={"message": "error"})
            rows = rpc_rows if rpc_rows is not None else []
            return httpx2.Response(200, json=rows)

        return httpx2.Response(404, json={"error": "unexpected_path"})

    return handler


def test_health_remains_public_without_token_or_supabase_config() -> None:
    cfg = _make_settings(supabase_url="", supabase_publishable_key="")
    client = _make_client(_supabase_handler(), settings=cfg)

    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "studentos-api"}


@pytest.mark.parametrize(
    "bad_url",
    [
        "not-a-url",
        "ftp://test-project.supabase.co",
        "https://",
        "https://user:pass@test-project.supabase.co",
        "https://test-project.supabase.co?apikey=leak",
        "https://test-project.supabase.co#frag",
    ],
)
def test_invalid_supabase_url_rejected_by_settings(bad_url: str) -> None:
    with pytest.raises(ValueError, match="SUPABASE_URL"):
        _make_settings(supabase_url=bad_url)


def test_production_requires_https_supabase_url() -> None:
    with pytest.raises(ValueError, match="HTTPS"):
        _make_settings(app_env="production", supabase_url="http://test-project.supabase.co")


def test_missing_token_returns_401() -> None:
    recorded: list[httpx2.Request] = []
    client = _make_client(_supabase_handler(recorded_requests=recorded))

    response = client.get("/api/v1/me")
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.json()["detail"]["code"] == "missing_token"
    assert recorded == []


def test_malformed_authorization_header_returns_401() -> None:
    client = _make_client(_supabase_handler())

    for header in ("Basic abc123", "Bearer ", "Bearer a b", SAMPLE_TOKEN):
        response = client.get("/api/v1/me", headers={"Authorization": header})
        assert response.status_code == 401
        assert response.json()["detail"]["code"] == "missing_token"


def test_invalid_token_returns_401() -> None:
    client = _make_client(_supabase_handler(auth_status=401))

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.json()["detail"]["code"] == "invalid_token"


def test_invalid_url_exception_handled_safely() -> None:
    def invalid_url_handler(request: httpx2.Request) -> httpx2.Response:
        raise httpx2.InvalidURL("internal bad url detail")

    client = _make_client(invalid_url_handler)
    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "auth_service_unavailable"
    assert "internal bad url" not in response.text


def test_malformed_auth_json_returns_503() -> None:
    def handler(request: httpx2.Request) -> httpx2.Response:
        return httpx2.Response(200, text="{not-json", headers={"content-type": "application/json"})

    client = _make_client(handler)
    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "auth_service_unavailable"


@pytest.mark.parametrize("bad_id", [None, "", "   ", 123, ["id"], {"id": "x"}])
def test_missing_or_invalid_auth_user_id_returns_401(bad_id: Any) -> None:
    client = _make_client(_supabase_handler(auth_user_id=bad_id))

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "invalid_token"


def test_valid_active_admin_returns_200_and_forwards_token() -> None:
    recorded: list[httpx2.Request] = []
    handler = _supabase_handler(
        rpc_rows=[{"user_id": SAMPLE_USER_ID, "role": "admin", "status": "active"}],
        recorded_requests=recorded,
    )
    client = _make_client(handler)

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 200
    assert response.json() == {
        "user_id": SAMPLE_USER_ID,
        "role": "admin",
        "status": "active",
    }

    assert len(recorded) == 2
    assert recorded[0].method == "GET"
    assert recorded[0].url.path == AUTH_USER_PATH
    assert recorded[0].headers["apikey"] == PUBLISHABLE_KEY
    assert recorded[0].headers["authorization"] == f"Bearer {SAMPLE_TOKEN}"

    assert recorded[1].method == "POST"
    assert recorded[1].url.path == RPC_ACCESS_STATUS_PATH
    assert recorded[1].headers["apikey"] == PUBLISHABLE_KEY
    assert recorded[1].headers["authorization"] == f"Bearer {SAMPLE_TOKEN}"


def test_valid_active_student_returns_200() -> None:
    handler = _supabase_handler(
        rpc_rows=[{"user_id": SAMPLE_USER_ID, "role": "student", "status": "active"}],
    )
    client = _make_client(handler)

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 200
    assert response.json() == {
        "user_id": SAMPLE_USER_ID,
        "role": "student",
        "status": "active",
    }


def test_pending_student_returns_403() -> None:
    handler = _supabase_handler(
        rpc_rows=[{"user_id": SAMPLE_USER_ID, "role": "student", "status": "pending"}],
    )
    client = _make_client(handler)

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "account_pending"


def test_rejected_student_returns_403() -> None:
    handler = _supabase_handler(
        rpc_rows=[{"user_id": SAMPLE_USER_ID, "role": "student", "status": "rejected"}],
    )
    client = _make_client(handler)

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "account_rejected"


def test_suspended_account_returns_403() -> None:
    handler = _supabase_handler(
        rpc_rows=[{"user_id": SAMPLE_USER_ID, "role": "student", "status": "suspended"}],
    )
    client = _make_client(handler)

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "account_suspended"


def test_rpc_http_403_returns_503_not_invalid_token() -> None:
    client = _make_client(_supabase_handler(rpc_status=403))

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "auth_service_unavailable"


def test_rpc_http_500_returns_503() -> None:
    client = _make_client(_supabase_handler(rpc_status=500))

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "auth_service_unavailable"


def test_malformed_rpc_json_returns_503() -> None:
    def handler(request: httpx2.Request) -> httpx2.Response:
        if request.url.path == AUTH_USER_PATH:
            return httpx2.Response(
                200,
                json={"id": SAMPLE_USER_ID, "email_confirmed_at": "2026-01-01T00:00:00Z"},
            )
        return httpx2.Response(200, text="{bad-json", headers={"content-type": "application/json"})

    client = _make_client(handler)
    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "auth_service_unavailable"


def test_rpc_returns_dict_instead_of_list_returns_503() -> None:
    handler = _supabase_handler(
        rpc_rows={"user_id": SAMPLE_USER_ID, "role": "admin", "status": "active"},
    )
    client = _make_client(handler)

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "auth_service_unavailable"


def test_missing_profile_row_returns_403() -> None:
    client = _make_client(_supabase_handler(rpc_rows=[]))

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "profile_not_found"


def test_multiple_rpc_rows_returns_503() -> None:
    handler = _supabase_handler(
        rpc_rows=[
            {"user_id": SAMPLE_USER_ID, "role": "student", "status": "active"},
            {"user_id": SAMPLE_USER_ID, "role": "admin", "status": "active"},
        ],
    )
    client = _make_client(handler)

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "auth_service_unavailable"


def test_non_dict_rpc_row_returns_503() -> None:
    client = _make_client(_supabase_handler(rpc_rows=["not-a-dict"]))

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "auth_service_unavailable"


def test_missing_rpc_user_id_returns_403() -> None:
    handler = _supabase_handler(rpc_rows=[{"role": "admin", "status": "active"}])
    client = _make_client(handler)

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "profile_not_found"


@pytest.mark.parametrize("bad_user_id", [123, ["id"], {"id": SAMPLE_USER_ID}, None, "   "])
def test_invalid_rpc_user_id_type_returns_403(bad_user_id: Any) -> None:
    handler = _supabase_handler(
        rpc_rows=[{"user_id": bad_user_id, "role": "admin", "status": "active"}],
    )
    client = _make_client(handler)

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "profile_not_found"


def test_profile_user_id_mismatch_returns_403() -> None:
    handler = _supabase_handler(
        rpc_rows=[{"user_id": "22222222-2222-4222-8222-222222222222", "role": "admin", "status": "active"}],
    )
    client = _make_client(handler)

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "profile_not_found"


@pytest.mark.parametrize("bad_role", [["admin"], {"role": "admin"}, 123, None])
def test_non_string_role_returns_403(bad_role: Any) -> None:
    handler = _supabase_handler(
        rpc_rows=[{"user_id": SAMPLE_USER_ID, "role": bad_role, "status": "active"}],
    )
    client = _make_client(handler)

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "access_denied"


@pytest.mark.parametrize("bad_status", [["active"], {"status": "active"}, 123, None])
def test_non_string_status_returns_403(bad_status: Any) -> None:
    handler = _supabase_handler(
        rpc_rows=[{"user_id": SAMPLE_USER_ID, "role": "student", "status": bad_status}],
    )
    client = _make_client(handler)

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "access_denied"


def test_unknown_role_and_status_return_403() -> None:
    handler_role = _supabase_handler(
        rpc_rows=[{"user_id": SAMPLE_USER_ID, "role": "superadmin", "status": "active"}],
    )
    assert (
        _make_client(handler_role)
        .get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
        .json()["detail"]["code"]
        == "access_denied"
    )

    handler_status = _supabase_handler(
        rpc_rows=[{"user_id": SAMPLE_USER_ID, "role": "student", "status": "archived"}],
    )
    assert (
        _make_client(handler_status)
        .get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
        .json()["detail"]["code"]
        == "access_denied"
    )


def test_auth_service_timeout_returns_503() -> None:
    def failing_handler(request: httpx2.Request) -> httpx2.Response:
        raise httpx2.ReadTimeout("timeout", request=request)

    client = _make_client(failing_handler)
    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "auth_service_unavailable"


def test_connection_error_returns_503() -> None:
    def failing_handler(request: httpx2.Request) -> httpx2.Response:
        raise httpx2.ConnectError("connection refused", request=request)

    client = _make_client(failing_handler)
    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "auth_service_unavailable"
    assert "connection refused" not in response.text


def test_unconfigured_supabase_returns_503_for_protected_route() -> None:
    cfg = _make_settings(supabase_url="", supabase_publishable_key="")
    client = _make_client(_supabase_handler(), settings=cfg)

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "auth_not_configured"


@pytest.mark.parametrize("bad_confirmed", [None, "", "   ", 123, ["2026-01-01"], {"at": "now"}])
def test_unconfirmed_or_invalid_email_confirmed_at_returns_403_before_rpc(bad_confirmed: Any) -> None:
    recorded: list[httpx2.Request] = []
    client = _make_client(
        _supabase_handler(
            auth_email_confirmed_at=bad_confirmed,
            rpc_rows=[{"user_id": SAMPLE_USER_ID, "role": "admin", "status": "active"}],
            recorded_requests=recorded,
        )
    )

    response = client.get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "email_not_confirmed"
    # Must fail closed before calling the profile RPC.
    assert [req.url.path for req in recorded] == [AUTH_USER_PATH]


def test_no_token_or_key_leakage_in_logs(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.DEBUG)

    # Exercise both success and failure paths.
    _make_client(
        _supabase_handler(rpc_rows=[{"user_id": SAMPLE_USER_ID, "role": "admin", "status": "active"}])
    ).get("/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"})

    _make_client(_supabase_handler(rpc_status=403)).get(
        "/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"}
    )

    _make_client(_supabase_handler(rpc_rows=[{"user_id": SAMPLE_USER_ID, "role": ["x"], "status": "active"}])).get(
        "/api/v1/me", headers={"Authorization": f"Bearer {SAMPLE_TOKEN}"}
    )

    combined = "\n".join(record.getMessage() for record in caplog.records)
    assert SAMPLE_TOKEN not in combined
    assert PUBLISHABLE_KEY not in combined
