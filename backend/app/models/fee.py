import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.timeutil import business_today
from app.db.base import Base
from app.models.posting import Posting


class Fee(Base):
    __tablename__ = "fees"
    __table_args__ = (
        CheckConstraint(
            "payment_status IN ('pending', 'invoiced', 'partially_paid', 'paid', 'waived')",
            name="payment_status_valid",
        ),
        CheckConstraint("agreed_amount > 0", name="agreed_amount_positive"),
        CheckConstraint(
            "amount_paid >= 0 AND amount_paid <= agreed_amount", name="amount_paid_range"
        ),
        Index("ix_fees_payment_status", "payment_status"),
        Index("ix_fees_followup_due", "followup_due"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    posting_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("postings.id", ondelete="RESTRICT"), unique=True
    )
    agreed_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    amount_paid: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), default=Decimal("0.00"), server_default="0"
    )
    payment_status: Mapped[str] = mapped_column(
        String(20), default="pending", server_default="pending"
    )
    waived: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    invoiced_on: Mapped[date | None] = mapped_column(Date)
    due_date: Mapped[date | None] = mapped_column(Date)
    followup_due: Mapped[date | None] = mapped_column(Date)
    notes: Mapped[str | None] = mapped_column(String(1000))
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    posting: Mapped[Posting] = relationship()

    @property
    def balance(self) -> Decimal:
        if self.waived:
            return Decimal("0.00")
        return self.agreed_amount - self.amount_paid

    @property
    def is_overdue(self) -> bool:
        if self.payment_status in ("paid", "waived") or self.due_date is None:
            return False
        return self.due_date < business_today()