from datetime import date
from decimal import Decimal

from pydantic import BaseModel


class PlacementHire(BaseModel):
    hired_on: date
    caregiver: str
    facility: str
    facility_type: str
    posting_status: str


class PlacementsReport(BaseModel):
    month: str
    submitted: int
    hired: int
    hires_by_facility_type: dict[str, int]
    # These two are a snapshot as of now, not limited to the month
    postings_by_status: dict[str, int]
    assignments_by_status: dict[str, int]
    hires: list[PlacementHire]


class MethodTotal(BaseModel):
    method: str
    total: Decimal
    count: int


class RevenueReport(BaseModel):
    month: str
    invoiced_total: Decimal
    invoiced_count: int
    collected_total: Decimal
    payments_count: int
    collected_by_method: list[MethodTotal]
    # Outstanding and overdue are as of today, not limited to the month
    outstanding_total: Decimal
    outstanding_count: int
    overdue_total: Decimal
    overdue_count: int