import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.timeutil import business_today

PaymentMethod = Literal["check", "ach", "cash", "card", "other"]
PaymentAmount = Annotated[Decimal, Field(gt=0, max_digits=8, decimal_places=2)]


class PaymentCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    amount: PaymentAmount
    paid_on: date
    method: PaymentMethod
    reference: str | None = Field(default=None, max_length=100)
    notes: str | None = Field(default=None, max_length=500)

    @field_validator("paid_on")
    @classmethod
    def _not_in_the_future(cls, value: date) -> date:
        if value > business_today():
            raise ValueError("paid_on cannot be in the future")
        return value


class PaymentVoid(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    reason: str = Field(min_length=3, max_length=300)


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    fee_id: uuid.UUID
    amount: Decimal
    paid_on: date
    method: PaymentMethod
    reference: str | None
    notes: str | None
    voided: bool
    voided_at: datetime | None
    void_reason: str | None
    created_at: datetime