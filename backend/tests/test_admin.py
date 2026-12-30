"""Mocked unit tests for backend Admin dependency and /api/v1/admin endpoints.

These tests use `httpx2.MockTransport` and do NOT prove live Supabase
connectivity. Live integration testing must be run separately against
`studentos-db-test-clean`.
"""

from collections.abc import Callable
import json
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
ADMIN_ID = "11111111-1111-4111-8111-111111111111"
TARGET_ID = "22222222-2222-4222-8222-222222222222"
DEPT_ID = "33333333-3333-4333-8333-333333333333"
SAMPLE_TOKEN = "mock.admin.jwt.must_never_appear_in_logs"
NOW_ISO = "2026-12-30T10:00:00Z"

AUTH_HEADER = {"Authorization": f"Bearer {SAMPLE_TOKEN}"}

ALL_ENDPOINTS: list[tuple[str, str, dict[str, Any] | None]] = [
    ("GET", "/api/v1/admin/accounts", None),
    ("GET", "/api/v1/admin/departments", None),
    ("PATCH", f"/api/v1/admin/accounts/{TARGET_ID}/status", {"status": "active"}),
    ("PATCH", f"/api/v1/admin/accounts/{TARGET_ID}/role", {"role": "department_head"}),
    ("PUT", f"/api/v1/admin/accounts/{TARGET_ID}/department-head", {"department_id": DEPT_ID}),
    ("DELETE", f"/api/v1/admin/accounts/{TARGET_ID}/department-head", None),
]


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


def _sample_account_row(**overrides: Any) -> dict[str, Any]:
    row: dict[str, Any] = {
        "user_id": TARGET_ID,
        "full_name": "Sample Student",
        "email": "student@example.com",
        "role": "student",
        "status": "pending",
        "department_id": None,
        "department_code": None,
        "department_name": None,
        "created_at": NOW_ISO,
        "updated_at": NOW_ISO,
        "total_count": 1,
    }
    row.update(overrides)
    return row


def _make_client(
    handler: Callable[[httpx2.Request], httpx2.Response],
    *,
    settings: Settings | None = None,
) -> TestClient:
    cfg = settings or _make_settings()
    app = create_app(cfg)
    app.dependency_overrides[get_settings] = lambda: cfg
    app.dependency_overrides[get_http_client] = lambda: httpx2.Client(
        transport=httpx2.MockTransport(handler)
    )
    return TestClient(app)


def _supabase_handler(
    *,
    auth_status: int = 200,
    auth_user_id: str = ADMIN_ID,
    auth_email_confirmed_at: str | None = NOW_ISO,
    caller_role: str = "admin",
    caller_status: str = "active",
    rpc_handler: Callable[[str, dict[str, Any], httpx2.Request], httpx2.Response] | None = None,
    recorded_requests: list[httpx2.Request] | None = None,
) -> Callable[[httpx2.Request], httpx2.Response]:
    def handler(request: httpx2.Request) -> httpx2.Response:
        if recorded_requests is not None:
            recorded_requests.append(request)

        if request.url.path == AUTH_USER_PATH:
            if auth_status != 200:
                return httpx2.Response(auth_status, json={"error": "invalid"})
            payload: dict[str, Any] = {"id": auth_user_id}
            if auth_email_confirmed_at is not None:
                payload["email_confirmed_at"] = auth_email_confirmed_at
            return httpx2.Response(200, json=payload)

        if request.url.path == RPC_ACCESS_STATUS_PATH:
            return httpx2.Response(
                200,
                json=[{"user_id": auth_user_id, "role": caller_role, "status": caller_status}],
            )

        if request.url.path.startswith("/rest/v1/rpc/"):
            rpc_name = request.url.path.removeprefix("/rest/v1/rpc/")
            if rpc_handler is None:
                return httpx2.Response(404, json={"message": "unexpected rpc"})
            body = json.loads(request.content.decode("utf-8")) if request.content else {}
            return rpc_handler(rpc_name, body, request)

        return httpx2.Response(404, json={"error": "unexpected_path"})

    return handler


