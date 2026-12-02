import uuid
from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.models.assignment import Assignment
from app.models.audit_log import AuditLog


def D(value) -> Decimal:
    return Decimal(str(value))


def _body(posting_id: str, **extra) -> dict:
    return {
        "posting_id": posting_id,
        "start_date": "2026-12-15",
        "shift": "night",
        "pay_rate": "22.50",
        "schedule": "Mon-Fri 10pm-6am",
        **extra,
    }


def _create(client, posting_id: str, **extra):
    return client.post("/api/v1/assignments", json=_body(posting_id, **extra))


def _patch(client, assignment_id: str, **fields):
    return client.patch(f"/api/v1/assignments/{assignment_id}", json=fields)


def _posting_status(client, posting_id: str) -> str:
    return client.get(f"/api/v1/postings/{posting_id}").json()["status"]


def test_requires_login(client):
    assert client.get("/api/v1/assignments").status_code == 401


def test_create_for_hired_posting(staff_client, new_posting):
    posting = new_posting("hired")
    r = _create(staff_client, posting["id"])
    assert r.status_code == 201
    body = r.json()
    assert body["status"] == "scheduled"
    assert body["shift"] == "night"
    assert D(body["pay_rate"]) == Decimal("22.50")
    assert body["end_date"] is None
    assert body["posting"]["id"] == posting["id"]
    assert body["posting"]["caregiver"]["full_name"] == posting["caregiver"]["full_name"]
    assert body["posting"]["facility"]["name"] == posting["facility"]["name"]


@pytest.mark.parametrize("status", ["pending", "declined", "ended"])
def test_only_hired_postings_get_assignments(staff_client, new_posting, status):
    posting = new_posting(status)
    assert _create(staff_client, posting["id"]).status_code == 409


def test_one_assignment_per_posting(staff_client, new_posting):
    posting = new_posting("hired")
    assert _create(staff_client, posting["id"]).status_code == 201
    assert _create(staff_client, posting["id"]).status_code == 409


def test_unknown_posting_returns_404(staff_client):
    assert _create(staff_client, str(uuid.uuid4())).status_code == 404


@pytest.mark.parametrize(
    "extra",
    [
        {"end_date": "2026-12-01"},  # before the start date
        {"pay_rate": "0"},
        {"pay_rate": "-5"},
        {"pay_rate": "2250"},  # typo guard: more than $500/hour
        {"pay_rate": "22.505"},  # more than two decimals
        {"shift": "weekends"},
    ],
)
def test_invalid_assignment_is_rejected(staff_client, new_posting, extra):
    posting = new_posting("hired")
    assert _create(staff_client, posting["id"], **extra).status_code == 422


def test_status_transitions(staff_client, new_posting):
    a = _create(staff_client, new_posting("hired")["id"]).json()
    assert _patch(staff_client, a["id"], status="completed").status_code == 409
    assert _patch(staff_client, a["id"], status="active").status_code == 200
    assert _patch(staff_client, a["id"], status="scheduled").status_code == 409
    assert _patch(staff_client, a["id"], status="completed").status_code == 200
    assert _patch(staff_client, a["id"], status="active").status_code == 409


def test_completing_an_assignment_ends_the_posting(staff_client, new_posting):
    posting = new_posting("hired")
    a = _create(staff_client, posting["id"]).json()
    _patch(staff_client, a["id"], status="active")
    done = _patch(staff_client, a["id"], status="completed")
    assert done.status_code == 200
    assert done.json()["posting"]["status"] == "ended"
    assert _posting_status(staff_client, posting["id"]) == "ended"


def test_cancelling_an_assignment_ends_the_posting(staff_client, new_posting):
    posting = new_posting("hired")
    a = _create(staff_client, posting["id"]).json()
    cancelled = _patch(staff_client, a["id"], status="cancelled")
    assert cancelled.status_code == 200
    assert _posting_status(staff_client, posting["id"]) == "ended"


def test_posting_cannot_be_ended_while_assignment_is_open(staff_client, new_posting):
    posting = new_posting("hired")
    a = _create(staff_client, posting["id"]).json()
    url = f"/api/v1/postings/{posting['id']}"

    assert staff_client.patch(url, json={"status": "ended"}).status_code == 409
    _patch(staff_client, a["id"], status="active")
    assert staff_client.patch(url, json={"status": "ended"}).status_code == 409
    assert _posting_status(staff_client, posting["id"]) == "hired"


