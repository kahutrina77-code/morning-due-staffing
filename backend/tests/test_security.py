import pyotp

from app.core import security


def test_password_roundtrip():
    hashed = security.hash_password("correct horse battery")
    assert security.verify_password(hashed, "correct horse battery")
    assert not security.verify_password(hashed, "wrong password")


def test_totp_roundtrip():
    secret = security.new_totp_secret()
    assert security.verify_totp(secret, pyotp.TOTP(secret).now())
    assert not security.verify_totp(secret, "abcdef")