def _request(client: TestClient, method: str, path: str, body: dict[str, Any] | None = None, headers: dict[str, str] | None = None):
    if body is None:
        return client.request(method, path, headers=headers)
    return client.request(method, path, headers=headers, json=body)


# ---------------------------------------------------------------------------
# Auth & RBAC enforcement across all 6 endpoints
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("method,path,body", ALL_ENDPOINTS)
def test_all_endpoints_reject_missing_token_without_calling_supabase(
    method: str, path: str, body: dict[str, Any] | None
) -> None:
    recorded: list[httpx2.Request] = []
    client = _make_client(_supabase_handler(recorded_requests=recorded))

    response = _request(client, method, path, body)
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "missing_token"
    assert recorded == []


@pytest.mark.parametrize("method,path,body", ALL_ENDPOINTS)
def test_all_endpoints_reject_invalid_token_without_calling_admin_rpc(
    method: str, path: str, body: dict[str, Any] | None
) -> None:
    recorded: list[httpx2.Request] = []
    client = _make_client(_supabase_handler(auth_status=401, recorded_requests=recorded))

    response = _request(client, method, path, body, headers=AUTH_HEADER)
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "invalid_token"
    assert [r.url.path for r in recorded] == [AUTH_USER_PATH]


@pytest.mark.parametrize("method,path,body", ALL_ENDPOINTS)
def test_all_endpoints_reject_unconfirmed_email_without_calling_rpc(
    method: str, path: str, body: dict[str, Any] | None
) -> None:
    recorded: list[httpx2.Request] = []
    client = _make_client(
        _supabase_handler(auth_email_confirmed_at=None, recorded_requests=recorded)
    )

    response = _request(client, method, path, body, headers=AUTH_HEADER)
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "email_not_confirmed"
    assert [r.url.path for r in recorded] == [AUTH_USER_PATH]


@pytest.mark.parametrize(
    "caller_role,caller_status,expected_code",
    [
        ("student", "pending", "account_pending"),
        ("student", "rejected", "account_rejected"),
        ("student", "suspended", "account_suspended"),
        ("admin", "pending", "account_pending"),
        ("admin", "suspended", "account_suspended"),
        ("student", "active", "admin_required"),
        ("department_head", "active", "admin_required"),
    ],
)
@pytest.mark.parametrize("method,path,body", ALL_ENDPOINTS)
def test_all_endpoints_reject_non_active_or_non_admin_callers(
    caller_role: str,
    caller_status: str,
    expected_code: str,
    method: str,
    path: str,
    body: dict[str, Any] | None,
) -> None:
    recorded: list[httpx2.Request] = []
    client = _make_client(
        _supabase_handler(
            caller_role=caller_role,
            caller_status=caller_status,
            recorded_requests=recorded,
        )
    )

    response = _request(client, method, path, body, headers=AUTH_HEADER)
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == expected_code
    assert [r.url.path for r in recorded] == [AUTH_USER_PATH, RPC_ACCESS_STATUS_PATH]


# ---------------------------------------------------------------------------
# Happy paths, JWT forwarding & zero duplicate auth requests
# ---------------------------------------------------------------------------

def test_list_accounts_happy_path_forwards_jwt_and_no_duplicate_auth() -> None:
    recorded: list[httpx2.Request] = []

    def rpc(name: str, body: dict[str, Any], request: httpx2.Request) -> httpx2.Response:
        assert name == "admin_list_accounts"
        assert body == {"p_status": "pending", "p_limit": 20, "p_offset": 0}
        assert request.headers["apikey"] == PUBLISHABLE_KEY
        assert request.headers["authorization"] == f"Bearer {SAMPLE_TOKEN}"
        # Include an unexpected extra field to ensure Pydantic strips it out.
        return httpx2.Response(
            200,
            json=[_sample_account_row(total_count=7, private_note="must-not-leak")],
        )

    client = _make_client(_supabase_handler(rpc_handler=rpc, recorded_requests=recorded))
    response = client.get(
        "/api/v1/admin/accounts?status=pending&limit=20&offset=0",
        headers=AUTH_HEADER,
    )

    assert response.status_code == 200
    data = response.json()
    assert data["total_count"] == 7
    assert data["limit"] == 20
    assert data["offset"] == 0
    assert len(data["items"]) == 1
    assert "private_note" not in data["items"][0]
    assert "total_count" not in data["items"][0]

    # Exactly 1 /auth/v1/user + 1 get_my_access_status + 1 admin_list_accounts
    assert [r.url.path for r in recorded] == [
        AUTH_USER_PATH,
        RPC_ACCESS_STATUS_PATH,
        "/rest/v1/rpc/admin_list_accounts",
    ]


