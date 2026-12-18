import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.db.session import get_db
from app.schemas.audit import AuditAction, AuditEntryOut, AuditTable
from app.schemas.common import Page
from app.services import audit as service

router = APIRouter(
    prefix="/audit", tags=["audit"], dependencies=[Depends(require_role("owner"))]
)


@router.get("", response_model=Page[AuditEntryOut])
def list_audit(
    table_name: AuditTable | None = None,
    row_id: str | None = Query(default=None, max_length=64),
    changed_by: uuid.UUID | None = None,
    action: AuditAction | None = None,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = service.list_audit(
        db,
        table_name=table_name,
        row_id=row_id,
        changed_by=changed_by,
        action=action,
        limit=limit,
        offset=offset,
    )
    return {"items": items, "total": total}