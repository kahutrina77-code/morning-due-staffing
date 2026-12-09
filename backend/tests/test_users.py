import uuid

import pyotp
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.main import app
from app.models.audit_log import AuditLog

PASSWORD = "correct-horse-battery"  # the password the shared fixtures give every test user
TEMP = "temporary-passphrase-1"
NEW = "a-brand-new-passphrase-2"
NEW_EMAIL = "new.staff@staffing-tests.com"


def _login(email: str, password: str, **extra):
    """Log in with a brand-new client, so several people can be signed in at once."""
    client = TestClient(app)
    response = client.post(
        "/api/v1/auth/login", json={"email": email, "password": password, **extra}
    )
    return client, response


def _create(owner, email: str = NEW_EMAIL, **extra):
    body = {"email": email, "full_name": "New Staff", "role": "staff", "password": TEMP, **extra}
    return owner.post("/api/v1/users", json=body)


def _change_password(client, current: str, new: str):
    return client.post(
        "/api/v1/auth/password", json={"current_password": current, "new_password": new}
    )


def _lock(email: str) -> None:
    for _ in range(5):
        assert _login(email, "wrong-password-123")[1].status_code == 401


def _audit(db, user_id) -> list[AuditLog]:
    stmt = (
        select(AuditLog)
        .where(AuditLog.table_name == "users", AuditLog.row_id == str(user_id))
        .order_by(AuditLog.id)
    )
    return list(db.scalars(stmt))


def test_requires_login(client):
    assert client.get("/api/v1/users").status_code == 401


def test_staff_is_blocked_from_every_user_route(staff_client, owner_user):
    base = f"/api/v1/users/{owner_user.id}"
    assert staff_client.get("/api/v1/users").status_code == 403
    assert _create(staff_client).status_code == 403
    assert staff_client.get(base).status_code == 403
    assert staff_client.patch(base, json={"full_name": "Someone Else"}).status_code == 403
    assert staff_client.post(base + "/reset-password", json={"new_password": TEMP}).status_code == 403
    assert staff_client.post(base + "/reset-mfa").status_code == 403
    assert staff_client.post(base + "/unlock").status_code == 403


def test_owner_creates_a_staff_account(owner_client):
    r = _create(owner_client, "New.Staff@Staffing-Tests.com")
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["email"] == NEW_EMAIL
    assert body["role"] == "staff"
    assert body["is_active"] is True
    assert body["must_change_password"] is True
    assert body["totp_enabled"] is False
    assert body["is_locked"] is False
    for secret in ("password_hash", "totp_secret", TEMP):
        assert secret not in r.text


def test_duplicate_email_is_rejected_in_any_case(owner_client):
    assert _create(owner_client).status_code == 201
    assert _create(owner_client, "NEW.STAFF@staffing-tests.com").status_code == 409


@pytest.mark.parametrize("password", ["short", "x" * 129, "WEAK.PASS@staffing-tests.com"])
def test_weak_passwords_are_rejected(owner_client, password):
    r = _create(owner_client, "weak.pass@staffing-tests.com", password=password)
    assert r.status_code == 422


@pytest.mark.parametrize(
    "extra", [{"role": "admin"}, {"full_name": "x"}, {"email": "not-an-email"}]
)
def test_invalid_new_account_is_rejected(owner_client, extra):
    assert _create(owner_client, **extra).status_code == 422


def test_new_account_must_change_its_password_first(owner_client):
    assert _create(owner_client).status_code == 201
    user, login = _login(NEW_EMAIL, TEMP)
    assert login.status_code == 200
    assert login.json()["must_change_password"] is True

    blocked = user.get("/api/v1/caregivers")
    assert blocked.status_code == 403
    assert blocked.json()["detail"]["code"] == "password_change_required"
    assert user.get("/api/v1/auth/me").status_code == 200

    assert _change_password(user, TEMP, NEW).status_code == 204
    assert user.get("/api/v1/caregivers").status_code == 200
    assert user.get("/api/v1/auth/me").json()["must_change_password"] is False


def test_change_password_rejects_bad_requests(staff_client, staff_user):
    assert _change_password(staff_client, "not-the-password-1", NEW).status_code == 400
    assert _change_password(staff_client, PASSWORD, PASSWORD).status_code == 422
    assert _change_password(staff_client, PASSWORD, "short").status_code == 422
    assert _change_password(staff_client, PASSWORD, staff_user.email).status_code == 422
    # None of that changed anything
    assert _login(staff_user.email, PASSWORD)[1].status_code == 200


