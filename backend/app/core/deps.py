from datetime import datetime, timezone

from fastapi import Cookie, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.security import hash_token
from app.db.audit import set_audit_user
from app.db.session import get_db
from app.models.user import User, UserSession

SESSION_COOKIE = "md_session"


def get_session_user(
    token: str | None = Cookie(default=None, alias=SESSION_COOKIE),
    db: Session = Depends(get_db),
) -> User:
    """Valid session only. Used by the few routes a user may call before changing a temporary password."""
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")

    session = db.get(UserSession, hash_token(token))
    if session is None or session.expires_at <= datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")

    user = db.get(User, session.user_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=401, detail="Not authenticated")
    set_audit_user(db, user.id)
    return user


def get_current_user(user: User = Depends(get_session_user)) -> User:
    if user.must_change_password:
        raise HTTPException(
            status_code=403,
            detail={
                "code": "password_change_required",
                "message": "You must change your password before continuing.",
            },
        )
    return user


def require_role(*roles: str):
    def checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return user

    return checker