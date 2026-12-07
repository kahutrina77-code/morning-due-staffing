import hashlib
import os
import re
import uuid
from datetime import date, datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, contains_eager, joinedload

from app.core.timeutil import business_today
from app.models.caregiver import Caregiver
from app.models.document import Document
from app.models.user import User
from app.schemas.document import DocumentUpdate
from app.services.storage import LocalStorage

MAX_BYTES = 10 * 1024 * 1024


def sniff_type(data: bytes) -> str | None:
    """Decide the file type from its content, never from its name."""
    if b"%PDF-" in data[:1024]:
        return "application/pdf"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    return None


def clean_filename(name: str | None) -> str:
    base = os.path.basename((name or "").replace("\\", "/"))
    base = re.sub(r"[\x00-\x1f\x7f]", "", base).strip()
    return base[:255] or "document"


def _load(db: Session, document_id: uuid.UUID) -> Document:
    stmt = (
        select(Document)
        .where(Document.id == document_id)
        .options(joinedload(Document.caregiver))
        .execution_options(populate_existing=True)
    )
    document = db.scalars(stmt).unique().first()
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")
    return document


def get_document(db: Session, document_id: uuid.UUID) -> Document:
    return _load(db, document_id)


def list_for_caregiver(
    db: Session, caregiver_id: uuid.UUID, include_archived: bool
) -> list[Document]:
    if db.get(Caregiver, caregiver_id) is None:
        raise HTTPException(status_code=404, detail="Caregiver not found")
    stmt = (
        select(Document)
        .where(Document.caregiver_id == caregiver_id)
        .options(joinedload(Document.caregiver))
        .order_by(Document.uploaded_at.desc(), Document.id)
    )
    if not include_archived:
        stmt = stmt.where(Document.archived_at.is_(None))
    return list(db.scalars(stmt).unique())


def list_expiring(
    db: Session, *, within_days: int, limit: int, offset: int
) -> tuple[list[Document], int]:
    cutoff = business_today() + timedelta(days=within_days)
    conditions = (
        Document.archived_at.is_(None),
        Document.expires_on.is_not(None),
        Document.expires_on <= cutoff,
        Caregiver.status == "active",
    )
    total = (
        db.scalar(
            select(func.count(Document.id))
            .select_from(Document)
            .join(Caregiver, Document.caregiver_id == Caregiver.id)
            .where(*conditions)
        )
        or 0
    )
    stmt = (
        select(Document)
        .join(Caregiver, Document.caregiver_id == Caregiver.id)
        .options(contains_eager(Document.caregiver))
        .where(*conditions)
        .order_by(Document.expires_on, Document.id)
        .limit(limit)
        .offset(offset)
    )
    return list(db.scalars(stmt)), total


def _check_dates(issued_on: date | None, expires_on: date | None) -> None:
    if issued_on and expires_on and expires_on < issued_on:
        raise HTTPException(422, "The expiry date cannot be before the issue date")


def create_document(
    db: Session,
    storage: LocalStorage,
    caregiver_id: uuid.UUID,
    *,
    doc_type: str,
    label: str | None,
    issued_on: date | None,
    expires_on: date | None,
    filename: str | None,
    data: bytes,
    actor: User,
) -> Document:
    if db.get(Caregiver, caregiver_id) is None:
        raise HTTPException(status_code=404, detail="Caregiver not found")
    _check_dates(issued_on, expires_on)

    if not data:
        raise HTTPException(422, "The file is empty")
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "The file is larger than 10 MB")
    content_type = sniff_type(data)
    if content_type is None:
        raise HTTPException(415, "Only PDF, JPEG and PNG files are accepted")

    digest = hashlib.sha256(data).hexdigest()
    duplicate = db.scalar(
        select(Document.id).where(
            Document.caregiver_id == caregiver_id,
            Document.sha256 == digest,
            Document.archived_at.is_(None),
        )
    )
    if duplicate is not None:
        raise HTTPException(409, "This exact file is already on file for this caregiver")

    key = f"caregivers/{caregiver_id}/{uuid.uuid4().hex}"
    storage.put(key, data)
    document = Document(
        caregiver_id=caregiver_id,
        doc_type=doc_type,
        label=label,
        issued_on=issued_on,
        expires_on=expires_on,
        original_filename=clean_filename(filename),
        content_type=content_type,
        size_bytes=len(data),
        sha256=digest,
        storage_key=key,
        uploaded_by=actor.id,
    )
    db.add(document)
    try:
        db.commit()
    except Exception:
        db.rollback()
        storage.delete(key)  # don't leave an orphan file behind
        raise
    return _load(db, document.id)


def update_document(db: Session, document_id: uuid.UUID, data: DocumentUpdate) -> Document:
    document = _load(db, document_id)
    changes = data.model_dump(exclude_unset=True)
    archived = changes.pop("archived", None)

    _check_dates(
        changes.get("issued_on", document.issued_on),
        changes.get("expires_on", document.expires_on),
    )
    for key, value in changes.items():
        setattr(document, key, value)

    if archived is True and document.archived_at is None:
        document.archived_at = datetime.now(timezone.utc)
    elif archived is False:
        document.archived_at = None

    db.commit()
    return _load(db, document.id)


def read_file(
    db: Session, storage: LocalStorage, document_id: uuid.UUID
) -> tuple[Document, bytes]:
    document = _load(db, document_id)
    try:
        content = storage.get(document.storage_key)
    except FileNotFoundError:
        raise HTTPException(500, "The stored file is missing. Contact the administrator.")
    return document, content


def purge_document(db: Session, storage: LocalStorage, document_id: uuid.UUID) -> None:
    document = _load(db, document_id)
    key = document.storage_key
    db.delete(document)
    db.commit()
    try:
        storage.delete(key)
    except OSError:
        pass  # the record is gone; a leftover file is harmless and invisible

def expired_documents(db: Session, caregiver_id: uuid.UUID) -> list[Document]:
    """Unarchived documents whose expiry date has passed, oldest first."""
    stmt = (
        select(Document)
        .where(
            Document.caregiver_id == caregiver_id,
            Document.archived_at.is_(None),
            Document.expires_on.is_not(None),
            Document.expires_on < business_today(),
        )
        .order_by(Document.expires_on, Document.id)
    )
    return list(db.scalars(stmt))