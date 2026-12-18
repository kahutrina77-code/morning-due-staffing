import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel

AuditAction = Literal["INSERT", "UPDATE", "DELETE"]
AuditTable = Literal[
    "users",
    "caregivers",
    "facilities",
    "postings",
    "assignments",
    "fees",
    "payments",
    "documents",
]


class FieldChange(BaseModel):
    field: str
    old: Any = None
    new: Any = None


class AuditEntryOut(BaseModel):
    id: int
    changed_at: datetime
    table_name: str
    row_id: str
    action: AuditAction
    changed_by: uuid.UUID | None
    changed_by_name: str | None
    changes: list[FieldChange]