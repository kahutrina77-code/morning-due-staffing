import uuid
from datetime import date
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, contains_eager, joinedload

from app.core.timeutil import business_today
from app.models.caregiver import Caregiver
from app.models.facility import Facility
from app.models.fee import Fee
from app.models.posting import Posting
from app.models.user import User
from app.schemas.fee import FeeCreate, FeeUpdate

SIMILARITY_THRESHOLD = 0.3
FEEABLE_POSTING_STATUSES = ("hired", "ended")
SETTLED = ("paid", "waived")


def derive_status(
    *, agreed: Decimal, paid: Decimal, invoiced_on: date | None, waived: bool
) -> str:
    """Payment status is always computed from the money, never typed in."""
    if waived:
        return "waived"
    if paid >= agreed:
        return "paid"
    if paid > 0:
        return "partially_paid"
    if invoiced_on is not None:
        return "invoiced"
    return "pending"


def _load(db: Session, fee_id: uuid.UUID) -> Fee:
    stmt = (
        select(Fee)
        .where(Fee.id == fee_id)
        .options(
            joinedload(Fee.posting).options(
                joinedload(Posting.caregiver), joinedload(Posting.facility)
            )
        )
        .execution_options(populate_existing=True)
    )
    fee = db.scalars(stmt).unique().first()
    if fee is None:
        raise HTTPException(status_code=404, detail="Fee not found")
    return fee


def get_fee(db: Session, fee_id: uuid.UUID) -> Fee:
    return _load(db, fee_id)

def lock_fee(db: Session, fee_id: uuid.UUID) -> Fee:
    """Row-lock a fee so concurrent payments and edits can't race each other."""
    stmt = (
        select(Fee)
        .where(Fee.id == fee_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    fee = db.scalars(stmt).first()
    if fee is None:
        raise HTTPException(status_code=404, detail="Fee not found")
    return fee

def _search_filter(q: str):
    return or_(
        Caregiver.full_name.icontains(q, autoescape=True),
        func.similarity(Caregiver.full_name, q) > SIMILARITY_THRESHOLD,
        Facility.name.icontains(q, autoescape=True),
        func.similarity(Facility.name, q) > SIMILARITY_THRESHOLD,
    )


def _joined(stmt):
    return (
        stmt.join(Posting, Fee.posting_id == Posting.id)
        .join(Caregiver, Posting.caregiver_id == Caregiver.id)
        .join(Facility, Posting.facility_id == Facility.id)
    )


def list_fees(
    db: Session,
    *,
    q: str | None,
    status: str | None,
    overdue: bool,
    followup_due_by: date | None,
    posting_id: uuid.UUID | None,
    limit: int,
    offset: int,
) -> tuple[list[Fee], int]:
    conditions = []
    if q:
        conditions.append(_search_filter(q))
    if status:
        conditions.append(Fee.payment_status == status)
    if posting_id:
        conditions.append(Fee.posting_id == posting_id)
    if overdue:
        conditions += [
            Fee.payment_status.notin_(SETTLED),
            Fee.due_date.is_not(None),
            Fee.due_date < business_today(),
        ]
    if followup_due_by:
        conditions += [
            Fee.payment_status.notin_(SETTLED),
            Fee.followup_due.is_not(None),
            Fee.followup_due <= followup_due_by,
        ]

    count_stmt = _joined(select(func.count(Fee.id)).select_from(Fee))
    list_stmt = _joined(select(Fee))
    for condition in conditions:
        count_stmt = count_stmt.where(condition)
        list_stmt = list_stmt.where(condition)

    total = db.scalar(count_stmt) or 0
    list_stmt = (
        list_stmt.options(
            contains_eager(Fee.posting).options(
                contains_eager(Posting.caregiver), contains_eager(Posting.facility)
            )
        )
        .order_by(Fee.due_date.asc().nulls_last(), Fee.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    return list(db.scalars(list_stmt)), total


def create_fee(db: Session, data: FeeCreate, actor: User) -> Fee:
    posting = db.get(Posting, data.posting_id)
    if posting is None:
        raise HTTPException(status_code=404, detail="Posting not found")
    if posting.status not in FEEABLE_POSTING_STATUSES:
        raise HTTPException(
            status_code=409,
            detail=(
                "A fee can only be recorded for a hired or ended placement "
                f"(current status: {posting.status})"
            ),
        )
    if db.scalar(select(Fee.id).where(Fee.posting_id == posting.id)):
        raise HTTPException(409, "A fee is already recorded for this placement")

    fee = Fee(
        posting_id=posting.id,
        agreed_amount=data.agreed_amount,
        amount_paid=Decimal("0.00"),
        waived=False,
        invoiced_on=data.invoiced_on,
        due_date=data.due_date,
        followup_due=data.followup_due,
        notes=data.notes,
        created_by=actor.id,
        payment_status=derive_status(
            agreed=data.agreed_amount,
            paid=Decimal("0.00"),
            invoiced_on=data.invoiced_on,
            waived=False,
        ),
    )
    db.add(fee)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "A fee is already recorded for this placement")
    return _load(db, fee.id)


def update_fee(db: Session, fee_id: uuid.UUID, data: FeeUpdate) -> Fee:
    lock_fee(db, fee_id)
    fee = _load(db, fee_id)
    changes = data.model_dump(exclude_unset=True)

    agreed = changes.get("agreed_amount", fee.agreed_amount)
    invoiced_on = changes.get("invoiced_on", fee.invoiced_on)
    waived = changes.get("waived", fee.waived)

    if fee.amount_paid > agreed:
        raise HTTPException(
            status_code=409, detail="The agreed fee cannot be lower than the amount already paid"
        )

    for key, value in changes.items():
        setattr(fee, key, value)
    fee.payment_status = derive_status(
        agreed=agreed, paid=fee.amount_paid, invoiced_on=invoiced_on, waived=waived
    )
    db.commit()
    return _load(db, fee.id)