def test_changing_password_ends_other_sessions_but_keeps_this_one(staff_client, staff_user):
    other, login = _login(staff_user.email, PASSWORD)
    assert login.status_code == 200
    assert other.get("/api/v1/auth/me").status_code == 200

    assert _change_password(staff_client, PASSWORD, NEW).status_code == 204
    assert staff_client.get("/api/v1/auth/me").status_code == 200
    assert other.get("/api/v1/auth/me").status_code == 401
    assert _login(staff_user.email, PASSWORD)[1].status_code == 401
    assert _login(staff_user.email, NEW)[1].status_code == 200


def test_wrong_current_password_counts_toward_lockout(staff_client, staff_user):
    for _ in range(5):
        assert _change_password(staff_client, "wrong-password-12", NEW).status_code == 400
    assert _change_password(staff_client, PASSWORD, NEW).status_code == 429
    assert _login(staff_user.email, PASSWORD)[1].status_code == 429


def test_list_search_and_filters(owner_client, staff_user):
    alice = _create(
        owner_client, "alice.nurse@staffing-tests.com", full_name="Alice Nurse"
    ).json()
    _create(owner_client, "bob.manager@staffing-tests.com", full_name="Bob Manager", role="owner")
    owner_client.patch(f"/api/v1/users/{alice['id']}", json={"is_active": False})

    def total(**params) -> int:
        return owner_client.get("/api/v1/users", params=params).json()["total"]

    assert total() == 4
    assert total(q="alice") == 1
    assert total(q="staffing-tests") == 4
    assert total(q="zzzzzz") == 0
    assert total(role="owner") == 2
    assert total(role="staff") == 2
    assert total(is_active=False) == 1
    assert total(is_active=True) == 3

    listing = owner_client.get("/api/v1/users").text
    assert "password_hash" not in listing
    assert "totp_secret" not in listing


def test_owner_can_edit_name_and_role(owner_client, staff_user):
    r = owner_client.patch(
        f"/api/v1/users/{staff_user.id}", json={"full_name": "Renamed Person", "role": "owner"}
    )
    assert r.status_code == 200
    assert r.json()["full_name"] == "Renamed Person"
    assert r.json()["role"] == "owner"


def test_role_change_takes_effect_immediately(staff_client, owner_client, staff_user):
    url = f"/api/v1/users/{staff_user.id}"
    assert staff_client.get("/api/v1/fees").status_code == 403
    assert owner_client.patch(url, json={"role": "owner"}).status_code == 200
    assert staff_client.get("/api/v1/fees").status_code == 200
    assert owner_client.patch(url, json={"role": "staff"}).status_code == 200
    assert staff_client.get("/api/v1/fees").status_code == 403


def test_deactivating_ends_sessions_and_blocks_login(staff_client, owner_client, staff_user):
    url = f"/api/v1/users/{staff_user.id}"
    assert staff_client.get("/api/v1/auth/me").status_code == 200

    off = owner_client.patch(url, json={"is_active": False})
    assert off.status_code == 200
    assert off.json()["is_active"] is False
    assert staff_client.get("/api/v1/auth/me").status_code == 401
    assert _login(staff_user.email, PASSWORD)[1].status_code == 401

    assert owner_client.patch(url, json={"is_active": True}).status_code == 200
    assert _login(staff_user.email, PASSWORD)[1].status_code == 200


def test_owner_cannot_demote_or_deactivate_themselves(owner_client, owner_user):
    url = f"/api/v1/users/{owner_user.id}"
    assert owner_client.patch(url, json={"role": "staff"}).status_code == 409
    assert owner_client.patch(url, json={"is_active": False}).status_code == 409
    assert owner_client.patch(url, json={"full_name": "Owner Renamed"}).status_code == 200
    assert owner_client.get("/api/v1/users").status_code == 200  # still an owner


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"role": None},
        {"is_active": None},
        {"full_name": None},
        {"email": "other@staffing-tests.com"},  # not editable
        {"role": "admin"},
    ],
)
def test_invalid_edits_are_rejected(owner_client, staff_user, body):
    assert owner_client.patch(f"/api/v1/users/{staff_user.id}", json=body).status_code == 422


