import uuid
from datetime import datetime

from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Index, String, func, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.caregiver import Caregiver
from app.models.facility import Facility
from app.models.user import User


class Posting(Base):
    __tablename__ = "postings"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'interview', 'hired', 'declined', 'withdrawn', 'ended')",
            name="status_valid",
        ),
        # Only one OPEN posting per caregiver + facility pair
        Index(
            "uq_postings_open_pair",
            "caregiver_id",
            "facility_id",
            unique=True,
            postgresql_where=text("status IN ('pending', 'interview', 'hired')"),
        ),
        Index("ix_postings_caregiver_submitted", "caregiver_id", "submitted_at"),
        Index("ix_postings_facility_submitted", "facility_id", "submitted_at"),
        Index("ix_postings_hired_at", "hired_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    caregiver_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("caregivers.id", ondelete="RESTRICT")
    )
    facility_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("facilities.id", ondelete="RESTRICT")
    )
    submitted_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    status: Mapped[str] = mapped_column(
        String(20), default="pending", server_default="pending"
    )
    notes: Mapped[str | None] = mapped_column(String(1000))
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    hired_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    sent_with_expired_documents: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="false"
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    caregiver: Mapped[Caregiver] = relationship()
    facility: Mapped[Facility] = relationship()
    submitter: Mapped[User | None] = relationship(foreign_keys=[submitted_by])