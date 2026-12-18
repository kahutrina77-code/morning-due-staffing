"""Turn off two-step sign-in for one account (break-glass recovery).

Run from backend/:  python -m scripts.reset_two_step
"""

import sys

from sqlalchemy import select

from app.db.session import SessionLocal
from app.models.user import User
from app.services.accounts import revoke_sessions


def main() -> None:
    email = input("Email of the account: ").strip().lower()
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        if user is None:
            sys.exit("No user with that email.")
        user.totp_enabled = False
        user.totp_secret = None
        revoke_sessions(db, user.id)
        db.commit()
        print(f"Two-step sign-in turned off for {user.email}. They can set it up again after signing in.")


if __name__ == "__main__":
    main()