import csv
import io
from datetime import date, datetime, time
from decimal import Decimal
from typing import NamedTuple

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.timeutil import BUSINESS_TZ, business_today
from app.models.assignment import Assignment
from app.models.caregiver import Caregiver
from app.models.facility import Facility
from app.models.fee import Fee
from app.models.payment import Payment
from app.models.posting import Posting

FACILITY_TYPES = ("afh", "group_home", "assisted_living")
POSTING_STATUSES = ("pending", "interview", "hired", "declined", "withdrawn", "ended")
ASSIGNMENT_STATUSES = ("scheduled", "active", "completed", "cancelled")
SETTLED = ("paid", "waived")
ZERO = Decimal("0.00")


class Period(NamedTuple):
    label: str
    start: date
    end: date  # exclusive
    start_dt: datetime
    end_dt: datetime  # exclusive


def resolve_month(month: str | None) -> Period:
    """A calendar month in the agency's timezone; defaults to the current month."""
    if month is None:
        today = business_today()
        year, mon = today.year, today.month
    else:
        year, mon = int(month[:4]), int(month[5:7])
    start = date(year, mon, 1)
    end = date(year + 1, 1, 1) if mon == 12 else date(year, mon + 1, 1)
    return Period(
        label=f"{year:04d}-{mon:02d}",
        start=start,
        end=end,
        start_dt=datetime.combine(start, time.min, tzinfo=BUSINESS_TZ),
        end_dt=datetime.combine(end, time.min, tzinfo=BUSINESS_TZ),
    )


def _cell(value) -> str:
    """Neutralise spreadsheet formulas in user-entered text."""
    text = "" if value is None else str(value)
    if text[:1] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + text
    return text


def _to_csv(header: list[str], rows: list[list]) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(header)
    for row in rows:
        writer.writerow([_cell(value) for value in row])
    return buffer.getvalue()


def _counts(db: Session, column, allowed: tuple[str, ...]) -> dict[str, int]:
    counts = {name: 0 for name in allowed}
    for name, number in db.execute(select(column, func.count()).group_by(column)):
        counts[name] = number
    return counts


def _hire_rows(db: Session, period: Period) -> list[dict]:
    stmt = (
        select(
            Posting.hired_at,
            Caregiver.full_name,
            Facility.name,
            Facility.facility_type,
            Posting.status,
        )
        .select_from(Posting)
        .join(Caregiver, Posting.caregiver_id == Caregiver.id)
        .join(Facility, Posting.facility_id == Facility.id)
        .where(Posting.hired_at >= period.start_dt, Posting.hired_at < period.end_dt)
        .order_by(Posting.hired_at, Posting.id)
    )
    return [
        {
            "hired_on": hired_at.astimezone(BUSINESS_TZ).date(),
            "caregiver": caregiver,
            "facility": facility,
            "facility_type": facility_type,
            "posting_status": status,
        }
        for hired_at, caregiver, facility, facility_type, status in db.execute(stmt)
    ]


def placements_report(db: Session, month: str | None) -> dict:
    period = resolve_month(month)
    submitted = (
        db.scalar(
            select(func.count(Posting.id)).where(
                Posting.submitted_at >= period.start_dt, Posting.submitted_at < period.end_dt
            )
        )
        or 0
    )
    hires = _hire_rows(db, period)
    by_type = {name: 0 for name in FACILITY_TYPES}
    for hire in hires:
        by_type[hire["facility_type"]] += 1
    return {
        "month": period.label,
        "submitted": submitted,
        "hired": len(hires),
        "hires_by_facility_type": by_type,
        "postings_by_status": _counts(db, Posting.status, POSTING_STATUSES),
        "assignments_by_status": _counts(db, Assignment.status, ASSIGNMENT_STATUSES),
        "hires": hires,
    }


def placements_csv(db: Session, month: str | None) -> tuple[str, str]:
    period = resolve_month(month)
    rows = [
        [h["hired_on"], h["caregiver"], h["facility"], h["facility_type"], h["posting_status"]]
        for h in _hire_rows(db, period)
    ]
    header = ["hired_on", "caregiver", "facility", "facility_type", "posting_status"]
    return f"placements-{period.label}.csv", _to_csv(header, rows)


def revenue_report(db: Session, month: str | None) -> dict:
    period = resolve_month(month)

    invoiced_total, invoiced_count = db.execute(
        select(func.coalesce(func.sum(Fee.agreed_amount), 0), func.count(Fee.id)).where(
            Fee.invoiced_on >= period.start, Fee.invoiced_on < period.end
        )
    ).one()

    by_method = db.execute(
        select(
            Payment.method,
            func.coalesce(func.sum(Payment.amount), 0),
            func.count(Payment.id),
        )
        .where(
            Payment.voided_at.is_(None),
            Payment.paid_on >= period.start,
            Payment.paid_on < period.end,
        )
        .group_by(Payment.method)
        .order_by(Payment.method)
    ).all()
    collected_total = sum((Decimal(str(total)) for _, total, _ in by_method), ZERO)
    payments_count = sum(count for _, _, count in by_method)

    open_fees = (Fee.waived.is_(False), Fee.payment_status.notin_(SETTLED))
    balance = func.coalesce(func.sum(Fee.agreed_amount - Fee.amount_paid), 0)
    outstanding_total, outstanding_count = db.execute(
        select(balance, func.count(Fee.id)).where(*open_fees)
    ).one()
    overdue_total, overdue_count = db.execute(
        select(balance, func.count(Fee.id)).where(
            *open_fees, Fee.due_date.is_not(None), Fee.due_date < business_today()
        )
    ).one()

    return {
        "month": period.label,
        "invoiced_total": invoiced_total,
        "invoiced_count": invoiced_count,
        "collected_total": collected_total,
        "payments_count": payments_count,
        "collected_by_method": [
            {"method": method, "total": total, "count": count}
            for method, total, count in by_method
        ],
        "outstanding_total": outstanding_total,
        "outstanding_count": outstanding_count,
        "overdue_total": overdue_total,
        "overdue_count": overdue_count,
    }


def revenue_csv(db: Session, month: str | None) -> tuple[str, str]:
    period = resolve_month(month)
    stmt = (
        select(
            Payment.paid_on,
            Caregiver.full_name,
            Facility.name,
            Payment.amount,
            Payment.method,
            Payment.reference,
        )
        .select_from(Payment)
        .join(Fee, Payment.fee_id == Fee.id)
        .join(Posting, Fee.posting_id == Posting.id)
        .join(Caregiver, Posting.caregiver_id == Caregiver.id)
        .join(Facility, Posting.facility_id == Facility.id)
        .where(
            Payment.voided_at.is_(None),
            Payment.paid_on >= period.start,
            Payment.paid_on < period.end,
        )
        .order_by(Payment.paid_on, Payment.created_at)
    )
    rows = [list(row) for row in db.execute(stmt)]
    header = ["paid_on", "caregiver", "facility", "amount", "method", "reference"]
    return f"revenue-{period.label}.csv", _to_csv(header, rows)