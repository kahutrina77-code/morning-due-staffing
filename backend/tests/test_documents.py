import itertools
import uuid
from datetime import timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.timeutil import business_today
from app.models.audit_log import AuditLog
from app.models.document import Document
from app.services.documents import MAX_BYTES
from app.services.storage import get_storage

PDF = b"%PDF-1.4\n%md-test\n"
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 32


def pdf(tag: str = "a") -> bytes:
    return PDF + tag.encode()


@pytest.fixture
def make_caregiver(staff_client):
    counter = itertools.count(1)

    def _make(name: str | None = None) -> dict:
        n = next(counter)
        r = staff_client.post(
            "/api/v1/caregivers",
            json={
                "full_name": name or f"Doc Caregiver {n}",
                "phone": f"42555600{n:02d}",
                "city": "Everett",
                "credential": "CNA",
            },
        )
        assert r.status_code == 201, r.text
        return r.json()

    return _make


@pytest.fixture
def caregiver(make_caregiver):
    return make_caregiver("Mary Wanjiku")


def _upload(client, caregiver_id, content=None, filename="cert.pdf", **fields):
    data = {"doc_type": "certification", **fields}
    data = {key: value for key, value in data.items() if value is not None}
    files = {
        "file": (filename, PDF if content is None else content, "application/octet-stream")
    }
    return client.post(f"/api/v1/caregivers/{caregiver_id}/documents", data=data, files=files)


def _patch(client, document_id, **fields):
    return client.patch(f"/api/v1/documents/{document_id}", json=fields)


def test_requires_login(client):
    fake = uuid.uuid4()
    assert client.get(f"/api/v1/caregivers/{fake}/documents").status_code == 401
    assert client.get("/api/v1/documents/expiring").status_code == 401
    assert client.get(f"/api/v1/documents/{fake}/download").status_code == 401


def test_upload_returns_metadata_only(staff_client, caregiver):
    r = _upload(
        staff_client,
        caregiver["id"],
        label="WA HCA certificate",
        issued_on="2025-01-15",
        expires_on="2099-01-15",
    )
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["doc_type"] == "certification"
    assert body["label"] == "WA HCA certificate"
    assert body["content_type"] == "application/pdf"
    assert body["size_bytes"] == len(PDF)
    assert body["original_filename"] == "cert.pdf"
    assert body["archived"] is False
    assert body["expiry_status"] == "valid"
    assert body["caregiver_id"] == caregiver["id"]
    assert "storage_key" not in body
    assert "sha256" not in body


def test_download_returns_the_exact_file_with_safe_headers(
    staff_client, owner_client, caregiver
):
    content = pdf("download")
    document = _upload(staff_client, caregiver["id"], content=content).json()
    for client in (staff_client, owner_client):
        r = client.get(f"/api/v1/documents/{document['id']}/download")
        assert r.status_code == 200
        assert r.content == content
        assert r.headers["content-type"] == "application/pdf"
        assert r.headers["content-disposition"].startswith("attachment")
        assert r.headers["x-content-type-options"] == "nosniff"
        assert "no-store" in r.headers["cache-control"]


def test_file_type_comes_from_the_content_not_the_name(staff_client, caregiver):
    r = _upload(staff_client, caregiver["id"], content=PNG, filename="scan.pdf")
    assert r.status_code == 201
    assert r.json()["content_type"] == "image/png"


@pytest.mark.parametrize(
    "content,filename",
    [
        (b"just some text", "notes.pdf"),
        (b"MZ\x90\x00" + b"0" * 32, "virus.pdf"),
        (b"<html><script>alert(1)</script></html>", "page.png"),
    ],
)
def test_other_file_types_are_rejected(staff_client, caregiver, content, filename):
    r = _upload(staff_client, caregiver["id"], content=content, filename=filename)
    assert r.status_code == 415


def test_empty_file_is_rejected(staff_client, caregiver):
    assert _upload(staff_client, caregiver["id"], content=b"").status_code == 422


def test_oversize_file_is_rejected(staff_client, caregiver):
    big = b"%PDF-" + b"0" * MAX_BYTES
    assert _upload(staff_client, caregiver["id"], content=big).status_code == 413


