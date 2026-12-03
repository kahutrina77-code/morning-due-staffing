import uuid
from decimal import Decimal

import pytest
from sqlalchemy import select

from app.models.audit_log import AuditLog


def D(value) -> Decimal:
    return Decimal(str(value))


def _create(client, posting_id: str, **extra):
    body = {"posting_id": posting_id, "agreed_amount": "1500.00", **extra}
    return client.post("/api/v1/fees", json=body)


def _patch(client, fee_id: str, **fields):
    return client.patch(f"/api/v1/fees/{fee_id}", json=fields)


def _pay(client, fee_id: str, amount: str):
    r = client.post(
        f"/api/v1/fees/{fee_id}/payments",
        json={"amount": amount, "paid_on": "2026-11-05", "method": "check"},
    )
    assert r.status_code == 201, r.text
    return r


def _get(client, fee_id: str) -> dict:
    return client.get(f"/api/v1/fees/{fee_id}").json()


def test_requires_login(client):
    assert client.get("/api/v1/fees").status_code == 401


def test_staff_is_blocked_from_every_fee_route(staff_client, new_posting):
    posting = new_posting("hired")
    fake = str(uuid.uuid4())
    assert staff_client.get("/api/v1/fees").status_code == 403
    assert _create(staff_client, posting["id"]).status_code == 403
    assert staff_client.get(f"/api/v1/fees/{fake}").status_code == 403
    assert staff_client.patch(f"/api/v1/fees/{fake}", json={"notes": "x"}).status_code == 403


def test_owner_creates_fee_for_hired_posting(owner_client, new_posting):
    posting = new_posting("hired")
    r = _create(owner_client, posting["id"], due_date="2099-12-31", notes="Net 30")
    assert r.status_code == 201
    body = r.json()
    assert body["payment_status"] == "pending"
    assert D(body["agreed_amount"]) == Decimal("1500.00")
    assert D(body["amount_paid"]) == 0
    assert D(body["balance"]) == Decimal("1500.00")
    assert body["waived"] is False
    assert body["is_overdue"] is False
    assert body["posting"]["caregiver"]["full_name"] == posting["caregiver"]["full_name"]


@pytest.mark.parametrize(
    "status,expected", [("hired", 201), ("ended", 201), ("pending", 409), ("declined", 409)]
)
def test_fee_only_for_hired_or_ended_placements(owner_client, new_posting, status, expected):
    posting = new_posting(status)
    assert _create(owner_client, posting["id"]).status_code == expected


def test_one_fee_per_placement(owner_client, new_posting):
    posting = new_posting("hired")
    assert _create(owner_client, posting["id"]).status_code == 201
    assert _create(owner_client, posting["id"]).status_code == 409


def test_unknown_posting_returns_404(owner_client):
    assert _create(owner_client, str(uuid.uuid4())).status_code == 404


@pytest.mark.parametrize(
    "extra",
    [{"agreed_amount": "0"}, {"agreed_amount": "-10"}, {"agreed_amount": "10.999"}],
)
def test_invalid_amount_is_rejected(owner_client, new_posting, extra):
    posting = new_posting("hired")
    assert _create(owner_client, posting["id"], **extra).status_code == 422


def test_payment_status_follows_the_ledger(owner_client, new_posting):
    fee = _create(owner_client, new_posting("hired")["id"]).json()
    assert fee["payment_status"] == "pending"

    invoiced = _patch(owner_client, fee["id"], invoiced_on="2026-12-01").json()
    assert invoiced["payment_status"] == "invoiced"

    _pay(owner_client, fee["id"], "500.00")
    partial = _get(owner_client, fee["id"])
    assert partial["payment_status"] == "partially_paid"
    assert D(partial["balance"]) == Decimal("1000.00")

    _pay(owner_client, fee["id"], "1000.00")
    paid = _get(owner_client, fee["id"])
    assert paid["payment_status"] == "paid"
    assert D(paid["balance"]) == 0


def test_cannot_lower_fee_below_amount_paid(owner_client, new_posting):
    fee = _create(owner_client, new_posting("hired")["id"]).json()
    _pay(owner_client, fee["id"], "500.00")

    assert _patch(owner_client, fee["id"], agreed_amount="400.00").status_code == 409
    matched = _patch(owner_client, fee["id"], agreed_amount="500.00")
    assert matched.status_code == 200
    assert matched.json()["payment_status"] == "paid"


