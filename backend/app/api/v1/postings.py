import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import Page
from app.schemas.posting import PostingCreate, PostingOut, PostingStatus, PostingUpdate
from app.services import postings as service

router = APIRouter(prefix="/postings", tags=["postings"])


@router.get("", response_model=Page[PostingOut])
def list_postings(
    q: str | None = Query(default=None, max_length=100),
    caregiver_id: uuid.UUID | None = None,
    facility_id: uuid.UUID | None = None,
    status: PostingStatus | None = None,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    items, total = service.list_postings(
        db,
        q=q,
        caregiver_id=caregiver_id,
        facility_id=facility_id,
        status=status,
        limit=limit,
        offset=offset,
    )
    return {"items": items, "total": total}


@router.post("", response_model=PostingOut, status_code=201)
def create_posting(
    body: PostingCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.create_posting(db, body, user)


@router.get("/{posting_id}", response_model=PostingOut)
def get_posting(
    posting_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.get_posting(db, posting_id)


@router.patch("/{posting_id}", response_model=PostingOut)
def update_posting(
    posting_id: uuid.UUID,
    body: PostingUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.update_posting(db, posting_id, body)