def test_list_accounts_empty_page_zero_offset_no_fallback() -> None:
    recorded: list[httpx2.Request] = []

    def rpc(name: str, body: dict[str, Any], request: httpx2.Request) -> httpx2.Response:
        assert name == "admin_list_accounts"
        return httpx2.Response(200, json=[])

    client = _make_client(_supabase_handler(rpc_handler=rpc, recorded_requests=recorded))
    response = client.get("/api/v1/admin/accounts?limit=50&offset=0", headers=AUTH_HEADER)

    assert response.status_code == 200
    assert response.json() == {"items": [], "total_count": 0, "limit": 50, "offset": 0}
    assert [r.url.path for r in recorded] == [
        AUTH_USER_PATH,
        RPC_ACCESS_STATUS_PATH,
        "/rest/v1/rpc/admin_list_accounts",
    ]


def test_list_accounts_empty_out_of_range_page_uses_fallback_for_total_count() -> None:
    rpc_calls: list[dict[str, Any]] = []

    def rpc(name: str, body: dict[str, Any], request: httpx2.Request) -> httpx2.Response:
        assert name == "admin_list_accounts"
        rpc_calls.append(body)
        if body["p_offset"] > 0:
            return httpx2.Response(200, json=[])
        return httpx2.Response(200, json=[_sample_account_row(total_count=12)])

    client = _make_client(_supabase_handler(rpc_handler=rpc))
    response = client.get(
        "/api/v1/admin/accounts?status=pending&limit=10&offset=100",
        headers=AUTH_HEADER,
    )

    assert response.status_code == 200
    assert response.json() == {"items": [], "total_count": 12, "limit": 10, "offset": 100}
    assert rpc_calls == [
        {"p_status": "pending", "p_limit": 10, "p_offset": 100},
        {"p_status": "pending", "p_limit": 1, "p_offset": 0},
    ]


def test_list_accounts_empty_out_of_range_page_when_dataset_empty() -> None:
    def rpc(name: str, body: dict[str, Any], request: httpx2.Request) -> httpx2.Response:
        return httpx2.Response(200, json=[])

    client = _make_client(_supabase_handler(rpc_handler=rpc))
    response = client.get("/api/v1/admin/accounts?limit=10&offset=50", headers=AUTH_HEADER)

    assert response.status_code == 200
    assert response.json() == {"items": [], "total_count": 0, "limit": 10, "offset": 50}


def test_list_departments_happy_path_forwards_jwt() -> None:
    recorded: list[httpx2.Request] = []

    def rpc(name: str, body: dict[str, Any], request: httpx2.Request) -> httpx2.Response:
        assert name == "admin_list_departments"
        assert body == {"p_include_inactive": True}
        assert request.headers["authorization"] == f"Bearer {SAMPLE_TOKEN}"
        return httpx2.Response(
            200,
            json=[{"department_id": DEPT_ID, "code": "CSE", "name": "Computer Science", "is_active": True}],
        )

    client = _make_client(_supabase_handler(rpc_handler=rpc, recorded_requests=recorded))
    response = client.get("/api/v1/admin/departments?include_inactive=true", headers=AUTH_HEADER)

    assert response.status_code == 200
    assert response.json() == {
        "items": [
            {"department_id": DEPT_ID, "code": "CSE", "name": "Computer Science", "is_active": True}
        ]
    }
    assert [r.url.path for r in recorded] == [
        AUTH_USER_PATH,
        RPC_ACCESS_STATUS_PATH,
        "/rest/v1/rpc/admin_list_departments",
    ]


