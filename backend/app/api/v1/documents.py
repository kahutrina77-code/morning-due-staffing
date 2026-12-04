import re
import uuid
from datetime import date
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, Form, Query, Response, UploadFile
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_role
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import Page
from app.schemas.document import (
    DocumentOut,
    DocumentType,
    DocumentUpdate,
    DocumentWithCaregiver,
)
from app.services import documents as service
from app.services.documents import MAX_BYTES
from app.services.storage import LocalStorage, get_storage

router = APIRouter(tags=["documents"])


def _content_disposition(filename: str) -> str:
    fallback = re.sub(r"[^A-Za-z0-9._ -]", "_", filename).strip() or "document"
    quoted = quote(filename)
    return f'attachment; filename="{fallback}"; filename*=UTF-8\'\'{quoted}'


@router.post(
    "/caregivers/{caregiver_id}/documents", response_model=DocumentOut, status_code=201
)
def upload_document(
    caregiver_id: uuid.UUID,
    doc_type: DocumentType = Form(...),
    label: str | None = Form(default=None, max_length=120),
    issued_on: date | None = Form(default=None),
    expires_on: date | None = Form(default=None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    storage: LocalStorage = Depends(get_storage),
):
    data = file.file.read(MAX_BYTES + 1)
    return service.create_document(
        db,
        storage,
        caregiver_id,
        doc_type=doc_type,
        label=(label or "").strip() or None,
        issued_on=issued_on,
        expires_on=expires_on,
        filename=file.filename,
        data=data,
        actor=user,
    )


@router.get("/caregivers/{caregiver_id}/documents", response_model=list[DocumentOut])
def list_caregiver_documents(
    caregiver_id: uuid.UUID,
    include_archived: bool = False,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.list_for_caregiver(db, caregiver_id, include_archived)


# Declared before /documents/{document_id} so "expiring" is not read as an id
@router.get("/documents/expiring", response_model=Page[DocumentWithCaregiver])
def expiring_documents(
    within_days: int = Query(default=30, ge=0, le=365),
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    items, total = service.list_expiring(
        db, within_days=within_days, limit=limit, offset=offset
    )
    return {"items": items, "total": total}


@router.get("/documents/{document_id}", response_model=DocumentOut)
def get_document(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.get_document(db, document_id)


@router.get("/documents/{document_id}/download")
def download_document(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    storage: LocalStorage = Depends(get_storage),
):
    document, content = service.read_file(db, storage, document_id)
    return Response(
        content=content,
        media_type=document.content_type,
        headers={
            "Content-Disposition": _content_disposition(document.original_filename),
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )


@router.patch("/documents/{document_id}", response_model=DocumentOut)
def update_document(
    document_id: uuid.UUID,
    body: DocumentUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return service.update_document(db, document_id, body)


@router.delete("/documents/{document_id}", status_code=204)
def purge_document(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(require_role("owner")),
    storage: LocalStorage = Depends(get_storage),
):
    service.purge_document(db, storage, document_id)
    return Response(status_code=204)