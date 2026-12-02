import re
import uuid

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.caregiver import Caregiver
from app.models.user import User
from app.schemas.caregiver import CaregiverCreate, CaregiverUpdate

SIMILARITY_THRESHOLD = 0.3


def _search_filter(q: str):
    conditions = [
        Caregiver.full_name.icontains(q, autoescape=True),
        func.similarity(Caregiver.full_name, q) > SIMILARITY_THRESHOLD,
    ]
    digits = re.sub(r"\D", "", q)
    if len(digits) >= 4:
        conditions.append(Caregiver.phone.contains(digits))
    return or_(*conditions)


def list_caregivers(
    db: Session,
    *,
    q: str | None,
    credential: str | None,
    status: str | None,
    limit: int,
    offset: int,
) -> tuple[list[Caregiver], int]:
    stmt = select(Caregiver)
    if q:
        stmt = stmt.where(_search_filter(q))
    if credential:
        stmt = stmt.where(Caregiver.credential == credential)
    if status:
        stmt = stmt.where(Caregiver.status == status)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0

    order = [func.similarity(Caregiver.full_name, q).desc()] if q else []
    stmt = stmt.order_by(*order, Caregiver.full_name).limit(limit).offset(offset)
    return list(db.scalars(stmt)), total


def get_caregiver(db: Session, caregiver_id: uuid.UUID) -> Caregiver:
    caregiver = db.get(Caregiver, caregiver_id)
    if caregiver is None:
        raise HTTPException(status_code=404, detail="Caregiver not found")
    return caregiver


def _phone_taken(db: Session, phone: str, exclude_id: uuid.UUID | None = None) -> bool:
    stmt = select(Caregiver.id).where(Caregiver.phone == phone)
    if exclude_id:
        stmt = stmt.where(Caregiver.id != exclude_id)
    return db.scalar(stmt) is not None


def create_caregiver(db: Session, data: CaregiverCreate, actor: User) -> Caregiver:
    if _phone_taken(db, data.phone):
        raise HTTPException(409, "A caregiver with this phone number already exists")
    caregiver = Caregiver(**data.model_dump(), created_by=actor.id)
    db.add(caregiver)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "A caregiver with this phone number already exists")
    db.refresh(caregiver)
    return caregiver


def update_caregiver(db: Session, caregiver: Caregiver, data: CaregiverUpdate) -> Caregiver:
    changes = data.model_dump(exclude_unset=True)
    if "phone" in changes and _phone_taken(db, changes["phone"], exclude_id=caregiver.id):
        raise HTTPException(409, "A caregiver with this phone number already exists")
    for key, value in changes.items():
        setattr(caregiver, key, value)
    db.commit()
    db.refresh(caregiver)
    return caregiver