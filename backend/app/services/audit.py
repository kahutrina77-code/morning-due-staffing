import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog
from app.models.user import User


def _changes(entry: AuditLog) -> list[dict]:
    old = entry.old_data or {}
    new = entry.new_data or {}
    fields = sorted(set(old) | set(new))
    if entry.action == "UPDATE":
        fields = [name for name in fields if old.get(name) != new.get(name)]
    return [{"field": name, "old": old.get(name), "new": new.get(name)} for name in fields]


def list_audit(
    db: Session,
    *,
    table_name: str | None,
    row_id: str | None,
    changed_by: uuid.UUID | None,
    action: str | None,
    limit: int,
    offset: int,
) -> tuple[list[dict], int]:
    conditions = []
    if table_name:
        conditions.append(AuditLog.table_name == table_name)
    if row_id:
        conditions.append(AuditLog.row_id == row_id)
    if changed_by:
        conditions.append(AuditLog.changed_by == changed_by)
    if action:
        conditions.append(AuditLog.action == action)

    count_stmt = select(func.count(AuditLog.id))
    list_stmt = select(AuditLog, User.full_name).outerjoin(User, AuditLog.changed_by == User.id)
    for condition in conditions:
        count_stmt = count_stmt.where(condition)
        list_stmt = list_stmt.where(condition)

    total = db.scalar(count_stmt) or 0
    list_stmt = list_stmt.order_by(AuditLog.id.desc()).limit(limit).offset(offset)

    items = [
        {
            "id": entry.id,
            "changed_at": entry.changed_at,
            "table_name": entry.table_name,
            "row_id": entry.row_id,
            "action": entry.action,
            "changed_by": entry.changed_by,
            "changed_by_name": name,
            "changes": _changes(entry),
        }
        for entry, name in db.execute(list_stmt)
    ]
    return items, total