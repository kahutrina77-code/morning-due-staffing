import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

PostingStatus = Literal["pending", "interview", "hired", "declined", "withdrawn", "ended"]


class PostingCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    caregiver_id: uuid.UUID
    facility_id: uuid.UUID
    notes: str | None = Field(default=None, max_length=1000)
    confirm_resubmission: bool = False
    confirm_expired_documents: bool = False


class PostingUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    status: PostingStatus | None = None
    notes: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def _check(self):
        if not self.model_fields_set:
            raise ValueError("Provide status and/or notes")
        if "status" in self.model_fields_set and self.status is None:
            raise ValueError("status cannot be null")
        return self


class CaregiverRef(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str


class FacilityRef(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str


class UserRef(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str


class PostingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    caregiver: CaregiverRef
    facility: FacilityRef
    submitter: UserRef | None
    status: PostingStatus
    notes: str | None
    sent_with_expired_documents: bool
    submitted_at: datetime
    updated_at: datetime


class PostingHistoryItem(PostingOut):
    # 1 = the first facility this caregiver was ever submitted to
    sequence: int = 0


class PostingRef(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    status: PostingStatus
    caregiver: CaregiverRef
    facility: FacilityRef