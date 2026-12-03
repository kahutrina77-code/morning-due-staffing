import csv
import io
import uuid
from datetime import timedelta
from decimal import Decimal

import pytest

from app.core.timeutil import business_today
from app.models.posting import Posting


def D(value) -> Decimal:
    return Decimal(str(value))


THIS_MONTH = business_today().strftime("%Y-%m")
PREVIOUS_MONTH = (business_today().replace(day=1) - timedelta(days=1)).strftime("%Y-%m")


def _fee(owner_client, new_posting, amount, **extra) -> dict:
    posting = new_posting("hired")
    r = owner_client.post(
        "/api/v1/fees", json={"posting_id": posting["id"], "agreed_amount": amount, **extra}
    )
    assert r.status_code == 201, r.text
    return r.json()


def _pay(client, fee_id: str, amount: str, paid_on: str, method: str = "check") -> dict:
    r = client.post(
        f"/api/v1/fees/{fee_id}/payments",
        json={"amount": amount, "paid_on": paid_on, "method": method},
    )
    assert r.status_code == 201, r.text
    return r.json()


def _revenue(client, month: str) -> dict:
    r = client.get("/api/v1/reports/revenue", params={"month": month})
    assert r.status_code == 200, r.text
    return r.json()


def _rows(response) -> list[list[str]]:
    return list(csv.reader(io.StringIO(response.text)))


def test_requires_login(client):
    assert client.get("/api/v1/reports/placements").status_code == 401
    assert client.get("/api/v1/reports/revenue").status_code == 401


def test_staff_sees_placements_but_not_revenue(staff_client):
    assert staff_client.get("/api/v1/reports/placements").status_code == 200
    assert staff_client.get("/api/v1/reports/placements.csv").status_code == 200
    assert staff_client.get("/api/v1/reports/revenue").status_code == 403
    assert staff_client.get("/api/v1/reports/revenue.csv").status_code == 403


@pytest.mark.parametrize("month", ["2026-13", "abc", "1999-05", "2026-1"])
def test_month_must_be_valid(staff_client, month):
    r = staff_client.get("/api/v1/reports/placements", params={"month": month})
    assert r.status_code == 422


def test_placements_report_counts(staff_client, new_posting):
    new_posting("pending")
    new_posting("hired")
    new_posting("hired")

    r = staff_client.get("/api/v1/reports/placements", params={"month": THIS_MONTH}).json()
    assert r["month"] == THIS_MONTH
    assert r["submitted"] == 3
    assert r["hired"] == 2
    assert r["hires_by_facility_type"] == {"afh": 2, "group_home": 0, "assisted_living": 0}
    assert r["postings_by_status"]["pending"] == 1
    assert r["postings_by_status"]["hired"] == 2
    assert r["postings_by_status"]["declined"] == 0
    assert len(r["hires"]) == 2

    earlier = staff_client.get(
        "/api/v1/reports/placements", params={"month": PREVIOUS_MONTH}
    ).json()
    assert earlier["submitted"] == 0
    assert earlier["hired"] == 0


def test_placements_csv_and_formula_protection(staff_client, new_posting):
    new_posting("hired", facility_name="=SUM(1)")
    new_posting("hired")

    r = staff_client.get("/api/v1/reports/placements.csv", params={"month": THIS_MONTH})
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/csv")
    assert f"placements-{THIS_MONTH}.csv" in r.headers["content-disposition"]

    rows = _rows(r)
    assert rows[0] == ["hired_on", "caregiver", "facility", "facility_type", "posting_status"]
    assert len(rows) == 3
    facilities = {row[2] for row in rows[1:]}
    assert "'=SUM(1)" in facilities
    assert "=SUM(1)" not in facilities


def test_hired_at_is_stamped_when_hired(staff_client, new_posting, db):
    pending = new_posting("pending")
    hired = new_posting("hired")
    assert db.get(Posting, uuid.UUID(pending["id"])).hired_at is None
    assert db.get(Posting, uuid.UUID(hired["id"])).hired_at is not None


