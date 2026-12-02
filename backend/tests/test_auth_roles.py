import pyotp


def test_login_success_sets_cookie(client, staff_user, login):
    r = login(staff_user.email)
    assert r.status_code == 200
    assert r.json()["role"] == "staff"
    assert "md_session" in client.cookies


def test_wrong_password_rejected(staff_user, login):
    assert login(staff_user.email, "wrong-password-123").status_code == 401


def test_unknown_email_rejected(login):
    assert login("nobody@staffing-tests.com").status_code == 401


def test_me_requires_login(client):
    assert client.get("/api/v1/auth/me").status_code == 401


def test_staff_blocked_from_owner_route(staff_client):
    assert staff_client.get("/api/v1/auth/owner-test").status_code == 403


def test_owner_allowed_on_owner_route(client, make_user, login):
    owner = make_user("owner")
    assert login(owner.email).status_code == 200
    assert client.get("/api/v1/auth/owner-test").status_code == 200


def test_logout_invalidates_session_on_the_server(staff_client):
    token = staff_client.cookies.get("md_session")
    assert staff_client.get("/api/v1/auth/me").status_code == 200
    assert staff_client.post("/api/v1/auth/logout").status_code == 204
    # Replaying the old cookie must fail, not just the cleared browser cookie
    replay = staff_client.get("/api/v1/auth/me", headers={"Cookie": f"md_session={token}"})
    assert replay.status_code == 401


def test_account_locks_after_five_failures(staff_user, login):
    for _ in range(5):
        assert login(staff_user.email, "wrong-password-123").status_code == 401
    # Even the correct password is refused while locked
    assert login(staff_user.email).status_code == 429


def test_mfa_required_after_enabling(staff_client, staff_user, login):
    setup = staff_client.post("/api/v1/auth/mfa/setup")
    assert setup.status_code == 200
    secret = setup.json()["secret"]

    code = pyotp.TOTP(secret).now()
    enabled = staff_client.post("/api/v1/auth/mfa/enable", json={"code": code})
    assert enabled.status_code == 200
    staff_client.post("/api/v1/auth/logout")

    missing = login(staff_user.email)
    assert missing.status_code == 401
    assert "MFA" in missing.json()["detail"]

    assert login(staff_user.email, totp_code="000000").status_code == 401
    assert login(staff_user.email, totp_code=pyotp.TOTP(secret).now()).status_code == 200