def test_filename_is_cleaned(staff_client, caregiver):
    r = _upload(staff_client, caregiver["id"], filename="../../etc/passwd.pdf")
    assert r.status_code == 201
    assert r.json()["original_filename"] == "passwd.pdf"


def test_same_file_twice_is_rejected_until_the_first_is_archived(
    staff_client, make_caregiver
):
    mary, peter = make_caregiver("Mary Wanjiku"), make_caregiver("Peter Odhiambo")
    first = _upload(staff_client, mary["id"]).json()
    assert _upload(staff_client, mary["id"]).status_code == 409
    assert _upload(staff_client, peter["id"]).status_code == 201  # other caregiver is fine

    assert _patch(staff_client, first["id"], archived=True).status_code == 200
    assert _upload(staff_client, mary["id"]).status_code == 201


@pytest.mark.parametrize(
    "fields",
    [
        {"doc_type": "passport"},
        {"issued_on": "2026-06-01", "expires_on": "2026-01-01"},
        {"expires_on": "not-a-date"},
    ],
)
def test_invalid_upload_fields_are_rejected(staff_client, caregiver, fields):
    assert _upload(staff_client, caregiver["id"], **fields).status_code == 422


def test_unknown_caregiver_returns_404(staff_client):
    fake = str(uuid.uuid4())
    assert _upload(staff_client, fake).status_code == 404
    assert staff_client.get(f"/api/v1/caregivers/{fake}/documents").status_code == 404


def test_list_hides_archived_by_default_and_is_per_caregiver(staff_client, make_caregiver):
    mary, peter = make_caregiver("Mary Wanjiku"), make_caregiver("Peter Odhiambo")
    keep = _upload(staff_client, mary["id"], content=pdf("1")).json()
    gone = _upload(staff_client, mary["id"], content=pdf("2")).json()
    _upload(staff_client, peter["id"], content=pdf("3"))
    _patch(staff_client, gone["id"], archived=True)

    url = f"/api/v1/caregivers/{mary['id']}/documents"
    visible = staff_client.get(url).json()
    assert [d["id"] for d in visible] == [keep["id"]]

    everything = staff_client.get(url, params={"include_archived": True}).json()
    assert {d["id"] for d in everything} == {keep["id"], gone["id"]}
    assert all(d["caregiver_id"] == mary["id"] for d in everything)


def test_edit_metadata_archive_and_restore(staff_client, caregiver):
    document = _upload(staff_client, caregiver["id"], expires_on="2099-01-01").json()
    did = document["id"]

    edited = _patch(
        staff_client, did, label="Renewed", doc_type="training", expires_on="2099-06-01"
    )
    assert edited.status_code == 200
    body = edited.json()
    assert body["label"] == "Renewed"
    assert body["doc_type"] == "training"
    assert body["expires_on"] == "2099-06-01"

    archived = _patch(staff_client, did, archived=True).json()
    assert archived["archived"] is True
    assert archived["archived_at"] is not None

    restored = _patch(staff_client, did, archived=False).json()
    assert restored["archived"] is False
    assert restored["archived_at"] is None

    cleared = _patch(staff_client, did, expires_on=None).json()
    assert cleared["expires_on"] is None
    assert cleared["expiry_status"] == "none"


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"doc_type": None},
        {"archived": None},
        {"storage_key": "somewhere-else"},
        {"expires_on": "2000-01-01"},  # before the issue date
    ],
)
def test_invalid_edits_are_rejected(staff_client, caregiver, body):
    document = _upload(staff_client, caregiver["id"], issued_on="2025-01-01").json()
    r = staff_client.patch(f"/api/v1/documents/{document['id']}", json=body)
    assert r.status_code == 422


@pytest.mark.parametrize(
    "offset,expected",
    [
        (-1, "expired"),
        (0, "expiring_soon"),
        (30, "expiring_soon"),
        (31, "valid"),
        (None, "none"),
    ],
)
def test_expiry_status(staff_client, caregiver, offset, expected):
    expires = None if offset is None else (business_today() + timedelta(days=offset)).isoformat()
    r = _upload(staff_client, caregiver["id"], expires_on=expires)
    assert r.status_code == 201, r.text
    assert r.json()["expiry_status"] == expected