def test_set_account_status_happy_path() -> None:
    def rpc(name: str, body: dict[str, Any], request: httpx2.Request) -> httpx2.Response:
        assert name == "admin_set_account_status"
        assert body == {"p_target_user_id": TARGET_ID, "p_new_status": "active"}
        assert request.headers["authorization"] == f"Bearer {SAMPLE_TOKEN}"
        return httpx2.Response(200, json=[{"user_id": TARGET_ID, "role": "student", "status": "active"}])

    client = _make_client(_supabase_handler(rpc_handler=rpc))
    response = client.patch(
        f"/api/v1/admin/accounts/{TARGET_ID}/status",
        headers=AUTH_HEADER,
        json={"status": "active"},
    )
    assert response.status_code == 200
    assert response.json() == {"user_id": TARGET_ID, "role": "student", "status": "active"}


def test_set_account_role_happy_path() -> None:
    def rpc(name: str, body: dict[str, Any], request: httpx2.Request) -> httpx2.Response:
        assert name == "admin_set_role"
        assert body == {"p_target_user_id": TARGET_ID, "p_new_role": "department_head"}
        assert request.headers["authorization"] == f"Bearer {SAMPLE_TOKEN}"
        return httpx2.Response(
            200,
            json=[{"user_id": TARGET_ID, "role": "department_head", "status": "active"}],
        )

    client = _make_client(_supabase_handler(rpc_handler=rpc))
    response = client.patch(
        f"/api/v1/admin/accounts/{TARGET_ID}/role",
        headers=AUTH_HEADER,
        json={"role": "department_head"},
    )
    assert response.status_code == 200
    assert response.json() == {"user_id": TARGET_ID, "role": "department_head", "status": "active"}


def test_assign_department_head_happy_path() -> None:
    def rpc(name: str, body: dict[str, Any], request: httpx2.Request) -> httpx2.Response:
        assert name == "admin_assign_head"
        assert body == {"p_target_user_id": TARGET_ID, "p_department_id": DEPT_ID}
        assert request.headers["authorization"] == f"Bearer {SAMPLE_TOKEN}"
        return httpx2.Response(
            200,
            json=[
                {
                    "user_id": TARGET_ID,
                    "role": "department_head",
                    "status": "active",
                    "department_id": DEPT_ID,
                }
            ],
        )

    client = _make_client(_supabase_handler(rpc_handler=rpc))
    response = client.put(
        f"/api/v1/admin/accounts/{TARGET_ID}/department-head",
        headers=AUTH_HEADER,
        json={"department_id": DEPT_ID},
    )
    assert response.status_code == 200
    assert response.json() == {
        "user_id": TARGET_ID,
        "role": "department_head",
        "status": "active",
        "department_id": DEPT_ID,
    }


def test_remove_department_head_happy_path() -> None:
    def rpc(name: str, body: dict[str, Any], request: httpx2.Request) -> httpx2.Response:
        assert name == "admin_remove_head"
        assert body == {"p_target_user_id": TARGET_ID}
        assert request.headers["authorization"] == f"Bearer {SAMPLE_TOKEN}"
        return httpx2.Response(200, json=[{"user_id": TARGET_ID, "role": "student", "status": "active"}])

    client = _make_client(_supabase_handler(rpc_handler=rpc))
    response = client.delete(
        f"/api/v1/admin/accounts/{TARGET_ID}/department-head",
        headers=AUTH_HEADER,
    )
    assert response.status_code == 200
    assert response.json() == {"user_id": TARGET_ID, "role": "student", "status": "active"}


# ---------------------------------------------------------------------------
# Self-modification & input validation
# ---------------------------------------------------------------------------

