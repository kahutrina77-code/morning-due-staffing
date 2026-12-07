import uuid

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, contains_eager, joinedload

from app.models.caregiver import Caregiver
from app.models.facility import Facility
from app.models.posting import Posting
from app.models.user import User
from app.schemas.posting import PostingCreate, PostingUpdate
from app.models.assignment import Assignment
from datetime import date, datetime, timezone

from app.core.timeutil import business_today
from app.models.document import Document
from app.services.documents import expired_documents

SIMILARITY_THRESHOLD = 0.3

# These statuses block a new submission of the same caregiver to the same facility
OPEN_STATUSES = ("pending", "interview", "hired")

ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "pending": {"interview", "hired", "declined", "withdrawn"},
    "interview": {"hired", "declined", "withdrawn"},
    "hired": {"ended"},
    "declined": set(),
    "withdrawn": set(),
    "ended": set(),
}


def _refs():
    return (
        joinedload(Posting.caregiver),
        joinedload(Posting.facility),
        joinedload(Posting.submitter),
    )


def _load(db: Session, posting_id: uuid.UUID) -> Posting:
    stmt = (
        select(Posting)
        .where(Posting.id == posting_id)
        .options(*_refs())
        .execution_options(populate_existing=True)
    )
    posting = db.scalars(stmt).unique().first()
    if posting is None:
        raise HTTPException(status_code=404, detail="Posting not found")
    return posting


def _summary(p: Posting) -> dict:
    return {
        "id": str(p.id),
        "status": p.status,
        "submitted_at": p.submitted_at.isoformat(),
        "submitted_by": p.submitter.full_name if p.submitter else None,
    }


def get_posting(db: Session, posting_id: uuid.UUID) -> Posting:
    return _load(db, posting_id)


def _search_filter(q: str):
    return or_(
        Caregiver.full_name.icontains(q, autoescape=True),
        func.similarity(Caregiver.full_name, q) > SIMILARITY_THRESHOLD,
        Facility.name.icontains(q, autoescape=True),
        func.similarity(Facility.name, q) > SIMILARITY_THRESHOLD,
    )


def _joined(stmt):
    return stmt.join(Caregiver, Posting.caregiver_id == Caregiver.id).join(
        Facility, Posting.facility_id == Facility.id
    )


def list_postings(
    db: Session,
    *,
    q: str | None,
    caregiver_id: uuid.UUID | None,
    facility_id: uuid.UUID | None,
    status: str | None,
    limit: int,
    offset: int,
) -> tuple[list[Posting], int]:
    conditions = []
    if q:
        conditions.append(_search_filter(q))
    if caregiver_id:
        conditions.append(Posting.caregiver_id == caregiver_id)
    if facility_id:
        conditions.append(Posting.facility_id == facility_id)
    if status:
        conditions.append(Posting.status == status)

    count_stmt = _joined(select(func.count(Posting.id)).select_from(Posting))
    list_stmt = _joined(select(Posting))
    for condition in conditions:
        count_stmt = count_stmt.where(condition)
        list_stmt = list_stmt.where(condition)

    total = db.scalar(count_stmt) or 0
    list_stmt = (
        list_stmt.options(
            contains_eager(Posting.caregiver),
            contains_eager(Posting.facility),
            joinedload(Posting.submitter),
        )
        .order_by(Posting.submitted_at.desc(), Posting.id)
        .limit(limit)
        .offset(offset)
    )
    return list(db.scalars(list_stmt)), total


def caregiver_history(db: Session, caregiver_id: uuid.UUID) -> list[Posting]:
    """Every submission for one caregiver, oldest first."""
    stmt = (
        select(Posting)
        .where(Posting.caregiver_id == caregiver_id)
        .options(*_refs())
        .order_by(Posting.submitted_at, Posting.id)
    )
    return list(db.scalars(stmt))

def _expired_summary(document: Document, today: date) -> dict:
    return {
        "id": str(document.id),
        "doc_type": document.doc_type,
        "label": document.label,
        "expires_on": document.expires_on.isoformat(),
        "days_expired": (today - document.expires_on).days,
    }

