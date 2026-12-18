"""Encrypt any two-step secrets saved before encryption existed.

Run from backend/:  python -m scripts.encrypt_totp_secrets
Safe to run more than once.
"""

from sqlalchemy import select

from app.core import security
from app.db.session import SessionLocal
from app.models.user import User


def main() -> None:
    converted = 0
    with SessionLocal() as db:
        for user in db.scalars(select(User).where(User.totp_secret.is_not(None))):
            if user.totp_secret and not security.is_encrypted(user.totp_secret):
                user.totp_secret = security.encrypt_secret(user.totp_secret)
                converted += 1
        db.commit()
    print(f"Encrypted {converted} secret(s).")


if __name__ == "__main__":
    main()