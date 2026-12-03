import uuid
from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.models.audit_log import AuditLog
from app.models.payment import Payment


def D(value) -> Decimal:
    return Decimal(str(value))


def _fee(owner_client, new_posting, amount="1000.00") -> dict:
    posting = new_posting("hired")
    r = owner_client.post(
        "/api/v1/fees", json={"posting_id": posting["id"], "agreed_amount": amount}
    )
    assert r.status_code == 201, r.text
    return r.json()


def _pay(client, fee_id: str, **overrides):
    body = {"amount": "250.00", "paid_on": "2026-11-05", "method": "check", **overrides}
    return client.post(f"/api/v1/fees/{fee_id}/payments", json=body)


def _void(client, fee_id: str, payment_id: str, reason: str = "Check bounced"):
    return client.post(
        f"/api/v1/fees/{fee_id}/payments/{payment_id}/void", json={"reason": reason}
    )


def _fee_now(client, fee_id: str) -> dict:
    return client.get(f"/api/v1/fees/{fee_id}").json()


def test_requires_login(client):
    assert client.get(f"/api/v1/fees/{uuid.uuid4()}/payments").status_code == 401


def test_staff_is_blocked_from_payment_routes(staff_client):
    fake, other = str(uuid.uuid4()), str(uuid.uuid4())
    assert staff_client.get(f"/api/v1/fees/{fake}/payments").status_code == 403
    assert _pay(staff_client, fake).status_code == 403
    assert _void(staff_client, fake, other).status_code == 403


def test_payment_updates_the_fee(owner_client, new_posting):
    fee = _fee(owner_client, new_posting)
    r = _pay(owner_client, fee["id"], reference="1042", notes="First installment")
    assert r.status_code == 201
    body = r.json()
    assert D(body["amount"]) == Decimal("250.00")
    assert body["method"] == "check"
    assert body["reference"] == "1042"
    assert body["voided"] is False

    after = _fee_now(owner_client, fee["id"])
    assert D(after["amount_paid"]) == Decimal("250.00")
    assert D(after["balance"]) == Decimal("750.00")
    assert after["payment_status"] == "partially_paid"


def test_several_payments_add_up_to_paid(owner_client, new_posting):
    fee = _fee(owner_client, new_posting)
    for amount in ("250.00", "250.00", "500.00"):
        assert _pay(owner_client, fee["id"], amount=amount).status_code == 201
    after = _fee_now(owner_client, fee["id"])
    assert after["payment_status"] == "paid"
    assert D(after["balance"]) == 0


def test_payment_cannot_exceed_the_balance(owner_client, new_posting):
    fee = _fee(owner_client, new_posting)
    assert _pay(owner_client, fee["id"], amount="600.00").status_code == 201
    assert _pay(owner_client, fee["id"], amount="400.01").status_code == 409
    assert _pay(owner_client, fee["id"], amount="400.00").status_code == 201
    assert _pay(owner_client, fee["id"], amount="0.01").status_code == 409
    assert _fee_now(owner_client, fee["id"])["payment_status"] == "paid"


@pytest.mark.parametrize(
    "overrides",
    [
        {"amount": "0"},
        {"amount": "-5"},
        {"amount": "10.999"},
        {"method": "bitcoin"},
        {"paid_on": "2099-01-01"},
    ],
)
def test_invalid_payment_is_rejected(owner_client, new_posting, overrides):
    fee = _fee(owner_client, new_posting)
    assert _pay(owner_client, fee["id"], **overrides).status_code == 422


def test_waived_fee_takes_no_payments(owner_client, new_posting):
    fee = _fee(owner_client, new_posting)
    owner_client.patch(f"/api/v1/fees/{fee['id']}", json={"waived": True})
    assert _pay(owner_client, fee["id"]).status_code == 409


def test_unknown_fee_returns_404(owner_client):
    assert _pay(owner_client, str(uuid.uuid4())).status_code == 404
    assert owner_client.get(f"/api/v1/fees/{uuid.uuid4()}/payments").status_code == 404