def test_expiring_report(staff_client, make_caregiver):
    mary, peter = make_caregiver("Mary Wanjiku"), make_caregiver("Peter Odhiambo")
    today = business_today()

    def upload(person, tag, days):
        expires = None if days is None else (today + timedelta(days=days)).isoformat()
        r = _upload(staff_client, person["id"], content=pdf(tag), expires_on=expires)
        assert r.status_code == 201, r.text
        return r.json()

    expired = upload(mary, "expired", -5)
    soon = upload(peter, "soon", 10)
    upload(mary, "far", 200)
    upload(mary, "never", None)
    old = upload(peter, "old", -30)
    _patch(staff_client, old["id"], archived=True)

    report = staff_client.get("/api/v1/documents/expiring").json()
    assert report["total"] == 2
    assert [d["id"] for d in report["items"]] == [expired["id"], soon["id"]]
    assert report["items"][0]["caregiver"]["full_name"] == "Mary Wanjiku"
    assert report["items"][1]["expiry_status"] == "expiring_soon"

    wider = staff_client.get("/api/v1/documents/expiring", params={"within_days": 365}).json()
    assert wider["total"] == 3
    narrow = staff_client.get("/api/v1/documents/expiring", params={"within_days": 5}).json()
    assert [d["id"] for d in narrow["items"]] == [expired["id"]]


def test_expiring_report_ignores_inactive_caregivers(staff_client, caregiver):
    expires = (business_today() - timedelta(days=3)).isoformat()
    _upload(staff_client, caregiver["id"], expires_on=expires)
    assert staff_client.get("/api/v1/documents/expiring").json()["total"] == 1

    staff_client.patch(f"/api/v1/caregivers/{caregiver['id']}", json={"status": "inactive"})
    assert staff_client.get("/api/v1/documents/expiring").json()["total"] == 0


@pytest.mark.parametrize("within_days", [-1, 366])
def test_expiring_window_is_validated(staff_client, within_days):
    r = staff_client.get("/api/v1/documents/expiring", params={"within_days": within_days})
    assert r.status_code == 422


def test_only_the_owner_can_purge_and_it_removes_the_file(
    staff_client, owner_client, caregiver, db
):
    content = pdf("purge")
    document = _upload(staff_client, caregiver["id"], content=content).json()
    key = db.get(Document, uuid.UUID(document["id"])).storage_key
    assert get_storage().get(key) == content

    url = f"/api/v1/documents/{document['id']}"
    assert staff_client.delete(url).status_code == 403
    assert get_storage().get(key) == content  # untouched

    assert owner_client.delete(url).status_code == 204
    assert staff_client.get(url).status_code == 404
    with pytest.raises(FileNotFoundError):
        get_storage().get(key)


def test_download_reports_a_missing_stored_file(staff_client, caregiver, db):
    document = _upload(staff_client, caregiver["id"]).json()
    key = db.get(Document, uuid.UUID(document["id"])).storage_key
    get_storage().delete(key)
    r = staff_client.get(f"/api/v1/documents/{document['id']}/download")
    assert r.status_code == 500


def test_document_changes_are_audited(staff_client, staff_user, caregiver, db):
    document = _upload(staff_client, caregiver["id"]).json()
    _patch(staff_client, document["id"], archived=True)

    rows = list(
        db.scalars(
            select(AuditLog).where(AuditLog.table_name == "documents").order_by(AuditLog.id)
        )
    )
    assert [r.action for r in rows] == ["INSERT", "UPDATE"]
    assert all(r.changed_by == staff_user.id for r in rows)
    assert rows[0].new_data["original_filename"] == "cert.pdf"
    assert rows[1].new_data["archived_at"] is not None


def test_database_rejects_an_empty_file_record(caregiver, db):
    db.add(
        Document(
            caregiver_id=uuid.UUID(caregiver["id"]),
            doc_type="other",
            original_filename="x.pdf",
            content_type="application/pdf",
            size_bytes=0,
            sha256="0" * 64,
            storage_key=f"k/{uuid.uuid4().hex}",
        )
    )
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()