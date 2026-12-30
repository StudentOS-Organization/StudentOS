"""Admin-only account and department management endpoints.

All endpoints:
- Require a verified, email-confirmed, active Administrator (`require_active_admin_context`).
- Forward the Admin's own verified Bearer JWT to public Supabase RPCs (no service-role key).
- Enforce self-modification protection in FastAPI in addition to PostgreSQL RPC guards.
- Expose only minimal account/department management fields (no private student data).
"""

from datetime import datetime
from typing import Annotated, Any, TypeVar
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
import httpx2
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

from app.core.auth import (
    AccountStatus,
    AdminContext,
    Role,
    get_http_client,
    require_active_admin_context,
)
from app.core.config import Settings, get_settings
from app.core.supabase_rpc import call_supabase_rpc

router = APIRouter(tags=["admin"])

ModelT = TypeVar("ModelT", bound=BaseModel)


class AccountSummary(BaseModel):
    user_id: UUID
    full_name: str | None = None
    email: str | None = None
    role: Role
    status: AccountStatus
    department_id: UUID | None = None
    department_code: str | None = None
    department_name: str | None = None
    created_at: datetime
    updated_at: datetime


class AccountListResponse(BaseModel):
    items: list[AccountSummary]
    total_count: int
    limit: int
    offset: int


class DepartmentSummary(BaseModel):
    department_id: UUID
    code: str
    name: str
    is_active: bool


class DepartmentListResponse(BaseModel):
    items: list[DepartmentSummary]


class DepartmentHeadInfo(BaseModel):
    user_id: UUID
    full_name: str | None = None
    email: str | None = None
    slot: int = Field(ge=1, le=2)
    assigned_at: datetime


class DepartmentOverviewItem(BaseModel):
    department_id: UUID
    code: str
    name: str
    is_active: bool
    max_heads: int = Field(ge=1)
    occupied_slots: int = Field(ge=0)
    available_slots: int = Field(ge=0)
    heads: list[DepartmentHeadInfo]

    @model_validator(mode="after")
    def validate_slot_counts(self) -> "DepartmentOverviewItem":
        if self.occupied_slots != len(self.heads):
            raise ValueError("occupied_slots must match heads length")
        if self.occupied_slots + self.available_slots != self.max_heads:
            raise ValueError("occupied_slots + available_slots must equal max_heads")
        return self


class DepartmentOverviewListResponse(BaseModel):
    items: list[DepartmentOverviewItem]


class SetDepartmentStatusRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    is_active: bool


DEPARTMENT_STATUS_SQLSTATE_OVERRIDES: dict[str, tuple[int, str, str]] = {
    "P0002": (status.HTTP_404_NOT_FOUND, "department_not_found", "Department was not found."),
    "P0001": (
        status.HTTP_409_CONFLICT,
        "department_status_conflict",
        "Department status cannot be changed while Department Heads are assigned.",
    ),
    "22023": (
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "invalid_department_status",
        "Invalid department status input.",
    ),
}


class SetAccountStatusRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: AccountStatus


class SetRoleRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: Role


class AssignDepartmentHeadRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    department_id: UUID


class AccountMutationResponse(BaseModel):
    user_id: UUID
    role: Role
    status: AccountStatus


class AssignDepartmentHeadResponse(AccountMutationResponse):
    department_id: UUID | None = None


def _http_error(http_status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status_code=http_status, detail={"code": code, "message": message})


def _reject_self_modification(target_user_id: UUID, ctx: AdminContext) -> None:
    if str(target_user_id).lower() == ctx.user.user_id.lower():
        raise _http_error(
            status.HTTP_403_FORBIDDEN,
            "self_modification_forbidden",
            "Administrators cannot modify their own account.",
        )


def _validate_model(model_cls: type[ModelT], row: dict[str, Any]) -> ModelT:
    try:
        return model_cls.model_validate(row)
    except ValidationError:
        raise _http_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "upstream_unavailable",
            "Service returned an unexpected response.",
        )


