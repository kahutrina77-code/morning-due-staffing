import base64
import hashlib
import secrets
from functools import lru_cache

import pyotp
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from cryptography.fernet import Fernet, InvalidToken

from app.core.config import get_settings

_hasher = PasswordHasher()
# Verifying against this when an email is unknown keeps response timing similar
_DUMMY_HASH = _hasher.hash("not-a-real-password")

# Every Fernet token starts with this, and a base32 secret never does
ENCRYPTED_PREFIX = "gAAAA"


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerificationError, InvalidHashError):
        return False


def verify_dummy(password: str) -> None:
    verify_password(_DUMMY_HASH, password)


def needs_rehash(password_hash: str) -> bool:
    return _hasher.check_needs_rehash(password_hash)


def new_session_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


@lru_cache
def _fernet() -> Fernet:
    settings = get_settings()
    if settings.encryption_key:
        return Fernet(settings.encryption_key.encode())
    # Development only: production refuses to start without ENCRYPTION_KEY
    digest = hashlib.sha256(("md-dev-encryption:" + settings.secret_key).encode()).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt_secret(plain: str) -> str:
    return _fernet().encrypt(plain.encode()).decode()


def is_encrypted(stored: str) -> bool:
    return stored.startswith(ENCRYPTED_PREFIX)


def decrypt_secret(stored: str) -> str:
    if not is_encrypted(stored):
        # An older secret saved before encryption existed. scripts.encrypt_totp_secrets converts it.
        return stored
    try:
        return _fernet().decrypt(stored.encode()).decode()
    except InvalidToken:
        return ""  # can never verify, so a damaged or foreign value fails safely


def new_totp_secret() -> str:
    return pyotp.random_base32()


def totp_uri(secret: str, email: str) -> str:
    return pyotp.TOTP(secret).provisioning_uri(name=email, issuer_name="Morning Due")


def verify_totp(secret: str, code: str) -> bool:
    code = code.replace(" ", "")
    if not secret or not code:
        return False
    return pyotp.TOTP(secret).verify(code, valid_window=1)


def verify_user_totp(stored_secret: str | None, code: str) -> bool:
    """Check a code against the secret exactly as the database stores it."""
    if not stored_secret:
        return False
    return verify_totp(decrypt_secret(stored_secret), code)