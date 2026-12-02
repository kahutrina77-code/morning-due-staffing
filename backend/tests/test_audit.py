import json

import pytest
from sqlalchemy import select, text
from sqlalchemy.exc import DBAPIError

from app.models.audit_log import AuditLog

CAREGIVER = {
    "full_name": "Mary Wanjiku",
    "phone": "(425) 555-0123",
    "city": "Everett",
    "credential": "CNA",
}


def _rows(db, table: str) -> list[AuditLog]:
    stmt = select(AuditLog).where(AuditLog.table_name == table).order_by(AuditLog.id)
    return list(db.scalars(stmt))


def test_create_is_audited_with_the_acting_user(staff_client, staff_user, db):
    created = staff_client.post("/api/v1/caregivers", json=CAREGIVER).json()
    rows = _rows(db, "caregivers")
    assert len(rows) == 1
    assert rows[0].action == "INSERT"
    assert rows[0].row_id == created["id"]
    assert rows[0].changed_by == staff_user.id
    assert rows[0].new_data["full_name"] == "Mary Wanjiku"


def test_update_records_old_and_new_values(staff_client, staff_user, db):
    created = staff_client.post("/api/v1/caregivers", json=CAREGIVER).json()
    staff_client.patch(f"/api/v1/caregivers/{created['id']}", json={"status": "inactive"})
    updates = [r for r in _rows(db, "caregivers") if r.action == "UPDATE"]
    assert len(updates) == 1
    assert updates[0].old_data["status"] == "active"
    assert updates[0].new_data["status"] == "inactive"
    assert updates[0].changed_by == staff_user.id


def test_failed_logins_are_attributed_to_the_account(staff_user, login, db):
    login(staff_user.email, "wrong-password-123")
    updates = [r for r in _rows(db, "users") if r.action == "UPDATE"]
    assert updates
    assert updates[0].changed_by == staff_user.id
    assert updates[0].new_data["failed_login_count"] == 1


def test_secrets_never_reach_the_audit_log(staff_client, staff_user, db):
    secret = staff_client.post("/api/v1/auth/mfa/setup").json()["secret"]
    rows = _rows(db, "users")
    assert rows  # at least the INSERT for the test user

    blobs = []
    for entry in rows:
        for data in (entry.old_data or {}, entry.new_data or {}):
            assert "password_hash" not in data
            assert "totp_secret" not in data
            blobs.append(data)
    dumped = json.dumps(blobs)
    assert secret not in dumped
    assert staff_user.password_hash not in dumped


def test_audit_log_is_append_only(staff_client, db):
    staff_client.post("/api/v1/caregivers", json=CAREGIVER)
    with pytest.raises(DBAPIError, match="append-only"):
        db.execute(text("UPDATE audit_log SET action = 'X'"))
    db.rollback()
    with pytest.raises(DBAPIError, match="append-only"):
        db.execute(text("DELETE FROM audit_log"))
    db.rollback()