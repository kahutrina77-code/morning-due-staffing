"""Create a user from the terminal.

Run from backend/:  python -m scripts.create_user --role owner
"""

import argparse
import getpass
import sys

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.user import User

MIN_PASSWORD_LENGTH = 12


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--role", choices=["owner", "staff"], default="owner")
    args = parser.parse_args()

    email = input("Email: ").strip().lower()
    full_name = input("Full name: ").strip()
    password = getpass.getpass(f"Password (min {MIN_PASSWORD_LENGTH} chars): ")
    if len(password) < MIN_PASSWORD_LENGTH:
        sys.exit("Password too short.")
    if password != getpass.getpass("Repeat password: "):
        sys.exit("Passwords do not match.")

    with SessionLocal() as db:
        if db.scalar(select(User).where(User.email == email)):
            sys.exit("A user with that email already exists.")
        db.add(
            User(
                email=email,
                full_name=full_name,
                password_hash=hash_password(password),
                role=args.role,
            )
        )
        db.commit()
    print(f"Created {args.role}: {email}")


if __name__ == "__main__":
    main()