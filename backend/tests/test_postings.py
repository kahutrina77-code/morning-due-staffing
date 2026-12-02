import uuid

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.models.audit_log import AuditLog
from app.models.posting import Posting

CAREGIVER = {
    "full_name": "Mary Wanjiku",
    "phone": "(425) 555-0123",
    "city": "Everett",
    "credential": "CNA",
}
FACILITY = {
    "name": "Everett AFH",
    "facility_type": "afh",
    "manager_name": "Jane Doe",
    "phone": "425-555-0100",
    "address": "123 Example St",
    "city": "Everett",
}


@pytest.fixture
def ids(staff_client):
    caregiver_id = staff_client.post("/api/v1/caregivers", json=CAREGIVER).json()["id"]
    facility_id = staff_client.post("/api/v1/facilities", json=FACILITY).json()["id"]
    return caregiver_id, facility_id


def _create(client, caregiver_id, facility_id, **extra):
    return client.post(
        "/api/v1/postings",
        json={"caregiver_id": caregiver_id, "facility_id": facility_id, **extra},
    )


def _second_facility(client) -> str:
    body = FACILITY | {
        "name": "Bothell Group Home",
        "facility_type": "group_home",
        "city": "Bothell",
    }
    return client.post("/api/v1/facilities", json=body).json()["id"]


def test_requires_login(client):
    assert client.get("/api/v1/postings").status_code == 401


def test_create_posting_records_submitter_and_defaults(staff_client, staff_user, ids):
    r = _create(staff_client, *ids, notes="Called manager, interview Friday")
    assert r.status_code == 201
    body = r.json()
    assert body["status"] == "pending"
    assert body["submitter"]["id"] == str(staff_user.id)
    assert body["caregiver"]["full_name"] == "Mary Wanjiku"
    assert body["facility"]["name"] == "Everett AFH"
    assert body["notes"].startswith("Called")


def test_open_posting_blocks_duplicate_even_with_confirmation(staff_client, ids):
    assert _create(staff_client, *ids).status_code == 201
    for extra in ({}, {"confirm_resubmission": True}):
        r = _create(staff_client, *ids, **extra)
        assert r.status_code == 409
        assert r.json()["detail"]["code"] == "open_posting_exists"


def test_interview_and_hired_postings_also_block(staff_client, ids):
    posting = _create(staff_client, *ids).json()
    url = f"/api/v1/postings/{posting['id']}"
    for status in ("interview", "hired"):
        assert staff_client.patch(url, json={"status": status}).status_code == 200
        r = _create(staff_client, *ids, confirm_resubmission=True)
        assert r.status_code == 409
        assert r.json()["detail"]["code"] == "open_posting_exists"


def test_resubmission_after_decline_needs_confirmation(staff_client, ids):
    posting = _create(staff_client, *ids).json()
    url = f"/api/v1/postings/{posting['id']}"
    assert staff_client.patch(url, json={"status": "declined"}).status_code == 200

    unconfirmed = _create(staff_client, *ids)
    assert unconfirmed.status_code == 409
    detail = unconfirmed.json()["detail"]
    assert detail["code"] == "resubmission_requires_confirmation"
    assert len(detail["previous_postings"]) == 1
    assert detail["previous_postings"][0]["status"] == "declined"

    confirmed = _create(staff_client, *ids, confirm_resubmission=True)
    assert confirmed.status_code == 201
    assert confirmed.json()["status"] == "pending"

    history = staff_client.get(f"/api/v1/caregivers/{ids[0]}/postings").json()
    assert len(history) == 2


def test_same_caregiver_can_go_to_different_facilities(staff_client, ids):
    other = _second_facility(staff_client)
    assert _create(staff_client, *ids).status_code == 201
    assert _create(staff_client, ids[0], other).status_code == 201