def test_revenue_report_totals(owner_client, new_posting):
    first = _fee(
        owner_client, new_posting, "1000.00", invoiced_on="2026-11-02", due_date="2020-01-01"
    )
    second = _fee(owner_client, new_posting, "500.00", invoiced_on="2026-10-01")
    _pay(owner_client, first["id"], "400.00", "2026-11-05", "check")
    _pay(owner_client, second["id"], "500.00", "2026-10-15", "ach")

    november = _revenue(owner_client, "2026-11")
    assert D(november["invoiced_total"]) == Decimal("1000.00")
    assert november["invoiced_count"] == 1
    assert D(november["collected_total"]) == Decimal("400.00")
    assert november["payments_count"] == 1
    methods = november["collected_by_method"]
    assert len(methods) == 1
    assert methods[0]["method"] == "check"
    assert D(methods[0]["total"]) == Decimal("400.00")
    assert methods[0]["count"] == 1
    # Outstanding and overdue are as of today: only the first fee still owes money
    assert D(november["outstanding_total"]) == Decimal("600.00")
    assert november["outstanding_count"] == 1
    assert D(november["overdue_total"]) == Decimal("600.00")
    assert november["overdue_count"] == 1

    october = _revenue(owner_client, "2026-10")
    assert D(october["invoiced_total"]) == Decimal("500.00")
    assert D(october["collected_total"]) == Decimal("500.00")
    assert october["collected_by_method"][0]["method"] == "ach"

    quiet = _revenue(owner_client, "2026-09")
    assert D(quiet["invoiced_total"]) == 0
    assert D(quiet["collected_total"]) == 0
    assert quiet["collected_by_method"] == []


def test_voided_payments_are_not_collected(owner_client, new_posting):
    fee = _fee(owner_client, new_posting, "1000.00")
    payment = _pay(owner_client, fee["id"], "400.00", "2026-11-05")
    assert _revenue(owner_client, "2026-11")["payments_count"] == 1

    voided = owner_client.post(
        f"/api/v1/fees/{fee['id']}/payments/{payment['id']}/void",
        json={"reason": "Check bounced"},
    )
    assert voided.status_code == 200

    november = _revenue(owner_client, "2026-11")
    assert D(november["collected_total"]) == 0
    assert november["payments_count"] == 0
    assert D(november["outstanding_total"]) == Decimal("1000.00")


def test_waived_fees_are_not_outstanding(owner_client, new_posting):
    fee = _fee(owner_client, new_posting, "1000.00", due_date="2020-01-01")
    assert _revenue(owner_client, "2026-11")["outstanding_count"] == 1

    owner_client.patch(f"/api/v1/fees/{fee['id']}", json={"waived": True})
    november = _revenue(owner_client, "2026-11")
    assert november["outstanding_count"] == 0
    assert D(november["outstanding_total"]) == 0
    assert november["overdue_count"] == 0


def test_revenue_csv_lists_only_live_payments_in_the_month(owner_client, new_posting):
    fee = _fee(owner_client, new_posting, "1000.00")
    _pay(owner_client, fee["id"], "400.00", "2026-11-05")
    bounced = _pay(owner_client, fee["id"], "100.00", "2026-11-06")
    _pay(owner_client, fee["id"], "50.00", "2026-10-20")
    owner_client.post(
        f"/api/v1/fees/{fee['id']}/payments/{bounced['id']}/void",
        json={"reason": "Check bounced"},
    )

    r = owner_client.get("/api/v1/reports/revenue.csv", params={"month": "2026-11"})
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/csv")
    assert "revenue-2026-11.csv" in r.headers["content-disposition"]

    rows = _rows(r)
    assert rows[0] == ["paid_on", "caregiver", "facility", "amount", "method", "reference"]
    assert len(rows) == 2
    assert rows[1][0] == "2026-11-05"
    assert D(rows[1][3]) == Decimal("400.00")
    assert rows[1][4] == "check"