def _parse_total_count(raw_value: Any) -> int:
    if isinstance(raw_value, bool) or not isinstance(raw_value, int) or raw_value < 0:
        raise _http_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "upstream_unavailable",
            "Service returned an unexpected response.",
        )
    return raw_value


def _single_mutation_response(
    rows: list[dict[str, Any]],
    model_cls: type[ModelT],
    *,
    not_found_code: str = "account_not_found",
    not_found_message: str = "Target account was not found.",
) -> ModelT:
    if len(rows) == 0:
        raise _http_error(
            status.HTTP_404_NOT_FOUND,
            not_found_code,
            not_found_message,
        )
    if len(rows) != 1:
        raise _http_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "upstream_unavailable",
            "Service returned an unexpected response.",
        )
    return _validate_model(model_cls, rows[0])


@router.get("/accounts", response_model=AccountListResponse)
def list_accounts(
    ctx: Annotated[AdminContext, Depends(require_active_admin_context)],
    settings: Annotated[Settings, Depends(get_settings)],
    client: Annotated[httpx2.Client, Depends(get_http_client)],
    account_status: Annotated[AccountStatus | None, Query(alias="status")] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> AccountListResponse:
    """List accounts with pagination and accurate total_count even on empty pages."""
    rows = call_supabase_rpc(
        "admin_list_accounts",
        {"p_status": account_status, "p_limit": limit, "p_offset": offset},
        token=ctx.access_token,
        settings=settings,
        client=client,
    )

    if len(rows) > 0:
        total_count = _parse_total_count(rows[0].get("total_count"))
        items = [_validate_model(AccountSummary, row) for row in rows]
        return AccountListResponse(items=items, total_count=total_count, limit=limit, offset=offset)

    if offset == 0:
        return AccountListResponse(items=[], total_count=0, limit=limit, offset=offset)

    # Empty out-of-range page: fetch only total_count using a single-row page 0 lookup.
    count_rows = call_supabase_rpc(
        "admin_list_accounts",
        {"p_status": account_status, "p_limit": 1, "p_offset": 0},
        token=ctx.access_token,
        settings=settings,
        client=client,
    )
    if len(count_rows) == 0:
        return AccountListResponse(items=[], total_count=0, limit=limit, offset=offset)
    if len(count_rows) != 1:
        raise _http_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "upstream_unavailable",
            "Service returned an unexpected response.",
        )
    total_count = _parse_total_count(count_rows[0].get("total_count"))
    return AccountListResponse(items=[], total_count=total_count, limit=limit, offset=offset)


@router.get("/departments", response_model=DepartmentListResponse)
def list_departments(
    ctx: Annotated[AdminContext, Depends(require_active_admin_context)],
    settings: Annotated[Settings, Depends(get_settings)],
    client: Annotated[httpx2.Client, Depends(get_http_client)],
    include_inactive: Annotated[bool, Query()] = False,
) -> DepartmentListResponse:
    """List departments for selection and head-assignment management."""
    rows = call_supabase_rpc(
        "admin_list_departments",
        {"p_include_inactive": include_inactive},
        token=ctx.access_token,
        settings=settings,
        client=client,
    )
    items = [_validate_model(DepartmentSummary, row) for row in rows]
    return DepartmentListResponse(items=items)


@router.get("/departments/overview", response_model=DepartmentOverviewListResponse)
def list_departments_overview(
    ctx: Annotated[AdminContext, Depends(require_active_admin_context)],
    settings: Annotated[Settings, Depends(get_settings)],
    client: Annotated[httpx2.Client, Depends(get_http_client)],
    include_inactive: Annotated[bool, Query()] = True,
) -> DepartmentOverviewListResponse:
    """List departments with assigned Department Heads and slot counts (max 2)."""
    rows = call_supabase_rpc(
        "admin_list_departments_overview",
        {"p_include_inactive": include_inactive},
        token=ctx.access_token,
        settings=settings,
        client=client,
    )
    items = [_validate_model(DepartmentOverviewItem, row) for row in rows]
    return DepartmentOverviewListResponse(items=items)


