import time

import pyotp
import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core import security
from app.core.config import Settings, get_settings
from app.core.ratelimit import SlidingWindowLimiter, login_limiter
from app.main import app


def production(**overrides) -> Settings:
    values = {
        "environment": "production",
        "secret_key": "k" * 40,
        "database_url": "postgresql+psycopg://user:pw@host/db",
        "encryption_key": Fernet.generate_key().decode(),
        "require_owner_mfa": None,
        **overrides,
    }
    return Settings(_env_file=None, **values)


def test_production_accepts_strong_settings():
    assert production().is_production is True


@pytest.mark.parametrize(
    "overrides",
    [
        {"secret_key": "change-me"},
        {"secret_key": "short"},
        {"encryption_key": ""},
        {"database_url": ""},
        {"encryption_key": "not-a-key"},
    ],
)
def test_production_refuses_weak_settings(overrides):
    with pytest.raises(ValidationError):
        production(**overrides)


def test_development_does_not_need_them():
    settings = Settings(
        _env_file=None,
        environment="development",
        secret_key="x",
        database_url="",
        encryption_key="",
        require_owner_mfa=None,
    )
    assert settings.owner_mfa_enforced is False


def test_owner_two_step_is_enforced_in_production_by_default():
    assert production().owner_mfa_enforced is True


def test_owner_two_step_can_be_switched_off_explicitly():
    assert production(require_owner_mfa=False).owner_mfa_enforced is False


def test_owner_two_step_can_be_switched_on_in_development():
    settings = Settings(
        _env_file=None, environment="development", secret_key="x", require_owner_mfa=True
    )
    assert settings.owner_mfa_enforced is True


def test_secret_encryption_round_trips():
    secret = security.new_totp_secret()
    stored = security.encrypt_secret(secret)
    assert stored != secret
    assert secret not in stored
    assert security.is_encrypted(stored)
    assert security.decrypt_secret(stored) == secret


def test_each_encryption_is_different():
    secret = security.new_totp_secret()
    assert security.encrypt_secret(secret) != security.encrypt_secret(secret)


def test_legacy_plain_secret_still_reads():
    secret = security.new_totp_secret()
    assert not security.is_encrypted(secret)
    assert security.decrypt_secret(secret) == secret


def test_tampered_secret_never_verifies():
    stored = security.encrypt_secret(security.new_totp_secret())
    broken = stored[:-4] + "AAAA"
    assert security.decrypt_secret(broken) == ""
    assert security.verify_user_totp(broken, "123456") is False


def test_verify_user_totp_checks_the_code():
    secret = security.new_totp_secret()
    stored = security.encrypt_secret(secret)
    assert security.verify_user_totp(stored, pyotp.TOTP(secret).now()) is True
    assert security.verify_user_totp(stored, "abcdef") is False
    assert security.verify_user_totp(None, "123456") is False


def test_limiter_blocks_after_the_limit_and_names_a_wait():
    limiter = SlidingWindowLimiter()
    assert limiter.check("a", 2) is None
    assert limiter.check("a", 2) is None
    wait = limiter.check("a", 2)
    assert wait is not None
    assert 0 < wait <= 60


def test_limiter_keeps_keys_separate():
    limiter = SlidingWindowLimiter()
    assert limiter.check("a", 1) is None
    assert limiter.check("a", 1) is not None
    assert limiter.check("b", 1) is None


def test_limiter_forgets_old_hits():
    limiter = SlidingWindowLimiter()
    assert limiter.check("a", 1, window=0.05) is None
    assert limiter.check("a", 1, window=0.05) is not None
    time.sleep(0.08)
    assert limiter.check("a", 1, window=0.05) is None


def test_responses_carry_security_headers():
    response = TestClient(app).get("/api/v1/health")
    assert response.status_code == 200
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "same-origin"
    assert response.headers["cache-control"] == "no-store"
    assert "content-security-policy" not in response.headers  # production only


def test_oversized_requests_are_refused(monkeypatch):
    monkeypatch.setattr(get_settings(), "max_request_bytes", 100)
    response = TestClient(app).post(
        "/api/v1/auth/login",
        json={"email": "someone@staffing-tests.com", "password": "x" * 500},
    )
    assert response.status_code == 413
    assert response.headers["x-content-type-options"] == "nosniff"


def test_login_is_rate_limited(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "login_rate_limit_per_minute", 3)
    login_limiter.reset()
    body = {"email": "nobody@staffing-tests.com", "password": "wrong-password-123"}
    try:
        for _ in range(3):
            assert client.post("/api/v1/auth/login", json=body).status_code == 401
        blocked = client.post("/api/v1/auth/login", json=body)
        assert blocked.status_code == 429
        assert int(blocked.headers["retry-after"]) >= 1
    finally:
        login_limiter.reset()