@pytest.mark.parametrize(
    "method,path,body",
    [
        ("PATCH", f"/api/v1/admin/accounts/{ADMIN_ID}/status", {"status": "suspended"}),
        ("PATCH", f"/api/v1/admin/accounts/{ADMIN_ID.upper()}/role", {"role": "student"}),
        ("PUT", f"/api/v1/admin/accounts/{ADMIN_ID}/department-head", {"department_id": DEPT_ID}),
        ("DELETE", f"/api/v1/admin/accounts/{ADMIN_ID}/department-head", None),
    ],
)
def test_self_modification_blocked_before_rpc(
    method: str, path: str, body: dict[str, Any] | None
) -> None:
    recorded: list[httpx2.Request] = []
    client = _make_client(_supabase_handler(recorded_requests=recorded))

    response = _request(client, method, path, body, headers=AUTH_HEADER)
    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "self_modification_forbidden"
    assert [r.url.path for r in recorded] == [AUTH_USER_PATH, RPC_ACCESS_STATUS_PATH]


@pytest.mark.parametrize(
    "method,path,body",
    [
        ("GET", "/api/v1/admin/accounts?limit=0", None),
        ("GET", "/api/v1/admin/accounts?limit=201", None),
        ("GET", "/api/v1/admin/accounts?offset=-1", None),
        ("GET", "/api/v1/admin/accounts?status=invalid", None),
        ("PATCH", "/api/v1/admin/accounts/not-a-uuid/status", {"status": "active"}),
        ("PATCH", f"/api/v1/admin/accounts/{TARGET_ID}/status", {"status": "deleted"}),
        ("PATCH", f"/api/v1/admin/accounts/{TARGET_ID}/status", {"status": "active", "extra": 1}),
        ("PATCH", f"/api/v1/admin/accounts/{TARGET_ID}/role", {"role": "superadmin"}),
        ("PUT", f"/api/v1/admin/accounts/{TARGET_ID}/department-head", {"department_id": "bad"}),
    ],
)
def test_invalid_inputs_return_422_without_calling_admin_rpc(
    method: str, path: str, body: dict[str, Any] | None
) -> None:
    recorded: list[httpx2.Request] = []
    client = _make_client(_supabase_handler(recorded_requests=recorded))

    response = _request(client, method, path, body, headers=AUTH_HEADER)
    assert response.status_code == 422
    assert not any(
        r.url.path.startswith("/rest/v1/rpc/admin_") for r in recorded
    )


# ---------------------------------------------------------------------------
# Supabase RPC error mapping & malformed responses
# ---------------------------------------------------------------------------

@pytest.mark.parametrize(
    "rpc_status,sqlstate,expected_http,expected_code",
    [
        (401, None, 401, "invalid_token"),
        (403, None, 403, "forbidden"),
        (400, "42501", 403, "forbidden"),
        (400, "22023", 400, "invalid_request"),
        (400, "22P02", 400, "invalid_request"),
        (400, "23503", 400, "invalid_request"),
        (400, "P0001", 409, "conflict"),
        (409, "23505", 409, "conflict"),
        (500, None, 503, "upstream_unavailable"),
    ],
)
def test_rpc_error_mapping_never_leaks_raw_database_message(
    rpc_status: int,
    sqlstate: str | None,
    expected_http: int,
    expected_code: str,
) -> None:
    def rpc(name: str, body: dict[str, Any], request: httpx2.Request) -> httpx2.Response:
        err: dict[str, Any] = {"message": "SECRET_RAW_DB_INTERNAL_ERROR"}
        if sqlstate:
            err["code"] = sqlstate
        return httpx2.Response(rpc_status, json=err)

    client = _make_client(_supabase_handler(rpc_handler=rpc))
    response = client.patch(
        f"/api/v1/admin/accounts/{TARGET_ID}/status",
        headers=AUTH_HEADER,
        json={"status": "active"},
    )
    assert response.status_code == expected_http
    assert response.json()["detail"]["code"] == expected_code
    assert "SECRET_RAW_DB_INTERNAL_ERROR" not in response.text