def test_reset_password_forces_a_change_and_ends_sessions(
    staff_client, owner_client, staff_user
):
    r = owner_client.post(
        f"/api/v1/users/{staff_user.id}/reset-password", json={"new_password": TEMP}
    )
    assert r.status_code == 200
    assert r.json()["must_change_password"] is True
    assert r.json()["password_changed_at"] is not None

    assert staff_client.get("/api/v1/auth/me").status_code == 401
    assert _login(staff_user.email, PASSWORD)[1].status_code == 401

    user, login = _login(staff_user.email, TEMP)
    assert login.status_code == 200
    assert login.json()["must_change_password"] is True
    assert user.get("/api/v1/caregivers").status_code == 403


def test_reset_password_clears_a_lockout(owner_client, staff_user):
    _lock(staff_user.email)
    assert _login(staff_user.email, PASSWORD)[1].status_code == 429
    reset = owner_client.post(
        f"/api/v1/users/{staff_user.id}/reset-password", json={"new_password": TEMP}
    )
    assert reset.status_code == 200
    assert _login(staff_user.email, TEMP)[1].status_code == 200


def test_reset_password_rejects_weak_passwords(owner_client, staff_user):
    url = f"/api/v1/users/{staff_user.id}/reset-password"
    assert owner_client.post(url, json={"new_password": "short"}).status_code == 422
    assert owner_client.post(url, json={"new_password": staff_user.email}).status_code == 422
    assert _login(staff_user.email, PASSWORD)[1].status_code == 200  # unchanged


def test_reset_mfa_lets_the_user_back_in(staff_client, owner_client, staff_user):
    secret = staff_client.post("/api/v1/auth/mfa/setup").json()["secret"]
    enabled = staff_client.post(
        "/api/v1/auth/mfa/enable", json={"code": pyotp.TOTP(secret).now()}
    )
    assert enabled.status_code == 200
    assert _login(staff_user.email, PASSWORD)[1].status_code == 401  # now needs a code

    r = owner_client.post(f"/api/v1/users/{staff_user.id}/reset-mfa")
    assert r.status_code == 200
    assert r.json()["totp_enabled"] is False
    assert staff_client.get("/api/v1/auth/me").status_code == 401
    assert _login(staff_user.email, PASSWORD)[1].status_code == 200


def test_owner_cannot_reset_their_own_password_or_mfa_here(owner_client, owner_user):
    base = f"/api/v1/users/{owner_user.id}"
    assert owner_client.post(base + "/reset-password", json={"new_password": NEW}).status_code == 409
    assert owner_client.post(base + "/reset-mfa").status_code == 409


def test_owner_can_unlock_an_account(owner_client, staff_user):
    _lock(staff_user.email)
    assert _login(staff_user.email, PASSWORD)[1].status_code == 429
    assert owner_client.get(f"/api/v1/users/{staff_user.id}").json()["is_locked"] is True

    r = owner_client.post(f"/api/v1/users/{staff_user.id}/unlock")
    assert r.status_code == 200
    assert r.json()["is_locked"] is False
    assert _login(staff_user.email, PASSWORD)[1].status_code == 200


def test_unknown_user_returns_404(owner_client):
    base = f"/api/v1/users/{uuid.uuid4()}"
    assert owner_client.get(base).status_code == 404
    assert owner_client.patch(base, json={"full_name": "Nobody Here"}).status_code == 404
    assert owner_client.post(base + "/reset-password", json={"new_password": TEMP}).status_code == 404
    assert owner_client.post(base + "/reset-mfa").status_code == 404
    assert owner_client.post(base + "/unlock").status_code == 404


def test_account_changes_are_audited_without_secrets(owner_client, owner_user, db):
    created = _create(owner_client).json()
    owner_client.post(
        f"/api/v1/users/{created['id']}/reset-password", json={"new_password": NEW}
    )
    owner_client.patch(f"/api/v1/users/{created['id']}", json={"is_active": False})

    rows = _audit(db, created["id"])
    assert [r.action for r in rows] == ["INSERT", "UPDATE", "UPDATE"]
    assert all(r.changed_by == owner_user.id for r in rows)
    assert rows[1].old_data["password_changed_at"] is None
    assert rows[1].new_data["password_changed_at"] is not None
    assert rows[2].new_data["is_active"] is False
    for row in rows:
        for data in (row.old_data or {}, row.new_data or {}):
            assert "password_hash" not in data
            assert "totp_secret" not in data


def test_changing_your_own_password_is_audited(staff_client, staff_user, db):
    assert _change_password(staff_client, PASSWORD, NEW).status_code == 204
    updates = [r for r in _audit(db, staff_user.id) if r.action == "UPDATE"]
    assert updates
    assert updates[-1].changed_by == staff_user.id
    assert updates[-1].new_data["password_changed_at"] is not None