def test_caregiver_can_be_resubmitted_after_assignment_completes(staff_client, new_posting):
    posting = new_posting("hired")
    a = _create(staff_client, posting["id"]).json()
    _patch(staff_client, a["id"], status="active")
    _patch(staff_client, a["id"], status="completed")

    again = {
        "caregiver_id": posting["caregiver"]["id"],
        "facility_id": posting["facility"]["id"],
    }
    blocked = staff_client.post("/api/v1/postings", json=again)
    assert blocked.status_code == 409
    assert blocked.json()["detail"]["code"] == "resubmission_requires_confirmation"
    allowed = staff_client.post("/api/v1/postings", json=again | {"confirm_resubmission": True})
    assert allowed.status_code == 201


def test_edit_details(staff_client, new_posting):
    a = _create(staff_client, new_posting("hired")["id"]).json()
    r = _patch(
        staff_client,
        a["id"],
        shift="day",
        pay_rate="24.00",
        schedule="Sat-Sun 7am-3pm",
        end_date="2027-03-01",
        notes="Family requested weekends",
    )
    assert r.status_code == 200
    body = r.json()
    assert body["shift"] == "day"
    assert D(body["pay_rate"]) == Decimal("24.00")
    assert body["end_date"] == "2027-03-01"
    assert body["notes"] == "Family requested weekends"


def test_edit_cannot_put_end_before_start(staff_client, new_posting):
    a = _create(staff_client, new_posting("hired")["id"]).json()
    assert _patch(staff_client, a["id"], end_date="2026-12-01").status_code == 422
    r = _patch(staff_client, a["id"], start_date="2027-01-01", end_date="2026-12-20")
    assert r.status_code == 422


def test_edit_rejects_empty_body_and_null_required_fields(staff_client, new_posting):
    a = _create(staff_client, new_posting("hired")["id"]).json()
    assert _patch(staff_client, a["id"]).status_code == 422
    assert _patch(staff_client, a["id"], pay_rate=None).status_code == 422
    assert _patch(staff_client, a["id"], status=None).status_code == 422


def test_search_and_filters(staff_client, new_posting):
    mary = new_posting("hired", caregiver_name="Mary Wanjiku", facility_name="Everett AFH")
    peter = new_posting(
        "hired", caregiver_name="Peter Odhiambo", facility_name="Bothell Group Home"
    )
    first = _create(staff_client, mary["id"]).json()
    _create(staff_client, peter["id"])
    _patch(staff_client, first["id"], status="active")

    def total(**params) -> int:
        return staff_client.get("/api/v1/assignments", params=params).json()["total"]

    assert total(q="wanj") == 1
    assert total(q="bothell") == 1
    assert total(q="zzzzzz") == 0
    assert total(status="active") == 1
    assert total(status="scheduled") == 1
    assert total(caregiver_id=mary["caregiver"]["id"]) == 1
    assert total(facility_id=peter["facility"]["id"]) == 1


def test_assignment_changes_are_audited(staff_client, staff_user, new_posting, db):
    posting = new_posting("hired")
    a = _create(staff_client, posting["id"]).json()
    _patch(staff_client, a["id"], status="active")
    _patch(staff_client, a["id"], status="completed")

    rows = list(
        db.scalars(
            select(AuditLog).where(AuditLog.table_name == "assignments").order_by(AuditLog.id)
        )
    )
    assert [r.action for r in rows] == ["INSERT", "UPDATE", "UPDATE"]
    assert all(r.changed_by == staff_user.id for r in rows)

    # Completing the assignment also ended the posting, attributed to the same user
    last_posting_update = db.scalars(
        select(AuditLog)
        .where(AuditLog.table_name == "postings", AuditLog.action == "UPDATE")
        .order_by(AuditLog.id.desc())
    ).first()
    assert last_posting_update.new_data["status"] == "ended"
    assert last_posting_update.changed_by == staff_user.id


def test_database_allows_only_one_assignment_per_posting(staff_client, new_posting, db):
    posting = new_posting("hired")
    assert _create(staff_client, posting["id"]).status_code == 201
    db.add(
        Assignment(
            posting_id=uuid.UUID(posting["id"]),
            start_date=date(2026, 12, 20),
            shift="day",
            pay_rate=Decimal("20.00"),
        )
    )
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()