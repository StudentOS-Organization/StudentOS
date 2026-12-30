"""JWT-forwarding helper for calling public Supabase PostgreSQL RPCs.

Security guarantees:
- Uses only `SUPABASE_PUBLISHABLE_KEY` plus the caller's verified Bearer JWT
  (never a service-role or secret key).
- Maps HTTP and PostgREST SQLSTATE errors to safe static responses; never
  forwards raw database messages, hints, or details to clients.
- Fails closed on network, timeout, InvalidURL, malformed JSON, or unexpected
  response shapes.
- Never logs tokens, API keys, request payloads, or upstream error bodies.
"""

import logging
from typing import Any

from fastapi import HTTPException, status
import httpx2

from app.core.auth import supabase_headers
from app.core.config import Settings

logger = logging.getLogger(__name__)


def _rpc_error(http_status: int, code: str, message: str, *, www_authenticate: bool = False) -> HTTPException:
    headers = {"WWW-Authenticate": "Bearer"} if www_authenticate else None
    return HTTPException(
        status_code=http_status,
        detail={"code": code, "message": message},
        headers=headers,
    )


def _extract_sqlstate(response: httpx2.Response) -> str | None:
    try:
        body = response.json()
    except ValueError:
        return None
    if not isinstance(body, dict):
        return None
    sqlstate = body.get("code")
    return sqlstate if isinstance(sqlstate, str) else None


def call_supabase_rpc(
    rpc_name: str,
    payload: dict[str, Any],
    *,
    token: str,
    settings: Settings,
    client: httpx2.Client,
    sqlstate_overrides: dict[str, tuple[int, str, str]] | None = None,
) -> list[dict[str, Any]]:
    """Invoke `POST /rest/v1/rpc/{rpc_name}` forwarding the caller's JWT."""
    url = f"{settings.supabase_base_url}/rest/v1/rpc/{rpc_name}"
    headers = supabase_headers(settings, token)
    headers["Content-Type"] = "application/json"

    try:
        response = client.post(url, headers=headers, json=payload)
    except (httpx2.HTTPError, httpx2.InvalidURL):
        logger.warning("Supabase RPC request failed for %s.", rpc_name)
        raise _rpc_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "upstream_unavailable",
            "Service is temporarily unavailable.",
        )

    if response.status_code == status.HTTP_200_OK:
        try:
            rows = response.json()
        except ValueError:
            logger.warning("Supabase RPC %s returned invalid JSON.", rpc_name)
            raise _rpc_error(
                status.HTTP_503_SERVICE_UNAVAILABLE,
                "upstream_unavailable",
                "Service is temporarily unavailable.",
            )

        if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
            logger.warning("Supabase RPC %s returned unexpected payload structure.", rpc_name)
            raise _rpc_error(
                status.HTTP_503_SERVICE_UNAVAILABLE,
                "upstream_unavailable",
                "Service is temporarily unavailable.",
            )
        return rows

    sqlstate = _extract_sqlstate(response)

    if sqlstate_overrides and sqlstate in sqlstate_overrides:
        override_status, override_code, override_message = sqlstate_overrides[sqlstate]
        logger.warning(
            "Supabase RPC %s returned mapped SQLSTATE %s (HTTP %s).",
            rpc_name,
            sqlstate,
            override_status,
        )
        raise _rpc_error(override_status, override_code, override_message)

    if response.status_code == status.HTTP_401_UNAUTHORIZED:
        raise _rpc_error(
            status.HTTP_401_UNAUTHORIZED,
            "invalid_token",
            "Invalid or expired access token.",
            www_authenticate=True,
        )

    if response.status_code == status.HTTP_403_FORBIDDEN or sqlstate == "42501":
        logger.warning("Supabase RPC %s denied permission (HTTP %s).", rpc_name, response.status_code)
        raise _rpc_error(
            status.HTTP_403_FORBIDDEN,
            "forbidden",
            "You do not have permission to perform this action.",
        )

    if sqlstate in ("22023", "22P02", "23503"):
        logger.warning("Supabase RPC %s rejected invalid input (SQLSTATE %s).", rpc_name, sqlstate)
        raise _rpc_error(
            status.HTTP_400_BAD_REQUEST,
            "invalid_request",
            "The request could not be processed due to invalid input.",
        )

    if sqlstate in ("P0001", "23505"):
        logger.warning("Supabase RPC %s raised business rule conflict (SQLSTATE %s).", rpc_name, sqlstate)
        raise _rpc_error(
            status.HTTP_409_CONFLICT,
            "conflict",
            "This operation violates an account rule or conflicts with existing state.",
        )

    logger.warning("Supabase RPC %s returned unexpected status %s.", rpc_name, response.status_code)
    raise _rpc_error(
        status.HTTP_503_SERVICE_UNAVAILABLE,
        "upstream_unavailable",
        "Service is temporarily unavailable.",
    )
