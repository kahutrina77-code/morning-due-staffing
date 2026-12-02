import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.posting import PostingRef

Shift = Literal["day", "evening", "night", "overnight", "flexible"]
AssignmentStatus = Literal["scheduled", "active", "completed", "cancelled"]
PayRate = Annotated[Decimal, Field(gt=0, le=500, max_digits=5, decimal_places=2)]


class AssignmentCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    posting_id: uuid.UUID
    start_date: date
    end_date: date | None = None
    shift: Shift
    pay_rate: PayRate
    schedule: str | None = Field(default=None, max_length=300)
    notes: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def _dates(self):
        if self.end_date is not None and self.end_date < self.start_date:
            raise ValueError("end_date cannot be before start_date")
        return self


class AssignmentUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    start_date: date | None = None
    end_date: date | None = None
    shift: Shift | None = None
    pay_rate: PayRate | None = None
    schedule: str | None = Field(default=None, max_length=300)
    notes: str | None = Field(default=None, max_length=1000)
    status: AssignmentStatus | None = None

    @model_validator(mode="after")
    def _check(self):
        if not self.model_fields_set:
            raise ValueError("Provide at least one field to change")
        for name in ("start_date", "shift", "pay_rate", "status"):
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} cannot be null")
        return self


class AssignmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    posting: PostingRef
    start_date: date
    end_date: date | None
    shift: Shift
    pay_rate: Decimal
    schedule: str | None
    status: AssignmentStatus
    notes: str | None
    created_at: datetime
    updated_at: datetime