def test_amount_paid_cannot_be_edited_directly(owner_client, new_posting):
    fee = _create(owner_client, new_posting("hired")["id"]).json()
    assert _patch(owner_client, fee["id"], amount_paid="100.00").status_code == 422
    assert D(_get(owner_client, fee["id"])["amount_paid"]) == 0


def test_waiving_a_fee(owner_client, new_posting):
    fee = _create(owner_client, new_posting("hired")["id"]).json()
    waived = _patch(owner_client, fee["id"], waived=True).json()
    assert waived["payment_status"] == "waived"
    assert D(waived["balance"]) == 0

    restored = _patch(owner_client, fee["id"], waived=False).json()
    assert restored["payment_status"] == "pending"


def test_overdue_fees_are_flagged_and_filterable(owner_client, new_posting):
    late = _create(
        owner_client,
        new_posting("hired")["id"],
        invoiced_on="2019-12-01",
        due_date="2020-01-01",
    ).json()
    _create(owner_client, new_posting("hired")["id"], due_date="2099-12-31")

    assert late["is_overdue"] is True
    overdue = owner_client.get("/api/v1/fees", params={"overdue": True}).json()
    assert overdue["total"] == 1
    assert overdue["items"][0]["id"] == late["id"]

    _pay(owner_client, late["id"], "1500.00")
    assert _get(owner_client, late["id"])["is_overdue"] is False
    assert owner_client.get("/api/v1/fees", params={"overdue": True}).json()["total"] == 0


def test_followup_filter_returns_only_unpaid_fees_due_for_followup(owner_client, new_posting):
    due = _create(owner_client, new_posting("hired")["id"], followup_due="2020-01-01").json()
    _create(owner_client, new_posting("hired")["id"], followup_due="2099-01-01")
    _create(owner_client, new_posting("hired")["id"])  # no follow-up date
    settled = _create(
        owner_client, new_posting("hired")["id"], followup_due="2020-01-01"
    ).json()
    _pay(owner_client, settled["id"], "1500.00")

    r = owner_client.get("/api/v1/fees", params={"followup_due_by": "2030-01-01"}).json()
    assert r["total"] == 1
    assert r["items"][0]["id"] == due["id"]


def test_search_fees_by_caregiver_name(owner_client, new_posting):
    mary = new_posting("hired", caregiver_name="Mary Wanjiku", facility_name="Everett AFH")
    peter = new_posting(
        "hired", caregiver_name="Peter Odhiambo", facility_name="Bothell Group Home"
    )
    _create(owner_client, mary["id"])
    _create(owner_client, peter["id"])

    assert owner_client.get("/api/v1/fees", params={"q": "wanj"}).json()["total"] == 1
    assert owner_client.get("/api/v1/fees", params={"q": "zzzzzz"}).json()["total"] == 0


def test_patch_rejects_empty_body_and_null_required_fields(owner_client, new_posting):
    fee = _create(owner_client, new_posting("hired")["id"]).json()
    assert _patch(owner_client, fee["id"]).status_code == 422
    assert _patch(owner_client, fee["id"], agreed_amount=None).status_code == 422
    assert _patch(owner_client, fee["id"], waived=None).status_code == 422


def test_fee_changes_are_audited(owner_client, owner_user, new_posting, db):
    fee = _create(owner_client, new_posting("hired")["id"]).json()
    _patch(owner_client, fee["id"], invoiced_on="2026-12-01")

    rows = list(
        db.scalars(select(AuditLog).where(AuditLog.table_name == "fees").order_by(AuditLog.id))
    )
    assert [r.action for r in rows] == ["INSERT", "UPDATE"]
    assert all(r.changed_by == owner_user.id for r in rows)
    assert rows[1].new_data["payment_status"] == "invoiced"


def test_staff_responses_never_contain_fee_data(staff_client, owner_client, new_posting):
    posting = new_posting("hired")
    assert _create(owner_client, posting["id"]).status_code == 201
    staff_client.post(
        "/api/v1/assignments",
        json={
            "posting_id": posting["id"],
            "start_date": "2026-12-15",
            "shift": "day",
            "pay_rate": "22.50",
        },
    )

    responses = [
        staff_client.get(f"/api/v1/postings/{posting['id']}").text,
        staff_client.get("/api/v1/postings").text,
        staff_client.get("/api/v1/assignments").text,
        staff_client.get(f"/api/v1/caregivers/{posting['caregiver']['id']}/postings").text,
    ]
    for text in responses:
        for word in ("agreed_amount", "amount_paid", "payment_status", "balance"):
            assert word not in text