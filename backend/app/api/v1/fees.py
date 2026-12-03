import uuid
from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import Page
from app.schemas.fee import FeeCreate, FeeOut, FeeUpdate, PaymentStatus
from app.schemas.payment import PaymentCreate, PaymentOut, PaymentVoid
from app.services import fees as service
from app.services import payments as payment_service

owner_only = require_role("owner")

router = APIRouter(prefix="/fees", tags=["fees"], dependencies=[Depends(owner_only)])


@router.get("", response_model=Page[FeeOut])
def list_fees(
    q: str | None = Query(default=None, max_length=100),
    status: PaymentStatus | None = None,
    overdue: bool = False,
    followup_due_by: date | None = None,
    posting_id: uuid.UUID | None = None,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = service.list_fees(
        db,
        q=q,
        status=status,
        overdue=overdue,
        followup_due_by=followup_due_by,
        posting_id=posting_id,
        limit=limit,
        offset=offset,
    )
    return {"items": items, "total": total}


@router.post("", response_model=FeeOut, status_code=201)
def create_fee(
    body: FeeCreate,
    db: Session = Depends(get_db),
    user: User = Depends(owner_only),
):
    return service.create_fee(db, body, user)


@router.get("/{fee_id}", response_model=FeeOut)
def get_fee(fee_id: uuid.UUID, db: Session = Depends(get_db)):
    return service.get_fee(db, fee_id)


@router.patch("/{fee_id}", response_model=FeeOut)
def update_fee(fee_id: uuid.UUID, body: FeeUpdate, db: Session = Depends(get_db)):
    return service.update_fee(db, fee_id, body)


@router.get("/{fee_id}/payments", response_model=list[PaymentOut])
def list_payments(fee_id: uuid.UUID, db: Session = Depends(get_db)):
    return payment_service.list_payments(db, fee_id)


@router.post("/{fee_id}/payments", response_model=PaymentOut, status_code=201)
def add_payment(
    fee_id: uuid.UUID,
    body: PaymentCreate,
    db: Session = Depends(get_db),
    user: User = Depends(owner_only),
):
    return payment_service.add_payment(db, fee_id, body, user)


@router.post("/{fee_id}/payments/{payment_id}/void", response_model=PaymentOut)
def void_payment(
    fee_id: uuid.UUID,
    payment_id: uuid.UUID,
    body: PaymentVoid,
    db: Session = Depends(get_db),
    user: User = Depends(owner_only),
):
    return payment_service.void_payment(db, fee_id, payment_id, body, user)