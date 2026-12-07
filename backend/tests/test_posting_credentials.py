from datetime import timedelta

import pytest
from sqlalchemy import select

from app.core.timeutil import business_today
from app.models.audit_log import AuditLog

PDF = b"%PDF-1.4\n%md-test\n"


@pytest.fixture
def caregiver(staff_client):
    r = staff_client.post(
        "/api/v1/caregivers",
        json={
            "full_name": "Mary Wanjiku",
            "phone": "(425) 555-0123",
            "city": "Everett",
            "credential": "CNA",
        },
    )
    assert r.status_code == 201, r.text
    return r.json()


@pytest.fixture
def facility(staff_client):
    r = staff_client.post(
        "/api/v1/facilities",
        json={
            "name": "Everett AFH",
            "facility_type": "afh",
            "manager_name": "Jane Doe",
            "phone": "425-555-0100",
            "address": "123 Example St",
            "city": "Everett",
        },
    )
    assert r.status_code == 201, r.text
    return r.json()


def _doc(client, caregiver_id, days, tag, doc_type="certification", label=None) -> dict:
    """Upload a document that expires `days` from today (negative = already expired)."""
    data = {
        "doc_type": doc_type,
        "expires_on": (business_today() + timedelta(days=days)).isoformat(),
    }
    if label:
        data["label"] = label
    files = {"file": ("doc.pdf", PDF + tag.encode(), "application/octet-stream")}
    r = client.post(f"/api/v1/caregivers/{caregiver_id}/documents", data=data, files=files)
    assert r.status_code == 201, r.text
    return r.json()


def _submit(client, caregiver_id, facility_id, **extra):
    return client.post(
        "/api/v1/postings",
        json={"caregiver_id": caregiver_id, "facility_id": facility_id, **extra},
    )


def test_no_documents_means_no_warning(staff_client, caregiver, facility):
    r = _submit(staff_client, caregiver["id"], facility["id"])
    assert r.status_code == 201
    assert r.json()["sent_with_expired_documents"] is False


def test_valid_and_expiring_soon_documents_do_not_warn(staff_client, caregiver, facility):
    _doc(staff_client, caregiver["id"], 10, "soon")
    _doc(staff_client, caregiver["id"], 200, "far", doc_type="tb_test")
    r = _submit(staff_client, caregiver["id"], facility["id"])
    assert r.status_code == 201
    assert r.json()["sent_with_expired_documents"] is False


@pytest.mark.parametrize("days,expected", [(0, 201), (-1, 409)])
def test_a_document_expires_the_day_after_its_expiry_date(
    staff_client, caregiver, facility, days, expected
):
    _doc(staff_client, caregiver["id"], days, "edge")
    assert _submit(staff_client, caregiver["id"], facility["id"]).status_code == expected


def test_expired_document_requires_confirmation(staff_client, caregiver, facility):
    _doc(staff_client, caregiver["id"], -10, "a", label="WA HCA certificate")
    r = _submit(staff_client, caregiver["id"], facility["id"])
    assert r.status_code == 409

    detail = r.json()["detail"]
    assert detail["code"] == "expired_documents_require_confirmation"
    assert "Mary Wanjiku" in detail["message"]
    assert "confirm_expired_documents" in detail["message"]
    [document] = detail["expired_documents"]
    assert document["doc_type"] == "certification"
    assert document["label"] == "WA HCA certificate"
    assert document["days_expired"] == 10
    assert document["expires_on"] == (business_today() - timedelta(days=10)).isoformat()

    # The refused submission created nothing
    assert staff_client.get("/api/v1/postings").json()["total"] == 0


def test_confirmed_submission_goes_through_and_is_flagged(staff_client, caregiver, facility):
    _doc(staff_client, caregiver["id"], -10, "a")
    r = _submit(staff_client, caregiver["id"], facility["id"], confirm_expired_documents=True)
    assert r.status_code == 201, r.text
    assert r.json()["sent_with_expired_documents"] is True

    fetched = staff_client.get(f"/api/v1/postings/{r.json()['id']}").json()
    assert fetched["sent_with_expired_documents"] is True


