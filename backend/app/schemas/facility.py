import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.schemas.common import normalize_phone

FacilityType = Literal["afh", "group_home", "assisted_living"]
Status = Literal["active", "inactive"]


class FacilityBase(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=2, max_length=160)
    facility_type: FacilityType
    manager_name: str = Field(min_length=2, max_length=120)
    phone: str
    email: EmailStr | None = None
    address: str = Field(min_length=1, max_length=255)
    city: str = Field(min_length=1, max_length=80)

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        return normalize_phone(v)


class FacilityCreate(FacilityBase):
    pass


class FacilityUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str | None = Field(default=None, min_length=2, max_length=160)
    facility_type: FacilityType | None = None
    manager_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = None
    email: EmailStr | None = None
    address: str | None = Field(default=None, min_length=1, max_length=255)
    city: str | None = Field(default=None, min_length=1, max_length=80)
    status: Status | None = None

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str | None) -> str | None:
        return normalize_phone(v)

    @model_validator(mode="after")
    def _no_null_required(self):
        required = ("name", "facility_type", "manager_name", "phone", "address", "city", "status")
        for name in required:
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} cannot be null")
        return self


class FacilityOut(FacilityBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    status: Status
    created_at: datetime