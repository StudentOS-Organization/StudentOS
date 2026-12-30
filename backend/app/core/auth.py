"""Supabase access-token verification and least-privilege profile lookup.

Security guarantees:
- Validates tokens authoritatively with Supabase Auth (`GET /auth/v1/user`);
  never decodes JWTs without verification.
- Looks up role and account status via the `public.get_my_access_status()` RPC
  forwarding the same user Bearer token (no service-role/secret key).
- Fails closed on every malformed, unexpected, or permission error.
- Never exposes internal exception details to clients.
- Never logs access tokens, refresh tokens, passwords, API keys, or upstream payloads.
"""

from collections.abc import Generator
from dataclasses import dataclass, field
import logging
from typing import Annotated, Literal

from fastapi import Depends, Header, HTTPException, status
import httpx2
from pydantic import BaseModel

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)

Role = Literal["student", "department_head", "admin"]
AccountStatus = Literal["pending", "active", "rejected", "suspended"]

VALID_ROLES: frozenset[str] = frozenset({"student", "department_head", "admin"})
VALID_STATUSES: frozenset[str] = frozenset({"pending", "active", "rejected", "suspended"})

RPC_ACCESS_STATUS_PATH = "/rest/v1/rpc/get_my_access_status"
AUTH_USER_PATH = "/auth/v1/user"


class AuthenticatedUser(BaseModel):
    user_id: str
    role: Role
    status: AccountStatus


@dataclass(frozen=True)
class AdminContext:
    """Verified active Admin identity plus the forwarded Bearer JWT."""

    user: AuthenticatedUser
    access_token: str = field(repr=False)


def _auth_error(http_status: int, code: str, message: str, *, www_authenticate: bool = False) -> HTTPException:
    headers = {"WWW-Authenticate": "Bearer"} if www_authenticate else None
    return HTTPException(
        status_code=http_status,
        detail={"code": code, "message": message},
        headers=headers,
    )


def get_http_client(
    settings: Annotated[Settings, Depends(get_settings)],
) -> Generator[httpx2.Client, None, None]:
    """Provide a bounded-timeout HTTP client. Override in unit tests."""
    with httpx2.Client(timeout=settings.supabase_timeout_seconds) as client:
        yield client


def extract_bearer_token(authorization: str | None) -> str:
    """Parse an `Authorization: Bearer <token>` header strictly."""
    if not authorization:
        raise _auth_error(
            status.HTTP_401_UNAUTHORIZED,
            "missing_token",
            "Authentication required.",
            www_authenticate=True,
        )

    scheme, _, token = authorization.strip().partition(" ")
    token = token.strip()
    if scheme.lower() != "bearer" or not token or " " in token:
        raise _auth_error(
            status.HTTP_401_UNAUTHORIZED,
            "missing_token",
            "Authorization header must use Bearer token format.",
            www_authenticate=True,
        )
    return token


def supabase_headers(settings: Settings, token: str) -> dict[str, str]:
    """Build least-privilege Supabase headers using the publishable key and user JWT."""
    return {
        "apikey": settings.supabase_publishable_key.strip(),
        "Authorization": f"Bearer {token}",
        "Accept": "application/json",
    }


def _supabase_headers(settings: Settings, token: str) -> dict[str, str]:
    return supabase_headers(settings, token)


def _verify_access_token(token: str, settings: Settings, client: httpx2.Client) -> str:
    """Validate the Bearer token against Supabase Auth `/auth/v1/user`."""
    url = f"{settings.supabase_base_url}{AUTH_USER_PATH}"
    try:
        response = client.get(url, headers=_supabase_headers(settings, token))
    except (httpx2.HTTPError, httpx2.InvalidURL):
        logger.warning("Supabase Auth user verification request failed.")
        raise _auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "auth_service_unavailable",
            "Authentication service is temporarily unavailable.",
        )

    if response.status_code in (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN):
        raise _auth_error(
            status.HTTP_401_UNAUTHORIZED,
            "invalid_token",
            "Invalid or expired access token.",
            www_authenticate=True,
        )

    if response.status_code != status.HTTP_200_OK:
        logger.warning("Supabase Auth user verification returned unexpected status %s.", response.status_code)
        raise _auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "auth_service_unavailable",
            "Authentication service is temporarily unavailable.",
        )

    try:
        payload = response.json()
    except ValueError:
        logger.warning("Supabase Auth user verification returned invalid JSON.")
        raise _auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "auth_service_unavailable",
            "Authentication service is temporarily unavailable.",
        )

    if not isinstance(payload, dict):
        logger.warning("Supabase Auth user verification returned non-object payload.")
        raise _auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "auth_service_unavailable",
            "Authentication service is temporarily unavailable.",
        )

    user_id = payload.get("id")
    if not isinstance(user_id, str) or not user_id.strip():
        raise _auth_error(
            status.HTTP_401_UNAUTHORIZED,
            "invalid_token",
            "Invalid or expired access token.",
            www_authenticate=True,
        )

    email_confirmed_at = payload.get("email_confirmed_at")
    if not isinstance(email_confirmed_at, str) or not email_confirmed_at.strip():
        raise _auth_error(
            status.HTTP_403_FORBIDDEN,
            "email_not_confirmed",
            "Please confirm your email address before continuing.",
        )

    return user_id.strip()


