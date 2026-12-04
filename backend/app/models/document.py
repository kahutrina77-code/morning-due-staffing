import uuid
from datetime import date, datetime, timedelta

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, Index, Integer, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.timeutil import business_today
from app.db.base import Base
from app.models.caregiver import Caregiver

EXPIRING_SOON_DAYS = 30


class Document(Base):
    __tablename__ = "documents"
    __table_args__ = (
        CheckConstraint(
            "doc_type IN ('certification', 'background_check', 'tb_test', 'cpr_first_aid', "
            "'training', 'identification', 'work_authorization', 'reference', 'other')",
            name="doc_type_valid",
        ),
        CheckConstraint(
            "content_type IN ('application/pdf', 'image/jpeg', 'image/png')",
            name="content_type_valid",
        ),
        CheckConstraint("size_bytes > 0", name="size_positive"),
        CheckConstraint(
            "issued_on IS NULL OR expires_on IS NULL OR expires_on >= issued_on",
            name="dates_ordered",
        ),
        Index("ix_documents_caregiver_id", "caregiver_id"),
        Index("ix_documents_expires_on", "expires_on"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    caregiver_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("caregivers.id", ondelete="RESTRICT")
    )
    doc_type: Mapped[str] = mapped_column(String(30))
    label: Mapped[str | None] = mapped_column(String(120))
    issued_on: Mapped[date | None] = mapped_column(Date)
    expires_on: Mapped[date | None] = mapped_column(Date)
    original_filename: Mapped[str] = mapped_column(String(255))
    content_type: Mapped[str] = mapped_column(String(50))
    size_bytes: Mapped[int] = mapped_column(Integer)
    sha256: Mapped[str] = mapped_column(String(64))
    storage_key: Mapped[str] = mapped_column(String(120), unique=True)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    uploaded_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    caregiver: Mapped[Caregiver] = relationship()

    @property
    def archived(self) -> bool:
        return self.archived_at is not None

    @property
    def expiry_status(self) -> str:
        if self.expires_on is None:
            return "none"
        today = business_today()
        if self.expires_on < today:
            return "expired"
        if self.expires_on <= today + timedelta(days=EXPIRING_SOON_DAYS):
            return "expiring_soon"
        return "valid"