def test_void_removes_the_payment_from_the_totals(owner_client, new_posting):
    fee = _fee(owner_client, new_posting)
    payment = _pay(owner_client, fee["id"], amount="400.00").json()

    voided = _void(owner_client, fee["id"], payment["id"])
    assert voided.status_code == 200
    assert voided.json()["voided"] is True
    assert voided.json()["void_reason"] == "Check bounced"

    after = _fee_now(owner_client, fee["id"])
    assert D(after["amount_paid"]) == 0
    assert after["payment_status"] == "pending"


def test_void_requires_a_real_reason(owner_client, new_posting):
    fee = _fee(owner_client, new_posting)
    payment = _pay(owner_client, fee["id"]).json()
    url = f"/api/v1/fees/{fee['id']}/payments/{payment['id']}/void"
    assert owner_client.post(url, json={}).status_code == 422
    assert owner_client.post(url, json={"reason": "ab"}).status_code == 422


def test_cannot_void_twice(owner_client, new_posting):
    fee = _fee(owner_client, new_posting)
    payment = _pay(owner_client, fee["id"]).json()
    assert _void(owner_client, fee["id"], payment["id"]).status_code == 200
    assert _void(owner_client, fee["id"], payment["id"]).status_code == 409


def test_cannot_void_another_fees_payment(owner_client, new_posting):
    fee_a = _fee(owner_client, new_posting)
    fee_b = _fee(owner_client, new_posting)
    payment = _pay(owner_client, fee_a["id"]).json()
    assert _void(owner_client, fee_b["id"], payment["id"]).status_code == 404
    assert _fee_now(owner_client, fee_a["id"])["payment_status"] == "partially_paid"


def test_list_shows_voided_payments_too(owner_client, new_posting):
    fee = _fee(owner_client, new_posting)
    first = _pay(owner_client, fee["id"], paid_on="2026-11-01").json()
    _pay(owner_client, fee["id"], paid_on="2026-11-02")
    _void(owner_client, fee["id"], first["id"])

    items = owner_client.get(f"/api/v1/fees/{fee['id']}/payments").json()
    assert [i["voided"] for i in items] == [True, False]


def test_fee_can_be_paid_in_full_after_a_void(owner_client, new_posting):
    fee = _fee(owner_client, new_posting)
    payment = _pay(owner_client, fee["id"], amount="1000.00").json()
    assert _fee_now(owner_client, fee["id"])["payment_status"] == "paid"

    _void(owner_client, fee["id"], payment["id"])
    assert _pay(owner_client, fee["id"], amount="1000.00").status_code == 201
    assert _fee_now(owner_client, fee["id"])["payment_status"] == "paid"


def test_fee_total_always_matches_the_ledger(owner_client, new_posting, db):
    fee = _fee(owner_client, new_posting)
    _pay(owner_client, fee["id"], amount="300.00")
    second = _pay(owner_client, fee["id"], amount="200.00").json()
    _void(owner_client, fee["id"], second["id"])

    ledger = db.scalar(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.fee_id == uuid.UUID(fee["id"]), Payment.voided_at.is_(None)
        )
    )
    assert D(ledger) == D(_fee_now(owner_client, fee["id"])["amount_paid"]) == Decimal("300.00")


def test_payments_are_audited(owner_client, owner_user, new_posting, db):
    fee = _fee(owner_client, new_posting)
    payment = _pay(owner_client, fee["id"]).json()
    _void(owner_client, fee["id"], payment["id"])

    rows = list(
        db.scalars(
            select(AuditLog).where(AuditLog.table_name == "payments").order_by(AuditLog.id)
        )
    )
    assert [r.action for r in rows] == ["INSERT", "UPDATE"]
    assert all(r.changed_by == owner_user.id for r in rows)
    assert rows[1].new_data["void_reason"] == "Check bounced"


def test_database_rejects_a_non_positive_payment(owner_client, new_posting, db):
    fee = _fee(owner_client, new_posting)
    db.add(
        Payment(
            fee_id=uuid.UUID(fee["id"]),
            amount=Decimal("0"),
            paid_on=date(2026, 11, 5),
            method="check",
        )
    )
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()