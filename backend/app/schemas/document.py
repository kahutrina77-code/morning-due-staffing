import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.posting import CaregiverRef

DocumentType = Literal[
    "certification",
    "background_check",
    "tb_test",
    "cpr_first_aid",
    "training",
    "identification",
    "work_authorization",
    "reference",
    "other",
]
ExpiryStatus = Literal["none", "valid", "expiring_soon", "expired"]


class DocumentUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    doc_type: DocumentType | None = None
    label: str | None = Field(default=None, max_length=120)
    issued_on: date | None = None
    expires_on: date | None = None
    archived: bool | None = None

    @model_validator(mode="after")
    def _check(self):
        if not self.model_fields_set:
            raise ValueError("Provide at least one field to change")
        for name in ("doc_type", "archived"):
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} cannot be null")
        return self


class DocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    caregiver_id: uuid.UUID
    doc_type: DocumentType
    label: str | None
    issued_on: date | None
    expires_on: date | None
    original_filename: str
    content_type: str
    size_bytes: int
    archived: bool
    archived_at: datetime | None
    expiry_status: ExpiryStatus
    uploaded_at: datetime


class DocumentWithCaregiver(DocumentOut):
    caregiver: CaregiverRef