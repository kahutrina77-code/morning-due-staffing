import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import Page
from app.schemas.user import (
    PasswordReset,
    Role,
    UserAdminOut,
    UserCreate,
    UserUpdate,
)
from app.services import accounts as service

owner_only = require_role("owner")

router = APIRouter(prefix="/users", tags=["users"], dependencies=[Depends(owner_only)])


@router.get("", response_model=Page[UserAdminOut])
def list_users(
    q: str | None = Query(default=None, max_length=100),
    role: Role | None = None,
    is_active: bool | None = None,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = service.list_users(
        db, q=q, role=role, is_active=is_active, limit=limit, offset=offset
    )
    return {"items": items, "total": total}


@router.post("", response_model=UserAdminOut, status_code=201)
def create_user(body: UserCreate, db: Session = Depends(get_db)):
    return service.create_user(db, body)


@router.get("/{user_id}", response_model=UserAdminOut)
def get_user(user_id: uuid.UUID, db: Session = Depends(get_db)):
    return service.get_user(db, user_id)


@router.patch("/{user_id}", response_model=UserAdminOut)
def update_user(
    user_id: uuid.UUID,
    body: UserUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(owner_only),
):
    return service.update_user(db, actor, user_id, body)


@router.post("/{user_id}/reset-password", response_model=UserAdminOut)
def reset_password(
    user_id: uuid.UUID,
    body: PasswordReset,
    db: Session = Depends(get_db),
    actor: User = Depends(owner_only),
):
    return service.reset_password(db, actor, user_id, body.new_password)


@router.post("/{user_id}/reset-mfa", response_model=UserAdminOut)
def reset_mfa(
    user_id: uuid.UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(owner_only),
):
    return service.reset_mfa(db, actor, user_id)


@router.post("/{user_id}/unlock", response_model=UserAdminOut)
def unlock_user(user_id: uuid.UUID, db: Session = Depends(get_db)):
    return service.unlock(db, user_id)