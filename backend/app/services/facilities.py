import uuid

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.facility import Facility
from app.models.user import User
from app.schemas.facility import FacilityCreate, FacilityUpdate

SIMILARITY_THRESHOLD = 0.3


def _search_filter(q: str):
    return or_(
        Facility.name.icontains(q, autoescape=True),
        Facility.city.icontains(q, autoescape=True),
        func.similarity(Facility.name, q) > SIMILARITY_THRESHOLD,
    )


def list_facilities(
    db: Session,
    *,
    q: str | None,
    facility_type: str | None,
    status: str | None,
    limit: int,
    offset: int,
) -> tuple[list[Facility], int]:
    stmt = select(Facility)
    if q:
        stmt = stmt.where(_search_filter(q))
    if facility_type:
        stmt = stmt.where(Facility.facility_type == facility_type)
    if status:
        stmt = stmt.where(Facility.status == status)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0

    order = [func.similarity(Facility.name, q).desc()] if q else []
    stmt = stmt.order_by(*order, Facility.name).limit(limit).offset(offset)
    return list(db.scalars(stmt)), total


def get_facility(db: Session, facility_id: uuid.UUID) -> Facility:
    facility = db.get(Facility, facility_id)
    if facility is None:
        raise HTTPException(status_code=404, detail="Facility not found")
    return facility


def _duplicate_exists(
    db: Session, name: str, city: str, exclude_id: uuid.UUID | None = None
) -> bool:
    stmt = select(Facility.id).where(
        func.lower(Facility.name) == name.lower(),
        func.lower(Facility.city) == city.lower(),
    )
    if exclude_id:
        stmt = stmt.where(Facility.id != exclude_id)
    return db.scalar(stmt) is not None


def create_facility(db: Session, data: FacilityCreate, actor: User) -> Facility:
    if _duplicate_exists(db, data.name, data.city):
        raise HTTPException(409, "A facility with this name already exists in that city")
    facility = Facility(**data.model_dump(), created_by=actor.id)
    db.add(facility)
    db.commit()
    db.refresh(facility)
    return facility


def update_facility(db: Session, facility: Facility, data: FacilityUpdate) -> Facility:
    changes = data.model_dump(exclude_unset=True)
    if "name" in changes or "city" in changes:
        new_name = changes.get("name", facility.name)
        new_city = changes.get("city", facility.city)
        if _duplicate_exists(db, new_name, new_city, exclude_id=facility.id):
            raise HTTPException(409, "A facility with this name already exists in that city")
    for key, value in changes.items():
        setattr(facility, key, value)
    db.commit()
    db.refresh(facility)
    return facility