import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.schemas.common import normalize_phone

Credential = Literal["CNA", "HCA", "LPN", "RN"]
Status = Literal["active", "inactive"]


class CaregiverBase(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    full_name: str = Field(min_length=2, max_length=120)
    phone: str
    email: EmailStr | None = None
    city: str = Field(min_length=1, max_length=80)
    credential: Credential
    experience_years: int = Field(default=0, ge=0, le=60)
    availability: str | None = Field(default=None, max_length=200)

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        return normalize_phone(v)


class CaregiverCreate(CaregiverBase):
    pass


class CaregiverUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone: str | None = None
    email: EmailStr | None = None
    city: str | None = Field(default=None, min_length=1, max_length=80)
    credential: Credential | None = None
    experience_years: int | None = Field(default=None, ge=0, le=60)
    availability: str | None = Field(default=None, max_length=200)
    status: Status | None = None

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str | None) -> str | None:
        return normalize_phone(v)

    @model_validator(mode="after")
    def _no_null_required(self):
        required = ("full_name", "phone", "city", "credential", "experience_years", "status")
        for name in required:
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} cannot be null")
        return self


class CaregiverOut(CaregiverBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    status: Status
    created_at: datetime