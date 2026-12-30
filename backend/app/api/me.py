"""Authenticated caller identity endpoint."""

from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.core.auth import AccountStatus, AuthenticatedUser, Role, require_active_user

router = APIRouter(tags=["auth"])


class MeResponse(BaseModel):
    user_id: str
    role: Role
    status: AccountStatus


@router.get("/me", response_model=MeResponse)
def get_me(user: Annotated[AuthenticatedUser, Depends(require_active_user)]) -> MeResponse:
    """Return only the verified caller's user_id, role, and account status."""
    return MeResponse(user_id=user.user_id, role=user.role, status=user.status)