def test_every_expired_document_is_listed_oldest_first(staff_client, caregiver, facility):
    _doc(staff_client, caregiver["id"], -5, "cert", doc_type="certification")
    _doc(staff_client, caregiver["id"], -40, "tb", doc_type="tb_test")
    r = _submit(staff_client, caregiver["id"], facility["id"])
    listed = r.json()["detail"]["expired_documents"]
    assert [d["doc_type"] for d in listed] == ["tb_test", "certification"]
    assert "2 expired documents" in r.json()["detail"]["message"]


def test_archived_expired_document_is_ignored(staff_client, caregiver, facility):
    expired = _doc(staff_client, caregiver["id"], -10, "old")
    assert _submit(staff_client, caregiver["id"], facility["id"]).status_code == 409

    archived = staff_client.patch(f"/api/v1/documents/{expired['id']}", json={"archived": True})
    assert archived.status_code == 200
    assert _submit(staff_client, caregiver["id"], facility["id"]).status_code == 201


def test_other_caregivers_documents_do_not_matter(staff_client, caregiver, facility):
    other = staff_client.post(
        "/api/v1/caregivers",
        json={
            "full_name": "Peter Odhiambo",
            "phone": "(425) 555-0199",
            "city": "Bothell",
            "credential": "HCA",
        },
    ).json()
    _doc(staff_client, other["id"], -10, "theirs")
    assert _submit(staff_client, caregiver["id"], facility["id"]).status_code == 201


def test_confirmation_without_expired_documents_leaves_the_flag_off(
    staff_client, caregiver, facility
):
    r = _submit(staff_client, caregiver["id"], facility["id"], confirm_expired_documents=True)
    assert r.status_code == 201
    assert r.json()["sent_with_expired_documents"] is False


def test_resubmission_and_expired_documents_each_need_their_own_confirmation(
    staff_client, caregiver, facility
):
    cid, fid = caregiver["id"], facility["id"]
    first = _submit(staff_client, cid, fid)
    assert first.status_code == 201
    staff_client.patch(f"/api/v1/postings/{first.json()['id']}", json={"status": "declined"})
    _doc(staff_client, cid, -10, "a")

    def outcome(**flags):
        r = _submit(staff_client, cid, fid, **flags)
        return r.status_code, (r.json()["detail"]["code"] if r.status_code == 409 else None)

    assert outcome() == (409, "resubmission_requires_confirmation")
    assert outcome(confirm_expired_documents=True) == (409, "resubmission_requires_confirmation")
    assert outcome(confirm_resubmission=True) == (409, "expired_documents_require_confirmation")
    assert outcome(confirm_resubmission=True, confirm_expired_documents=True) == (201, None)


def test_open_posting_still_blocks_with_every_confirmation(staff_client, caregiver, facility):
    cid, fid = caregiver["id"], facility["id"]
    _doc(staff_client, cid, -10, "a")
    assert _submit(staff_client, cid, fid, confirm_expired_documents=True).status_code == 201

    again = _submit(
        staff_client, cid, fid, confirm_resubmission=True, confirm_expired_documents=True
    )
    assert again.status_code == 409
    assert again.json()["detail"]["code"] == "open_posting_exists"


def test_override_is_audited(staff_client, staff_user, caregiver, facility, db):
    _doc(staff_client, caregiver["id"], -10, "a")
    assert (
        _submit(
            staff_client, caregiver["id"], facility["id"], confirm_expired_documents=True
        ).status_code
        == 201
    )
    rows = list(
        db.scalars(
            select(AuditLog).where(
                AuditLog.table_name == "postings", AuditLog.action == "INSERT"
            )
        )
    )
    assert len(rows) == 1
    assert rows[0].new_data["sent_with_expired_documents"] is True
    assert rows[0].changed_by == staff_user.id


def test_flag_shows_in_the_caregiver_history(staff_client, caregiver, facility):
    _doc(staff_client, caregiver["id"], -10, "a")
    _submit(staff_client, caregiver["id"], facility["id"], confirm_expired_documents=True)
    history = staff_client.get(f"/api/v1/caregivers/{caregiver['id']}/postings").json()
    assert history[0]["sent_with_expired_documents"] is True