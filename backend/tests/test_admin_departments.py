"""Mocked unit tests for backend Admin Department overview and status endpoints.

Uses `httpx2.MockTransport`; does NOT prove live Supabase connectivity.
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
HEAD_1_ID = "22222222-2222-4222-8222-222222222222"
HEAD_2_ID = "33333333-3333-4333-8333-333333333333"
DEPT_ID = "44444444-4444-4444-8444-444444444444"
DEPT_2_ID = "55555555-5555-4555-8555-555555555555"
SAMPLE_TOKEN = "mock.admin.jwt.dept_tests_never_log"
NOW_ISO = "2026-12-30T10:00:00Z"

AUTH_HEADER = {"Authorization": f"Bearer {SAMPLE_TOKEN}"}

DEPT_ENDPOINTS: list[tuple[str, str, dict[str, Any] | None]] = [
    ("GET", "/api/v1/admin/departments/overview", None),
    ("PATCH", f"/api/v1/admin/departments/{DEPT_ID}/status", {"is_active": False}),
]


def _make_settings() -> Settings:
    return Settings(
        _env_file=None,
        app_env="test",
        cors_allowed_origins="http://localhost:3000",
        supabase_url=SUPABASE_URL,
        supabase_publishable_key=PUBLISHABLE_KEY,
    )


def _make_client(handler: Callable[[httpx2.Request], httpx2.Response]) -> TestClient:
    cfg = _make_settings()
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


def _request(
    client: TestClient,
    method: str,
    path: str,
    body: dict[str, Any] | None = None,
    headers: dict[str, str] | None = None,
):
    if body is None:
        return client.request(method, path, headers=headers)
    return client.request(method, path, headers=headers, json=body)


# ---------------------------------------------------------------------------
# Auth & RBAC enforcement
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("method,path,body", DEPT_ENDPOINTS)
def test_dept_endpoints_reject_missing_token(
    method: str, path: str, body: dict[str, Any] | None
) -> None:
    recorded: list[httpx2.Request] = []
    client = _make_client(_supabase_handler(recorded_requests=recorded))
    response = _request(client, method, path, body)
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "missing_token"
    assert recorded == []


@pytest.mark.parametrize("method,path,body", DEPT_ENDPOINTS)
def test_dept_endpoints_reject_invalid_token(
    method: str, path: str, body: dict[str, Any] | None
) -> None:
    recorded: list[httpx2.Request] = []
    client = _make_client(_supabase_handler(auth_status=401, recorded_requests=recorded))
    response = _request(client, method, path, body, headers=AUTH_HEADER)
    assert response.status_code == 401
    assert response.json()["detail"]["code"] == "invalid_token"
    assert [r.url.path for r in recorded] == [AUTH_USER_PATH]


@pytest.mark.parametrize("method,path,body", DEPT_ENDPOINTS)
def test_dept_endpoints_reject_unconfirmed_email(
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
        ("student", "active", "admin_required"),
        ("department_head", "active", "admin_required"),
        ("admin", "pending", "account_pending"),
        ("admin", "suspended", "account_suspended"),
    ],
)
@pytest.mark.parametrize("method,path,body", DEPT_ENDPOINTS)
def test_dept_endpoints_reject_non_active_admin(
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
# GET /api/v1/admin/departments/overview
# ---------------------------------------------------------------------------

def test_overview_empty_and_populated_heads_and_jwt_forwarding() -> None:
    recorded: list[httpx2.Request] = []

    def rpc(name: str, body: dict[str, Any], request: httpx2.Request) -> httpx2.Response:
        assert name == "admin_list_departments_overview"
        assert body == {"p_include_inactive": True}
        assert request.headers["apikey"] == PUBLISHABLE_KEY
        assert request.headers["authorization"] == f"Bearer {SAMPLE_TOKEN}"
        return httpx2.Response(
            200,
            json=[
                {
                    "department_id": DEPT_ID,
                    "code": "CSE",
                    "name": "Computer Science",
                    "is_active": True,
                    "max_heads": 2,
                    "occupied_slots": 2,
                    "available_slots": 0,
                    "heads": [
                        {
                            "user_id": HEAD_1_ID,
                            "full_name": "Head One",
                            "email": "h1@example.com",
                            "slot": 1,
                            "assigned_at": NOW_ISO,
                            "extra_secret": "must-strip",
                        },
                        {
                            "user_id": HEAD_2_ID,
                            "full_name": "Head Two",
                            "email": "h2@example.com",
                            "slot": 2,
                            "assigned_at": NOW_ISO,
                        },
                    ],
                    "internal_flag": "must-strip",
                },
                {
                    "department_id": DEPT_2_ID,
                    "code": "ECE",
                    "name": "Electronics",
                    "is_active": False,
                    "max_heads": 2,
                    "occupied_slots": 0,
                    "available_slots": 2,
                    "heads": [],
                },
            ],
        )

    client = _make_client(_supabase_handler(rpc_handler=rpc, recorded_requests=recorded))
    response = client.get("/api/v1/admin/departments/overview", headers=AUTH_HEADER)

    assert response.status_code == 200
    data = response.json()
    assert len(data["items"]) == 2

    cse = data["items"][0]
    assert cse["code"] == "CSE"
    assert cse["occupied_slots"] == 2
    assert cse["available_slots"] == 0
    assert "internal_flag" not in cse
    assert len(cse["heads"]) == 2
    assert "extra_secret" not in cse["heads"][0]

    ece = data["items"][1]
    assert ece["is_active"] is False
    assert ece["occupied_slots"] == 0
    assert ece["available_slots"] == 2
    assert ece["heads"] == []

    assert [r.url.path for r in recorded] == [
        AUTH_USER_PATH,
        RPC_ACCESS_STATUS_PATH,
        "/rest/v1/rpc/admin_list_departments_overview",
    ]


@pytest.mark.parametrize("param,expected", [("false", False), ("true", True)])
def test_overview_forwards_include_inactive_param(param: str, expected: bool) -> None:
    def rpc(name: str, body: dict[str, Any], request: httpx2.Request) -> httpx2.Response:
        assert name == "admin_list_departments_overview"
        assert body == {"p_include_inactive": expected}
        return httpx2.Response(200, json=[])

    client = _make_client(_supabase_handler(rpc_handler=rpc))
    response = client.get(
        f"/api/v1/admin/departments/overview?include_inactive={param}",
        headers=AUTH_HEADER,
    )
    assert response.status_code == 200
    assert response.json() == {"items": []}


def test_overview_inconsistent_slot_counts_return_503() -> None:
    def rpc(name: str, body: dict[str, Any], request: httpx2.Request) -> httpx2.Response:
        return httpx2.Response(
            200,
            json=[
                {
                    "department_id": DEPT_ID,
                    "code": "CSE",
                    "name": "Computer Science",
                    "is_active": True,
                    "max_heads": 2,
                    "occupied_slots": 1,  # mismatch with empty heads
                    "available_slots": 1,
                    "heads": [],
                }
            ],
        )

    client = _make_client(_supabase_handler(rpc_handler=rpc))
    response = client.get("/api/v1/admin/departments/overview", headers=AUTH_HEADER)
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "upstream_unavailable"


# ---------------------------------------------------------------------------
# PATCH /api/v1/admin/departments/{department_id}/status
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("is_active", [False, True])
def test_set_department_status_activate_deactivate_and_idempotent(is_active: bool) -> None:
    recorded: list[httpx2.Request] = []

    def rpc(name: str, body: dict[str, Any], request: httpx2.Request) -> httpx2.Response:
        assert name == "admin_set_department_status"
        assert body == {"p_department_id": DEPT_ID, "p_is_active": is_active}
        assert request.headers["apikey"] == PUBLISHABLE_KEY
        assert request.headers["authorization"] == f"Bearer {SAMPLE_TOKEN}"
        return httpx2.Response(
            200,
            json=[
                {
                    "department_id": DEPT_ID,
                    "code": "CSE",
                    "name": "Computer Science",
                    "is_active": is_active,
                }
            ],
        )

    client = _make_client(_supabase_handler(rpc_handler=rpc, recorded_requests=recorded))
    # Call twice to simulate idempotent repeat update.
    for _ in range(2):
        response = client.patch(
            f"/api/v1/admin/departments/{DEPT_ID}/status",
            headers=AUTH_HEADER,
            json={"is_active": is_active},
        )
        assert response.status_code == 200
        assert response.json() == {
            "department_id": DEPT_ID,
            "code": "CSE",
            "name": "Computer Science",
            "is_active": is_active,
        }


@pytest.mark.parametrize(
    "sqlstate,expected_http,expected_code",
    [
        ("P0002", 404, "department_not_found"),
        ("P0001", 409, "department_status_conflict"),
        ("22023", 422, "invalid_department_status"),
    ],
)
def test_set_department_status_endpoint_specific_sqlstate_mappings(
    sqlstate: str, expected_http: int, expected_code: str
) -> None:
    def rpc(name: str, body: dict[str, Any], request: httpx2.Request) -> httpx2.Response:
        return httpx2.Response(
            400,
            json={"code": sqlstate, "message": "RAW_INTERNAL_POSTGRES_DETAIL"},
        )

    client = _make_client(_supabase_handler(rpc_handler=rpc))
    response = client.patch(
        f"/api/v1/admin/departments/{DEPT_ID}/status",
        headers=AUTH_HEADER,
        json={"is_active": False},
    )
    assert response.status_code == expected_http
    assert response.json()["detail"]["code"] == expected_code
    assert "RAW_INTERNAL_POSTGRES_DETAIL" not in response.text


def test_set_department_status_zero_rows_returns_department_not_found() -> None:
    client = _make_client(_supabase_handler(rpc_handler=lambda n, b, r: httpx2.Response(200, json=[])))
    response = client.patch(
        f"/api/v1/admin/departments/{DEPT_ID}/status",
        headers=AUTH_HEADER,
        json={"is_active": False},
    )
    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "department_not_found"


@pytest.mark.parametrize(
    "path,body",
    [
        ("/api/v1/admin/departments/not-a-uuid/status", {"is_active": False}),
        (f"/api/v1/admin/departments/{DEPT_ID}/status", {"is_active": False, "extra": 1}),
        (f"/api/v1/admin/departments/{DEPT_ID}/status", {}),
        (f"/api/v1/admin/departments/{DEPT_ID}/status", {"is_active": "maybe"}),
    ],
)
def test_set_department_status_rejects_malformed_inputs(path: str, body: dict[str, Any]) -> None:
    recorded: list[httpx2.Request] = []
    client = _make_client(_supabase_handler(recorded_requests=recorded))
    response = client.patch(path, headers=AUTH_HEADER, json=body)
    assert response.status_code == 422
    assert not any(r.url.path.startswith("/rest/v1/rpc/admin_") for r in recorded)


def test_dept_endpoints_handle_upstream_and_network_failures() -> None:
    for exc in (
        httpx2.ConnectError("connection refused"),
        httpx2.ReadTimeout("timeout"),
        httpx2.InvalidURL("bad url"),
    ):
        def failing(name: str, body: dict[str, Any], request: httpx2.Request, _exc: Exception = exc) -> httpx2.Response:
            raise _exc

        client = _make_client(_supabase_handler(rpc_handler=failing))
        resp_get = client.get("/api/v1/admin/departments/overview", headers=AUTH_HEADER)
        resp_patch = client.patch(
            f"/api/v1/admin/departments/{DEPT_ID}/status",
            headers=AUTH_HEADER,
            json={"is_active": False},
        )
        assert resp_get.status_code == 503
        assert resp_patch.status_code == 503
        assert "connection refused" not in resp_get.text
        assert "bad url" not in resp_patch.text


def test_existing_departments_list_endpoint_remains_unchanged() -> None:
    def rpc(name: str, body: dict[str, Any], request: httpx2.Request) -> httpx2.Response:
        assert name == "admin_list_departments"
        assert body == {"p_include_inactive": False}
        return httpx2.Response(
            200,
            json=[
                {
                    "department_id": DEPT_ID,
                    "code": "CSE",
                    "name": "Computer Science",
                    "is_active": True,
                }
            ],
        )

    client = _make_client(_supabase_handler(rpc_handler=rpc))
    response = client.get("/api/v1/admin/departments?include_inactive=false", headers=AUTH_HEADER)
    assert response.status_code == 200
    assert response.json() == {
        "items": [
            {
                "department_id": DEPT_ID,
                "code": "CSE",
                "name": "Computer Science",
                "is_active": True,
            }
        ]
    }


def test_dept_endpoints_do_not_leak_tokens_or_keys_in_logs(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.DEBUG)

    client = _make_client(
        _supabase_handler(
            rpc_handler=lambda n, b, r: httpx2.Response(
                400, json={"code": "P0001", "message": "SECRET_DEPT_ERR"}
            )
        )
    )
    client.patch(
        f"/api/v1/admin/departments/{DEPT_ID}/status",
        headers=AUTH_HEADER,
        json={"is_active": False},
    )

    combined = "\n".join(record.getMessage() for record in caplog.records)
    assert SAMPLE_TOKEN not in combined
    assert PUBLISHABLE_KEY not in combined
    assert "SECRET_DEPT_ERR" not in combined
