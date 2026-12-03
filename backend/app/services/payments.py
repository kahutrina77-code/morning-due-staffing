import uuid
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.fee import Fee
from app.models.payment import Payment
from app.models.user import User
from app.schemas.payment import PaymentCreate, PaymentVoid
from app.services.fees import derive_status, lock_fee


def _recompute(db: Session, fee: Fee) -> None:
    """Fee totals always come from the ledger."""
    total = db.scalar(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.fee_id == fee.id, Payment.voided_at.is_(None)
        )
    )
    fee.amount_paid = Decimal(str(total))
    fee.payment_status = derive_status(
        agreed=fee.agreed_amount,
        paid=fee.amount_paid,
        invoiced_on=fee.invoiced_on,
        waived=fee.waived,
    )


def list_payments(db: Session, fee_id: uuid.UUID) -> list[Payment]:
    if db.get(Fee, fee_id) is None:
        raise HTTPException(status_code=404, detail="Fee not found")
    stmt = (
        select(Payment)
        .where(Payment.fee_id == fee_id)
        .order_by(Payment.paid_on, Payment.created_at)
    )
    return list(db.scalars(stmt))


def add_payment(db: Session, fee_id: uuid.UUID, data: PaymentCreate, actor: User) -> Payment:
    fee = lock_fee(db, fee_id)
    if fee.waived:
        raise HTTPException(409, "This fee is waived. Remove the waiver before recording payments")

    balance = fee.agreed_amount - fee.amount_paid
    if data.amount > balance:
        raise HTTPException(409, f"Payment exceeds the remaining balance of {balance}")

    payment = Payment(
        fee_id=fee.id,
        amount=data.amount,
        paid_on=data.paid_on,
        method=data.method,
        reference=data.reference,
        notes=data.notes,
        created_by=actor.id,
    )
    db.add(payment)
    db.flush()  # the session doesn't autoflush, so make the new row visible to the sum
    _recompute(db, fee)
    db.commit()
    db.refresh(payment)
    return payment


def void_payment(
    db: Session, fee_id: uuid.UUID, payment_id: uuid.UUID, data: PaymentVoid, actor: User
) -> Payment:
    fee = lock_fee(db, fee_id)
    payment = db.get(Payment, payment_id)
    if payment is None or payment.fee_id != fee.id:
        raise HTTPException(status_code=404, detail="Payment not found")
    if payment.voided_at is not None:
        raise HTTPException(status_code=409, detail="This payment is already voided")

    payment.voided_at = datetime.now(timezone.utc)
    payment.void_reason = data.reason
    payment.voided_by = actor.id
    db.flush()
    _recompute(db, fee)
    db.commit()
    db.refresh(payment)
    return payment