@router.patch("/departments/{department_id}/status", response_model=DepartmentSummary)
def set_department_status(
    department_id: UUID,
    body: SetDepartmentStatusRequest,
    ctx: Annotated[AdminContext, Depends(require_active_admin_context)],
    settings: Annotated[Settings, Depends(get_settings)],
    client: Annotated[httpx2.Client, Depends(get_http_client)],
) -> DepartmentSummary:
    """Activate or deactivate a department safely (enforces head-assignment guard in DB)."""
    rows = call_supabase_rpc(
        "admin_set_department_status",
        {"p_department_id": str(department_id), "p_is_active": body.is_active},
        token=ctx.access_token,
        settings=settings,
        client=client,
        sqlstate_overrides=DEPARTMENT_STATUS_SQLSTATE_OVERRIDES,
    )
    return _single_mutation_response(
        rows,
        DepartmentSummary,
        not_found_code="department_not_found",
        not_found_message="Department was not found.",
    )


@router.patch("/accounts/{user_id}/status", response_model=AccountMutationResponse)
def set_account_status(
    user_id: UUID,
    body: SetAccountStatusRequest,
    ctx: Annotated[AdminContext, Depends(require_active_admin_context)],
    settings: Annotated[Settings, Depends(get_settings)],
    client: Annotated[httpx2.Client, Depends(get_http_client)],
) -> AccountMutationResponse:
    """Update another account's status (pending, active, rejected, suspended)."""
    _reject_self_modification(user_id, ctx)
    rows = call_supabase_rpc(
        "admin_set_account_status",
        {"p_target_user_id": str(user_id), "p_new_status": body.status},
        token=ctx.access_token,
        settings=settings,
        client=client,
    )
    return _single_mutation_response(rows, AccountMutationResponse)


@router.patch("/accounts/{user_id}/role", response_model=AccountMutationResponse)
def set_account_role(
    user_id: UUID,
    body: SetRoleRequest,
    ctx: Annotated[AdminContext, Depends(require_active_admin_context)],
    settings: Annotated[Settings, Depends(get_settings)],
    client: Annotated[httpx2.Client, Depends(get_http_client)],
) -> AccountMutationResponse:
    """Update another account's role (student, department_head, admin)."""
    _reject_self_modification(user_id, ctx)
    rows = call_supabase_rpc(
        "admin_set_role",
        {"p_target_user_id": str(user_id), "p_new_role": body.role},
        token=ctx.access_token,
        settings=settings,
        client=client,
    )
    return _single_mutation_response(rows, AccountMutationResponse)


@router.put("/accounts/{user_id}/department-head", response_model=AssignDepartmentHeadResponse)
def assign_department_head(
    user_id: UUID,
    body: AssignDepartmentHeadRequest,
    ctx: Annotated[AdminContext, Depends(require_active_admin_context)],
    settings: Annotated[Settings, Depends(get_settings)],
    client: Annotated[httpx2.Client, Depends(get_http_client)],
) -> AssignDepartmentHeadResponse:
    """Assign another user as head of the specified department."""
    _reject_self_modification(user_id, ctx)
    rows = call_supabase_rpc(
        "admin_assign_head",
        {"p_target_user_id": str(user_id), "p_department_id": str(body.department_id)},
        token=ctx.access_token,
        settings=settings,
        client=client,
    )
    return _single_mutation_response(rows, AssignDepartmentHeadResponse)


@router.delete("/accounts/{user_id}/department-head", response_model=AccountMutationResponse)
def remove_department_head(
    user_id: UUID,
    ctx: Annotated[AdminContext, Depends(require_active_admin_context)],
    settings: Annotated[Settings, Depends(get_settings)],
    client: Annotated[httpx2.Client, Depends(get_http_client)],
) -> AccountMutationResponse:
    """Remove another user's department-head assignment."""
    _reject_self_modification(user_id, ctx)
    rows = call_supabase_rpc(
        "admin_remove_head",
        {"p_target_user_id": str(user_id)},
        token=ctx.access_token,
        settings=settings,
        client=client,
    )
    return _single_mutation_response(rows, AccountMutationResponse)
