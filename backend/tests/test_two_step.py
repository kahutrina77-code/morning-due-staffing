import pyotp
import pytest

from app.core import security
from app.core.config import get_settings
from app.models.user import User


@pytest.fixture
def enforced(monkeypatch):
    monkeypatch.setattr(get_settings(), "require_owner_mfa", True)


def _enable(client) -> str:
    secret = client.post("/api/v1/auth/mfa/setup").json()["secret"]
    r = client.post("/api/v1/auth/mfa/enable", json={"code": pyotp.TOTP(secret).now()})
    assert r.status_code == 200, r.text
    return secret


def test_secret_is_stored_encrypted(staff_client, staff_user, db):
    secret = staff_client.post("/api/v1/auth/mfa/setup").json()["secret"]
    db.expire_all()
    stored = db.get(User, staff_user.id).totp_secret
    assert stored != secret
    assert secret not in stored
    assert security.is_encrypted(stored)
    assert security.decrypt_secret(stored) == secret


def test_encrypted_secret_signs_in_after_setup(staff_client, staff_user, login):
    secret = _enable(staff_client)
    staff_client.post("/api/v1/auth/logout")
    assert login(staff_user.email, totp_code=pyotp.TOTP(secret).now()).status_code == 200


def test_legacy_plain_secret_still_signs_in(staff_user, login, db):
    secret = security.new_totp_secret()
    user = db.get(User, staff_user.id)
    user.totp_secret = secret
    user.totp_enabled = True
    db.commit()

    assert login(staff_user.email).status_code == 401  # a code is needed
    assert login(staff_user.email, totp_code=pyotp.TOTP(secret).now()).status_code == 200


def test_wrong_code_does_not_turn_two_step_on(staff_client):
    staff_client.post("/api/v1/auth/mfa/setup")
    r = staff_client.post("/api/v1/auth/mfa/enable", json={"code": "000000"})
    assert r.status_code == 400
    assert staff_client.get("/api/v1/auth/me").json()["totp_enabled"] is False


def test_setup_is_not_forced_when_switched_off(owner_client):
    assert owner_client.get("/api/v1/auth/me").json()["must_setup_mfa"] is False


def test_owner_must_set_up_two_step_before_using_the_app(enforced, client, make_user, login):
    owner = make_user("owner")
    r = login(owner.email)
    assert r.status_code == 200
    assert r.json()["must_setup_mfa"] is True

    blocked = client.get("/api/v1/caregivers")
    assert blocked.status_code == 403
    assert blocked.json()["detail"]["code"] == "mfa_setup_required"
    assert client.get("/api/v1/fees").status_code == 403
    assert client.get("/api/v1/auth/me").status_code == 200

    _enable(client)
    assert client.get("/api/v1/caregivers").status_code == 200
    assert client.get("/api/v1/auth/me").json()["must_setup_mfa"] is False


def test_staff_are_not_forced_to_set_up_two_step(enforced, staff_client):
    assert staff_client.get("/api/v1/auth/me").json()["must_setup_mfa"] is False
    assert staff_client.get("/api/v1/caregivers").status_code == 200