def create_posting(db: Session, data: PostingCreate, actor: User) -> Posting:
    caregiver = db.get(Caregiver, data.caregiver_id)
    if caregiver is None:
        raise HTTPException(status_code=404, detail="Caregiver not found")
    if caregiver.status != "active":
        raise HTTPException(409, "This caregiver is inactive and cannot be submitted")

    facility = db.get(Facility, data.facility_id)
    if facility is None:
        raise HTTPException(status_code=404, detail="Facility not found")
    if facility.status != "active":
        raise HTTPException(409, "This facility is inactive and cannot receive submissions")

    caregiver_name, facility_name = caregiver.full_name, facility.name

    earlier = list(
        db.scalars(
            select(Posting)
            .where(
                Posting.caregiver_id == caregiver.id,
                Posting.facility_id == facility.id,
            )
            .options(joinedload(Posting.submitter))
            .order_by(Posting.submitted_at.desc())
        )
    )

    open_postings = [p for p in earlier if p.status in OPEN_STATUSES]
    if open_postings:
        raise HTTPException(
            status_code=409,
            detail={
                "code": "open_posting_exists",
                "message": (
                    f"{caregiver_name} already has an open submission to "
                    f"{facility_name} (status: {open_postings[0].status})."
                ),
                "posting": _summary(open_postings[0]),
            },
        )

    if earlier and not data.confirm_resubmission:
        raise HTTPException(
            status_code=409,
            detail={
                "code": "resubmission_requires_confirmation",
                "message": (
                    f"{caregiver_name} was submitted to {facility_name} before. "
                    "Resubmit with confirm_resubmission=true to proceed."
                ),
                "previous_postings": [_summary(p) for p in earlier],
            },
        )

    expired = expired_documents(db, caregiver.id)
    if expired and not data.confirm_expired_documents:
        today = business_today()
        summaries = [_expired_summary(d, today) for d in expired]
        listing = ", ".join(
            f"{s['label'] or s['doc_type']} (expired {s['expires_on']})" for s in summaries
        )
        plural = "s" if len(summaries) != 1 else ""
        raise HTTPException(
            status_code=409,
            detail={
                "code": "expired_documents_require_confirmation",
                "message": (
                    f"{caregiver_name} has {len(summaries)} expired document{plural}: "
                    f"{listing}. Resubmit with confirm_expired_documents=true to proceed."
                ),
                "expired_documents": summaries,
            },
        )

    posting = Posting(
        caregiver_id=data.caregiver_id,
        facility_id=data.facility_id,
        submitted_by=actor.id,
        notes=data.notes,
        sent_with_expired_documents=bool(expired),
    )
    db.add(posting)
    try:
        db.commit()
    except IntegrityError:
        # Someone else created the same open posting a moment ago
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail={
                "code": "open_posting_exists",
                "message": (
                    f"{caregiver_name} already has an open submission to {facility_name}."
                ),
            },
        )
    return _load(db, posting.id)

def update_posting(db: Session, posting_id: uuid.UUID, data: PostingUpdate) -> Posting:
    posting = _load(db, posting_id)
    changes = data.model_dump(exclude_unset=True)

    new_status = changes.get("status")
    if new_status is not None and new_status != posting.status:
        if new_status not in ALLOWED_TRANSITIONS[posting.status]:
            raise HTTPException(
                status_code=409,
                detail=f"Cannot change status from '{posting.status}' to '{new_status}'",
            )
        if new_status == "ended":
            open_assignment = db.scalar(
                select(Assignment.id).where(
                    Assignment.posting_id == posting.id,
                    Assignment.status.in_(("scheduled", "active")),
                )
            )
            if open_assignment is not None:
                raise HTTPException(
                    status_code=409,
                    detail=(
                        "This posting has an open assignment. "
                        "Complete or cancel the assignment instead."
                    ),
                )
        if new_status == "hired" and posting.hired_at is None:
            posting.hired_at = datetime.now(timezone.utc)

    for key, value in changes.items():
        setattr(posting, key, value)
    db.commit()
    return _load(db, posting.id)