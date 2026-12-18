from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core import security
from app.core.config import get_settings
from app.core.deps import (
    SESSION_COOKIE,
    get_current_user,
    get_session_user,
    needs_mfa_setup,
    require_role,
)
from app.core.ratelimit import enforce_login_rate_limit
from app.db.audit import set_audit_user
from app.db.session import get_db
from app.models.user import User, UserSession
from app.schemas.auth import ChangePasswordIn, LoginRequest, MfaCodeIn, MfaSetupOut, UserOut
from app.services import accounts

router = APIRouter(prefix="/auth", tags=["auth"])
settings = get_settings()


def _invalid() -> HTTPException:
    return HTTPException(status_code=401, detail="Invalid email or password")


def _out(user: User) -> UserOut:
    out = UserOut.model_validate(user)
    out.must_setup_mfa = needs_mfa_setup(user)
    return out


@router.post(
    "/login", response_model=UserOut, dependencies=[Depends(enforce_login_rate_limit)]
)
def login(body: LoginRequest, response: Response, db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    user = db.scalar(select(User).where(User.email == body.email.lower()))

    if user is None or not user.is_active:
        security.verify_dummy(body.password)
        raise _invalid()

    set_audit_user(db, user.id)

    if user.locked_until and user.locked_until > now:
        raise HTTPException(status_code=429, detail="Account temporarily locked. Try later.")

    password_ok = security.verify_password(user.password_hash, body.password)

    if password_ok and user.totp_enabled and not body.totp_code:
        # Password was right; ask for the code without counting a failure
        raise HTTPException(status_code=401, detail="MFA code required")

    code_ok = True
    if password_ok and user.totp_enabled:
        code_ok = security.verify_user_totp(user.totp_secret, body.totp_code or "")

    if not (password_ok and code_ok):
        accounts.register_failed_login(db, user, now)
        raise _invalid()

    if security.needs_rehash(user.password_hash):
        user.password_hash = security.hash_password(body.password)
    user.failed_login_count = 0
    user.locked_until = None

    token = security.new_session_token()
    db.add(
        UserSession(
            token_hash=security.hash_token(token),
            user_id=user.id,
            expires_at=now + timedelta(hours=settings.session_hours),
        )
    )
    db.execute(delete(UserSession).where(UserSession.expires_at <= now))
    db.commit()

    response.set_cookie(
        key=SESSION_COOKIE,
        value=token,
        max_age=settings.session_hours * 3600,
        httponly=True,
        secure=settings.environment == "production",
        samesite="lax",
        path="/",
    )
    return _out(user)


@router.post("/logout")
def logout(
    token: str | None = Cookie(default=None, alias=SESSION_COOKIE),
    db: Session = Depends(get_db),
) -> Response:
    if token:
        db.execute(
            delete(UserSession).where(UserSession.token_hash == security.hash_token(token))
        )
        db.commit()
    response = Response(status_code=204)
    response.delete_cookie(SESSION_COOKIE, path="/")
    return response


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_session_user)):
    return _out(user)


@router.post("/password", status_code=204)
def change_password(
    body: ChangePasswordIn,
    token: str | None = Cookie(default=None, alias=SESSION_COOKIE),
    user: User = Depends(get_session_user),
    db: Session = Depends(get_db),
) -> Response:
    accounts.change_own_password(
        db,
        user,
        body.current_password,
        body.new_password,
        keep_token_hash=security.hash_token(token) if token else None,
    )
    return Response(status_code=204)


# The two-step routes use get_session_user, so an owner can reach them while setup is still required
@router.post("/mfa/setup", response_model=MfaSetupOut)
def mfa_setup(user: User = Depends(get_session_user), db: Session = Depends(get_db)):
    if user.totp_enabled:
        raise HTTPException(status_code=409, detail="MFA is already enabled")
    secret = security.new_totp_secret()
    user.totp_secret = security.encrypt_secret(secret)
    db.commit()
    return MfaSetupOut(secret=secret, otpauth_uri=security.totp_uri(secret, user.email))


@router.post("/mfa/enable", response_model=UserOut)
def mfa_enable(
    body: MfaCodeIn, user: User = Depends(get_session_user), db: Session = Depends(get_db)
):
    if user.totp_enabled:
        raise HTTPException(status_code=409, detail="MFA is already enabled")
    if not security.verify_user_totp(user.totp_secret, body.code):
        raise HTTPException(status_code=400, detail="Invalid code")
    user.totp_enabled = True
    db.commit()
    return _out(user)


# Kept so the role tests have an owner-only route to probe
@router.get("/owner-test")
def owner_test(user: User = Depends(require_role("owner"))):
    return {"ok": True, "role": user.role}