def test_mutation_zero_rows_returns_404_and_multiple_rows_returns_503() -> None:
    client_empty = _make_client(_supabase_handler(rpc_handler=lambda n, b, r: httpx2.Response(200, json=[])))
    resp_empty = client_empty.patch(
        f"/api/v1/admin/accounts/{TARGET_ID}/status",
        headers=AUTH_HEADER,
        json={"status": "active"},
    )
    assert resp_empty.status_code == 404
    assert resp_empty.json()["detail"]["code"] == "account_not_found"

    two_rows = [
        {"user_id": TARGET_ID, "role": "student", "status": "active"},
        {"user_id": TARGET_ID, "role": "student", "status": "active"},
    ]
    client_multi = _make_client(
        _supabase_handler(rpc_handler=lambda n, b, r: httpx2.Response(200, json=two_rows))
    )
    resp_multi = client_multi.patch(
        f"/api/v1/admin/accounts/{TARGET_ID}/status",
        headers=AUTH_HEADER,
        json={"status": "active"},
    )
    assert resp_multi.status_code == 503
    assert resp_multi.json()["detail"]["code"] == "upstream_unavailable"


@pytest.mark.parametrize(
    "rpc_response",
    [
        httpx2.Response(200, text="{bad-json", headers={"content-type": "application/json"}),
        httpx2.Response(200, json={"not": "a-list"}),
        httpx2.Response(200, json=["not-a-dict"]),
        httpx2.Response(200, json=[_sample_account_row(total_count=True)]),
    ],
)
def test_list_accounts_malformed_rpc_payload_returns_503(rpc_response: httpx2.Response) -> None:
    client = _make_client(_supabase_handler(rpc_handler=lambda n, b, r: rpc_response))
    response = client.get("/api/v1/admin/accounts", headers=AUTH_HEADER)
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "upstream_unavailable"


def test_rpc_network_exceptions_return_503() -> None:
    for exc in (
        httpx2.ConnectError("down"),
        httpx2.ReadTimeout("timeout"),
        httpx2.InvalidURL("bad url"),
    ):
        def rpc(name: str, body: dict[str, Any], request: httpx2.Request, _exc: Exception = exc) -> httpx2.Response:
            raise _exc

        client = _make_client(_supabase_handler(rpc_handler=rpc))
        response = client.get("/api/v1/admin/departments", headers=AUTH_HEADER)
        assert response.status_code == 503
        assert response.json()["detail"]["code"] == "upstream_unavailable"


def test_cors_allows_configured_origin_and_admin_methods() -> None:
    client = _make_client(_supabase_handler())
    preflight = client.options(
        f"/api/v1/admin/accounts/{TARGET_ID}/status",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "PATCH",
            "Access-Control-Request-Headers": "Authorization,Content-Type",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers["access-control-allow-origin"] == "http://localhost:3000"
    allowed_methods = preflight.headers["access-control-allow-methods"]
    for m in ("GET", "PATCH", "PUT", "DELETE"):
        assert m in allowed_methods


def test_no_token_or_key_leakage_in_logs(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.DEBUG)

    # Success path
    client_ok = _make_client(
        _supabase_handler(
            rpc_handler=lambda n, b, r: httpx2.Response(
                200,
                json=[{"user_id": TARGET_ID, "role": "student", "status": "active"}],
            )
        )
    )
    client_ok.patch(
        f"/api/v1/admin/accounts/{TARGET_ID}/status",
        headers=AUTH_HEADER,
        json={"status": "active"},
    )

    # Error path (P0001)
    client_err = _make_client(
        _supabase_handler(
            rpc_handler=lambda n, b, r: httpx2.Response(
                400, json={"code": "P0001", "message": "cannot demote last admin"}
            )
        )
    )
    client_err.patch(
        f"/api/v1/admin/accounts/{TARGET_ID}/role",
        headers=AUTH_HEADER,
        json={"role": "student"},
    )

    combined = "\n".join(record.getMessage() for record in caplog.records)
    assert SAMPLE_TOKEN not in combined
    assert PUBLISHABLE_KEY not in combined
    assert "cannot demote last admin" not in combined
