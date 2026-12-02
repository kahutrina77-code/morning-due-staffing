import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import Page
from app.schemas.facility import (
    FacilityCreate,
    FacilityOut,
    FacilityType,
    FacilityUpdate,
    Status,
)
from app.services import facilities as service

router = APIRouter(prefix="/facilities", tags=["facilities"])


@router.get("", response_model=Page[FacilityOut])
def list_facilities(
    q: str | None = Query(default=None, max_length=100),
    facility_type: FacilityType | None = None,
    status: Status | None = None,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    items, total = service.list_facilities(
        db, q=q, facility_type=facility_type, status=status, limit=limit, offset=offset
    )
    return {"items": items, "total": total}


@router.post("", response_model=FacilityOut, status_code=201)
def create_facility(
    body: FacilityCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.create_facility(db, body, user)


@router.get("/{facility_id}", response_model=FacilityOut)
def get_facility(
    facility_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.get_facility(db, facility_id)


@router.patch("/{facility_id}", response_model=FacilityOut)
def update_facility(
    facility_id: uuid.UUID,
    body: FacilityUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    facility = service.get_facility(db, facility_id)
    return service.update_facility(db, facility, body)