def _fetch_access_status(
    token: str,
    verified_user_id: str,
    settings: Settings,
    client: httpx2.Client,
) -> AuthenticatedUser:
    """Fetch the caller's role and status via `public.get_my_access_status()`."""
    url = f"{settings.supabase_base_url}{RPC_ACCESS_STATUS_PATH}"
    headers = _supabase_headers(settings, token)
    headers["Content-Type"] = "application/json"

    try:
        response = client.post(url, headers=headers, json={})
    except (httpx2.HTTPError, httpx2.InvalidURL):
        logger.warning("Supabase access status RPC request failed.")
        raise _auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "auth_service_unavailable",
            "Authentication service is temporarily unavailable.",
        )

    if response.status_code == status.HTTP_401_UNAUTHORIZED:
        raise _auth_error(
            status.HTTP_401_UNAUTHORIZED,
            "invalid_token",
            "Invalid or expired access token.",
            www_authenticate=True,
        )

    if response.status_code == status.HTTP_403_FORBIDDEN:
        logger.warning("Supabase access status RPC denied permission (HTTP 403).")
        raise _auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "auth_service_unavailable",
            "Authentication service is temporarily unavailable.",
        )

    if response.status_code != status.HTTP_200_OK:
        logger.warning("Supabase access status RPC returned unexpected status %s.", response.status_code)
        raise _auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "auth_service_unavailable",
            "Authentication service is temporarily unavailable.",
        )

    try:
        rows = response.json()
    except ValueError:
        logger.warning("Supabase access status RPC returned invalid JSON.")
        raise _auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "auth_service_unavailable",
            "Authentication service is temporarily unavailable.",
        )

    if not isinstance(rows, list):
        logger.warning("Supabase access status RPC returned non-list payload.")
        raise _auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "auth_service_unavailable",
            "Authentication service is temporarily unavailable.",
        )

    if len(rows) == 0:
        raise _auth_error(
            status.HTTP_403_FORBIDDEN,
            "profile_not_found",
            "Account profile not found.",
        )

    if len(rows) != 1:
        logger.warning("Supabase access status RPC returned %s rows; expected exactly 1.", len(rows))
        raise _auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "auth_service_unavailable",
            "Authentication service is temporarily unavailable.",
        )

    row = rows[0]
    if not isinstance(row, dict):
        logger.warning("Supabase access status RPC row is not an object.")
        raise _auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "auth_service_unavailable",
            "Authentication service is temporarily unavailable.",
        )

    rpc_user_id = row.get("user_id")
    role = row.get("role")
    account_status = row.get("status")

    if not isinstance(rpc_user_id, str) or not rpc_user_id.strip():
        raise _auth_error(
            status.HTTP_403_FORBIDDEN,
            "profile_not_found",
            "Account profile could not be verified.",
        )

    if rpc_user_id.strip() != verified_user_id:
        logger.warning("Profile lookup user_id mismatch detected.")
        raise _auth_error(
            status.HTTP_403_FORBIDDEN,
            "profile_not_found",
            "Account profile could not be verified.",
        )

    if not isinstance(role, str) or not isinstance(account_status, str):
        logger.warning("Profile lookup returned invalid role or status field type.")
        raise _auth_error(
            status.HTTP_403_FORBIDDEN,
            "access_denied",
            "Account access is denied.",
        )

    if role not in VALID_ROLES or account_status not in VALID_STATUSES:
        raise _auth_error(
            status.HTTP_403_FORBIDDEN,
            "access_denied",
            "Account access is denied.",
        )

    return AuthenticatedUser(user_id=verified_user_id, role=role, status=account_status)


def get_bearer_token(
    authorization: Annotated[str | None, Header()] = None,
) -> str:
    """Parse and cache the caller's Bearer token once per request."""
    return extract_bearer_token(authorization)


def get_authenticated_user(
    settings: Annotated[Settings, Depends(get_settings)],
    client: Annotated[httpx2.Client, Depends(get_http_client)],
    token: Annotated[str, Depends(get_bearer_token)],
) -> AuthenticatedUser:
    """Validate Bearer token and return verified identity, role, and account status."""
    if not settings.supabase_configured:
        raise _auth_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "auth_not_configured",
            "Authentication is not configured on the server.",
        )

    verified_user_id = _verify_access_token(token, settings, client)
    return _fetch_access_status(token, verified_user_id, settings, client)


def require_active_user(
    user: Annotated[AuthenticatedUser, Depends(get_authenticated_user)],
) -> AuthenticatedUser:
    """Enforce that the authenticated account has `status == 'active'`."""
    if user.status == "pending":
        raise _auth_error(
            status.HTTP_403_FORBIDDEN,
            "account_pending",
            "Your account is pending administrator approval.",
        )
    if user.status == "rejected":
        raise _auth_error(
            status.HTTP_403_FORBIDDEN,
            "account_rejected",
            "Your account access request was rejected.",
        )
    if user.status == "suspended":
        raise _auth_error(
            status.HTTP_403_FORBIDDEN,
            "account_suspended",
            "Your account has been suspended.",
        )
    if user.status != "active":
        raise _auth_error(
            status.HTTP_403_FORBIDDEN,
            "access_denied",
            "Account access is denied.",
        )
    return user


def require_active_admin(
    user: Annotated[AuthenticatedUser, Depends(require_active_user)],
) -> AuthenticatedUser:
    """Enforce that the caller is an active Administrator."""
    if user.role != "admin":
        raise _auth_error(
            status.HTTP_403_FORBIDDEN,
            "admin_required",
            "Administrator access is required.",
        )
    return user


def require_active_admin_context(
    user: Annotated[AuthenticatedUser, Depends(require_active_admin)],
    token: Annotated[str, Depends(get_bearer_token)],
) -> AdminContext:
    """Return cached active Admin identity and original JWT with no extra auth calls."""
    return AdminContext(user=user, access_token=token)
