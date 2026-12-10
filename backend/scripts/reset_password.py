"""Reset a user's password from the terminal (break-glass recovery).

Run from backend/:  python -m scripts.reset_password
"""

import getpass
import sys
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.user import User
from app.services.accounts import revoke_sessions, validate_password


def main() -> None:
    with SessionLocal() as db:
        print("Accounts:")
        for u in db.scalars(select(User).order_by(User.created_at)):
            print(f"  {u.role:6} | {u.email} | {'active' if u.is_active else 'DEACTIVATED'}")

        email = input("Email of the account to reset: ").strip().lower()
        user = db.scalar(select(User).where(User.email == email))
        if user is None:
            sys.exit("No user with that email.")

        password = getpass.getpass("New password (min 12 chars): ")
        if password != getpass.getpass("Repeat new password: "):
            sys.exit("Passwords do not match.")
        try:
            validate_password(password, user.email)
        except HTTPException as error:
            sys.exit(str(error.detail))

        user.password_hash = hash_password(password)
        user.must_change_password = False
        user.password_changed_at = datetime.now(timezone.utc)
        user.failed_login_count = 0
        user.locked_until = None
        revoke_sessions(db, user.id)
        db.commit()
        print(f"Password reset for {user.email} ({user.role}).")


if __name__ == "__main__":
    main()
