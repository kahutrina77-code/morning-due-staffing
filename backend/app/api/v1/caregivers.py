import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.caregiver import (
    CaregiverCreate,
    CaregiverOut,
    CaregiverUpdate,
    Credential,
    Status,
)
from app.schemas.common import Page
from app.services import caregivers as service

router = APIRouter(prefix="/caregivers", tags=["caregivers"])


@router.get("", response_model=Page[CaregiverOut])
def list_caregivers(
    q: str | None = Query(default=None, max_length=100),
    credential: Credential | None = None,
    status: Status | None = None,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    items, total = service.list_caregivers(
        db, q=q, credential=credential, status=status, limit=limit, offset=offset
    )
    return {"items": items, "total": total}


@router.post("", response_model=CaregiverOut, status_code=201)
def create_caregiver(
    body: CaregiverCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.create_caregiver(db, body, user)


@router.get("/{caregiver_id}", response_model=CaregiverOut)
def get_caregiver(
    caregiver_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.get_caregiver(db, caregiver_id)


@router.patch("/{caregiver_id}", response_model=CaregiverOut)
def update_caregiver(
    caregiver_id: uuid.UUID,
    body: CaregiverUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    caregiver = service.get_caregiver(db, caregiver_id)
    return service.update_caregiver(db, caregiver, body)