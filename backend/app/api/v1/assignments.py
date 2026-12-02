import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.assignment import (
    AssignmentCreate,
    AssignmentOut,
    AssignmentStatus,
    AssignmentUpdate,
)
from app.schemas.common import Page
from app.services import assignments as service

router = APIRouter(prefix="/assignments", tags=["assignments"])


@router.get("", response_model=Page[AssignmentOut])
def list_assignments(
    q: str | None = Query(default=None, max_length=100),
    status: AssignmentStatus | None = None,
    posting_id: uuid.UUID | None = None,
    caregiver_id: uuid.UUID | None = None,
    facility_id: uuid.UUID | None = None,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    items, total = service.list_assignments(
        db,
        q=q,
        status=status,
        posting_id=posting_id,
        caregiver_id=caregiver_id,
        facility_id=facility_id,
        limit=limit,
        offset=offset,
    )
    return {"items": items, "total": total}


@router.post("", response_model=AssignmentOut, status_code=201)
def create_assignment(
    body: AssignmentCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.create_assignment(db, body, user)


@router.get("/{assignment_id}", response_model=AssignmentOut)
def get_assignment(
    assignment_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.get_assignment(db, assignment_id)


@router.patch("/{assignment_id}", response_model=AssignmentOut)
def update_assignment(
    assignment_id: uuid.UUID,
    body: AssignmentUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.update_assignment(db, assignment_id, body)