def test_status_transitions(staff_client, ids):
    posting = _create(staff_client, *ids).json()
    url = f"/api/v1/postings/{posting['id']}"
    assert staff_client.patch(url, json={"status": "interview"}).status_code == 200
    assert staff_client.patch(url, json={"status": "pending"}).status_code == 409  # no going back
    assert staff_client.patch(url, json={"status": "ended"}).status_code == 409  # must be hired first
    assert staff_client.patch(url, json={"status": "hired"}).status_code == 200
    assert staff_client.patch(url, json={"status": "declined"}).status_code == 409  # hired can only end
    ended = staff_client.patch(url, json={"status": "ended"})
    assert ended.status_code == 200
    assert ended.json()["status"] == "ended"
    assert staff_client.patch(url, json={"status": "hired"}).status_code == 409  # final


def test_inactive_caregiver_or_facility_cannot_be_submitted(staff_client, ids):
    caregiver_id, facility_id = ids
    staff_client.patch(f"/api/v1/caregivers/{caregiver_id}", json={"status": "inactive"})
    assert _create(staff_client, *ids).status_code == 409
    staff_client.patch(f"/api/v1/caregivers/{caregiver_id}", json={"status": "active"})

    staff_client.patch(f"/api/v1/facilities/{facility_id}", json={"status": "inactive"})
    assert _create(staff_client, *ids).status_code == 409


def test_unknown_ids_return_404(staff_client, ids):
    assert _create(staff_client, str(uuid.uuid4()), ids[1]).status_code == 404
    assert _create(staff_client, ids[0], str(uuid.uuid4())).status_code == 404


def test_search_by_caregiver_name_lists_every_facility(staff_client, ids):
    other = _second_facility(staff_client)
    _create(staff_client, *ids)
    _create(staff_client, ids[0], other)

    by_caregiver = staff_client.get("/api/v1/postings", params={"q": "wanj"}).json()
    assert by_caregiver["total"] == 2
    by_facility = staff_client.get("/api/v1/postings", params={"q": "everet"}).json()
    assert by_facility["total"] == 1
    assert staff_client.get("/api/v1/postings", params={"q": "zzzzzz"}).json()["total"] == 0


def test_history_is_numbered_oldest_first_and_listed_newest_first(staff_client, ids):
    other = _second_facility(staff_client)
    _create(staff_client, *ids)
    _create(staff_client, ids[0], other)

    items = staff_client.get(f"/api/v1/caregivers/{ids[0]}/postings").json()
    assert [i["sequence"] for i in items] == [2, 1]
    assert items[1]["facility"]["id"] == ids[1]  # first facility they were sent to
    assert items[0]["facility"]["id"] == other


def test_status_filter(staff_client, ids):
    other = _second_facility(staff_client)
    first = _create(staff_client, *ids).json()
    _create(staff_client, ids[0], other)
    staff_client.patch(f"/api/v1/postings/{first['id']}", json={"status": "declined"})

    pending = staff_client.get("/api/v1/postings", params={"status": "pending"}).json()
    declined = staff_client.get("/api/v1/postings", params={"status": "declined"}).json()
    assert pending["total"] == 1
    assert declined["total"] == 1


def test_patch_rejects_empty_body(staff_client, ids):
    posting = _create(staff_client, *ids).json()
    r = staff_client.patch(f"/api/v1/postings/{posting['id']}", json={})
    assert r.status_code == 422


def test_postings_are_audited(staff_client, staff_user, ids, db):
    posting = _create(staff_client, *ids).json()
    staff_client.patch(f"/api/v1/postings/{posting['id']}", json={"status": "interview"})

    rows = list(
        db.scalars(
            select(AuditLog).where(AuditLog.table_name == "postings").order_by(AuditLog.id)
        )
    )
    assert [r.action for r in rows] == ["INSERT", "UPDATE"]
    assert rows[0].changed_by == staff_user.id
    assert rows[1].old_data["status"] == "pending"
    assert rows[1].new_data["status"] == "interview"
    assert rows[1].changed_by == staff_user.id


def test_database_rejects_two_open_postings_for_one_pair(staff_client, ids, db):
    caregiver_id, facility_id = uuid.UUID(ids[0]), uuid.UUID(ids[1])
    db.add(Posting(caregiver_id=caregiver_id, facility_id=facility_id))
    db.commit()
    db.add(Posting(caregiver_id=caregiver_id, facility_id=facility_id))
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()