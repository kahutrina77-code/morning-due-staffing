import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.posting import PostingRef

PaymentStatus = Literal["pending", "invoiced", "partially_paid", "paid", "waived"]
AgreedAmount = Annotated[Decimal, Field(gt=0, max_digits=8, decimal_places=2)]


class FeeCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    posting_id: uuid.UUID
    agreed_amount: AgreedAmount
    invoiced_on: date | None = None
    due_date: date | None = None
    followup_due: date | None = None
    notes: str | None = Field(default=None, max_length=1000)


class FeeUpdate(BaseModel):
    # forbid: sending amount_paid (now ledger-driven) is an error, not silently ignored
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    agreed_amount: AgreedAmount | None = None
    invoiced_on: date | None = None
    due_date: date | None = None
    followup_due: date | None = None
    waived: bool | None = None
    notes: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def _check(self):
        if not self.model_fields_set:
            raise ValueError("Provide at least one field to change")
        for name in ("agreed_amount", "waived"):
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} cannot be null")
        return self


class FeeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    posting: PostingRef
    agreed_amount: Decimal
    amount_paid: Decimal
    balance: Decimal
    payment_status: PaymentStatus
    waived: bool
    invoiced_on: date | None
    due_date: date | None
    followup_due: date | None
    is_overdue: bool
    notes: str | None
    created_at: datetime
    updated_at: datetime