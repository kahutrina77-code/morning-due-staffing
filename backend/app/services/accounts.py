import uuid
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import delete, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core import security
from app.models.user import User, UserSession
from app.schemas.user import UserCreate, UserUpdate

MAX_FAILED_LOGINS = 5
LOCK_MINUTES = 15


def validate_password(password: str, email: str) -> None:
    if len(password) < 12 or len(password) > 128:
        raise HTTPException(422, "Password must be 12 to 128 characters")
    if password.strip().lower() == email.strip().lower():
        raise HTTPException(422, "Password cannot be the same as the email address")
    if len(set(password)) < 5:
        raise HTTPException(422, "Password is too repetitive")


def register_failed_login(db: Session, user: User, now: datetime) -> None:
    user.failed_login_count += 1
    if user.failed_login_count >= MAX_FAILED_LOGINS:
        user.locked_until = now + timedelta(minutes=LOCK_MINUTES)
        user.failed_login_count = 0
    db.commit()


def revoke_sessions(db: Session, user_id: uuid.UUID, keep_token_hash: str | None = None) -> None:
    stmt = delete(UserSession).where(UserSession.user_id == user_id)
    if keep_token_hash:
        stmt = stmt.where(UserSession.token_hash != keep_token_hash)
    db.execute(stmt)


def _set_password(user: User, password: str, *, must_change: bool) -> None:
    user.password_hash = security.hash_password(password)
    user.must_change_password = must_change
    # The audit log never stores the hash, so this timestamp is the visible trace
    user.password_changed_at = datetime.now(timezone.utc)
    user.failed_login_count = 0
    user.locked_until = None


def get_user(db: Session, user_id: uuid.UUID) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user


def list_users(
    db: Session,
    *,
    q: str | None,
    role: str | None,
    is_active: bool | None,
    limit: int,
    offset: int,
) -> tuple[list[User], int]:
    stmt = select(User)
    if q:
        stmt = stmt.where(
            or_(
                User.email.icontains(q, autoescape=True),
                User.full_name.icontains(q, autoescape=True),
            )
        )
    if role:
        stmt = stmt.where(User.role == role)
    if is_active is not None:
        stmt = stmt.where(User.is_active.is_(is_active))

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    stmt = stmt.order_by(User.full_name, User.email).limit(limit).offset(offset)
    return list(db.scalars(stmt)), total


def create_user(db: Session, data: UserCreate) -> User:
    email = data.email.lower()
    validate_password(data.password, email)
    if db.scalar(select(User.id).where(User.email == email)) is not None:
        raise HTTPException(409, "A user with this email already exists")

    user = User(
        email=email,
        full_name=data.full_name,
        role=data.role,
        password_hash=security.hash_password(data.password),
        must_change_password=True,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "A user with this email already exists")
    db.refresh(user)
    return user


def update_user(db: Session, actor: User, user_id: uuid.UUID, data: UserUpdate) -> User:
    user = get_user(db, user_id)
    changes = data.model_dump(exclude_unset=True)

    if user.id == actor.id:
        if "role" in changes and changes["role"] != user.role:
            raise HTTPException(409, "You cannot change your own role")
        if changes.get("is_active") is False:
            raise HTTPException(409, "You cannot deactivate your own account")

    for key, value in changes.items():
        setattr(user, key, value)
    if changes.get("is_active") is False:
        revoke_sessions(db, user.id)
    db.commit()
    db.refresh(user)
    return user


def reset_password(db: Session, actor: User, user_id: uuid.UUID, new_password: str) -> User:
    user = get_user(db, user_id)
    if user.id == actor.id:
        raise HTTPException(409, "Use 'change password' for your own account")
    validate_password(new_password, user.email)
    _set_password(user, new_password, must_change=True)
    revoke_sessions(db, user.id)
    db.commit()
    db.refresh(user)
    return user


def reset_mfa(db: Session, actor: User, user_id: uuid.UUID) -> User:
    user = get_user(db, user_id)
    if user.id == actor.id:
        raise HTTPException(409, "You cannot reset MFA on your own account")
    user.totp_enabled = False
    user.totp_secret = None
    revoke_sessions(db, user.id)
    db.commit()
    db.refresh(user)
    return user


def unlock(db: Session, user_id: uuid.UUID) -> User:
    user = get_user(db, user_id)
    user.failed_login_count = 0
    user.locked_until = None
    db.commit()
    db.refresh(user)
    return user


def change_own_password(
    db: Session,
    user: User,
    current_password: str,
    new_password: str,
    keep_token_hash: str | None,
) -> None:
    now = datetime.now(timezone.utc)
    if user.locked_until and user.locked_until > now:
        raise HTTPException(429, "Account temporarily locked. Try later.")
    if not security.verify_password(user.password_hash, current_password):
        register_failed_login(db, user, now)
        raise HTTPException(400, "Current password is incorrect")
    if new_password == current_password:
        raise HTTPException(422, "The new password must be different from the current one")
    validate_password(new_password, user.email)

    _set_password(user, new_password, must_change=False)
    revoke_sessions(db, user.id, keep_token_hash)
    db.commit()