import uuid

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, contains_eager, joinedload

from app.models.assignment import Assignment
from app.models.caregiver import Caregiver
from app.models.facility import Facility
from app.models.posting import Posting
from app.models.user import User
from app.schemas.assignment import AssignmentCreate, AssignmentUpdate

SIMILARITY_THRESHOLD = 0.3

ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "scheduled": {"active", "cancelled"},
    "active": {"completed", "cancelled"},
    "completed": set(),
    "cancelled": set(),
}


def _load(db: Session, assignment_id: uuid.UUID) -> Assignment:
    stmt = (
        select(Assignment)
        .where(Assignment.id == assignment_id)
        .options(
            joinedload(Assignment.posting).options(
                joinedload(Posting.caregiver), joinedload(Posting.facility)
            )
        )
        .execution_options(populate_existing=True)
    )
    assignment = db.scalars(stmt).unique().first()
    if assignment is None:
        raise HTTPException(status_code=404, detail="Assignment not found")
    return assignment


def get_assignment(db: Session, assignment_id: uuid.UUID) -> Assignment:
    return _load(db, assignment_id)


def _search_filter(q: str):
    return or_(
        Caregiver.full_name.icontains(q, autoescape=True),
        func.similarity(Caregiver.full_name, q) > SIMILARITY_THRESHOLD,
        Facility.name.icontains(q, autoescape=True),
        func.similarity(Facility.name, q) > SIMILARITY_THRESHOLD,
    )


def _joined(stmt):
    return (
        stmt.join(Posting, Assignment.posting_id == Posting.id)
        .join(Caregiver, Posting.caregiver_id == Caregiver.id)
        .join(Facility, Posting.facility_id == Facility.id)
    )


def list_assignments(
    db: Session,
    *,
    q: str | None,
    status: str | None,
    posting_id: uuid.UUID | None,
    caregiver_id: uuid.UUID | None,
    facility_id: uuid.UUID | None,
    limit: int,
    offset: int,
) -> tuple[list[Assignment], int]:
    conditions = []
    if q:
        conditions.append(_search_filter(q))
    if status:
        conditions.append(Assignment.status == status)
    if posting_id:
        conditions.append(Assignment.posting_id == posting_id)
    if caregiver_id:
        conditions.append(Posting.caregiver_id == caregiver_id)
    if facility_id:
        conditions.append(Posting.facility_id == facility_id)

    count_stmt = _joined(select(func.count(Assignment.id)).select_from(Assignment))
    list_stmt = _joined(select(Assignment))
    for condition in conditions:
        count_stmt = count_stmt.where(condition)
        list_stmt = list_stmt.where(condition)

    total = db.scalar(count_stmt) or 0
    list_stmt = (
        list_stmt.options(
            contains_eager(Assignment.posting).options(
                contains_eager(Posting.caregiver), contains_eager(Posting.facility)
            )
        )
        .order_by(Assignment.start_date.desc(), Assignment.id)
        .limit(limit)
        .offset(offset)
    )
    return list(db.scalars(list_stmt)), total


def create_assignment(db: Session, data: AssignmentCreate, actor: User) -> Assignment:
    posting = db.get(Posting, data.posting_id)
    if posting is None:
        raise HTTPException(status_code=404, detail="Posting not found")
    if posting.status != "hired":
        raise HTTPException(
            status_code=409,
            detail=(
                "An assignment can only be created for a hired posting "
                f"(current status: {posting.status})"
            ),
        )
    if db.scalar(select(Assignment.id).where(Assignment.posting_id == posting.id)):
        raise HTTPException(409, "This posting already has an assignment")

    assignment = Assignment(**data.model_dump(), created_by=actor.id)
    db.add(assignment)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "This posting already has an assignment")
    return _load(db, assignment.id)


def update_assignment(
    db: Session, assignment_id: uuid.UUID, data: AssignmentUpdate
) -> Assignment:
    assignment = _load(db, assignment_id)
    changes = data.model_dump(exclude_unset=True)

    new_status = changes.get("status")
    status_changed = new_status is not None and new_status != assignment.status
    if status_changed and new_status not in ALLOWED_TRANSITIONS[assignment.status]:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot change status from '{assignment.status}' to '{new_status}'",
        )

    start = changes.get("start_date", assignment.start_date)
    end = changes.get("end_date", assignment.end_date)
    if end is not None and end < start:
        raise HTTPException(status_code=422, detail="End date cannot be before the start date")

    for key, value in changes.items():
        setattr(assignment, key, value)

    # Finishing the assignment ends the placement, which frees the caregiver
    # to be submitted to this facility again
    if status_changed and new_status in ("completed", "cancelled"):
        if assignment.posting.status == "hired":
            assignment.posting.status = "ended"

    db.commit()
    return _load(db, assignment.id)