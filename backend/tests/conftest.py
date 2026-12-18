"""Shared test fixtures.

Tests run against a SEPARATE Neon branch (TEST_DATABASE_URL), never the dev
database. Every database test starts from empty tables.
"""

import os
from pathlib import Path

import pytest
from dotenv import dotenv_values
from sqlalchemy import text
from sqlalchemy.engine import make_url
import atexit
import shutil
import tempfile

BACKEND_DIR = Path(__file__).resolve().parents[1]
PASSWORD = "correct-horse-battery"

_env_file = dotenv_values(BACKEND_DIR / ".env")
_dev_url = os.environ.get("DATABASE_URL") or _env_file.get("DATABASE_URL") or ""
_test_url = os.environ.get("TEST_DATABASE_URL") or _env_file.get("TEST_DATABASE_URL") or ""
_storage_dir = tempfile.mkdtemp(prefix="md-test-storage-")
os.environ["STORAGE_DIR"] = _storage_dir
atexit.register(shutil.rmtree, _storage_dir, ignore_errors=True)


def _same_database(a: str, b: str) -> bool:
    try:
        ua, ub = make_url(a), make_url(b)
    except Exception:
        return False
    return (ua.host, ua.database) == (ub.host, ub.database)


_SAFE = bool(_test_url) and not _same_database(_test_url, _dev_url)

# Must run before any app module reads settings. If the test URL is missing or
# unsafe, the app is pointed at an unreachable address so dev data is never touched.
os.environ["DATABASE_URL"] = (
    _test_url if _SAFE else "postgresql+psycopg://blocked:blocked@invalid.invalid/blocked"
)
os.environ.setdefault("SECRET_KEY", "test-secret-key-not-for-production")
os.environ["ENVIRONMENT"] = "development"
os.environ["REQUIRE_OWNER_MFA"] = "false"
os.environ["LOGIN_RATE_LIMIT_PER_MINUTE"] = "0"


@pytest.fixture(scope="session")
def _migrated():
    if not _SAFE:
        pytest.fail(
            "TEST_DATABASE_URL is missing, or points at the same database as "
            "DATABASE_URL. Create a Neon branch for tests and set TEST_DATABASE_URL "
            "in backend/.env.",
            pytrace=False,
        )
    from alembic import command
    from alembic.config import Config

    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    command.upgrade(cfg, "head")


@pytest.fixture
def clean_db(_migrated):
    from app.db.session import engine

    with engine.begin() as conn:
        tables = (
            conn.execute(
                text(
                    "SELECT tablename FROM pg_tables "
                    "WHERE schemaname = 'public' AND tablename <> 'alembic_version'"
                )
            )
            .scalars()
            .all()
        )
        if tables:
            names = ", ".join(f'"{t}"' for t in tables)
            conn.execute(text(f"TRUNCATE {names} RESTART IDENTITY CASCADE"))
    yield


@pytest.fixture
def db(clean_db):
    from app.db.session import SessionLocal

    with SessionLocal() as session:
        yield session


@pytest.fixture
def client(clean_db):
    from fastapi.testclient import TestClient

    from app.main import app

    return TestClient(app)


@pytest.fixture
def make_user(db):
    from app.core.security import hash_password
    from app.models.user import User

    def _make(role: str = "staff", email: str | None = None, password: str = PASSWORD):
        user = User(
            email=email or f"{role}@staffing-tests.com",
            full_name=f"Test {role.title()}",
            password_hash=hash_password(password),
            role=role,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user

    return _make


@pytest.fixture
def login(client):
    def _login(email: str, password: str = PASSWORD, **extra):
        return client.post(
            "/api/v1/auth/login", json={"email": email, "password": password, **extra}
        )

    return _login


@pytest.fixture
def staff_user(make_user):
    return make_user("staff")


@pytest.fixture
def staff_client(client, staff_user, login):
    assert login(staff_user.email).status_code == 200
    return client

@pytest.fixture
def owner_user(make_user):
    return make_user("owner")


@pytest.fixture
def owner_client(owner_user):
    """A second, separately logged-in client, so staff and owner can act in one test."""
    from fastapi.testclient import TestClient

    from app.main import app

    owner = TestClient(app)
    response = owner.post(
        "/api/v1/auth/login", json={"email": owner_user.email, "password": PASSWORD}
    )
    assert response.status_code == 200, response.text
    return owner


@pytest.fixture
def new_posting(staff_client):
    """Factory: creates a caregiver, a facility and a posting in the given status."""
    import itertools

    counter = itertools.count(1)
    chains = {
        "pending": [],
        "hired": ["hired"],
        "declined": ["declined"],
        "ended": ["hired", "ended"],
    }

    def _make(status="pending", caregiver_name=None, facility_name=None) -> dict:
        n = next(counter)
        caregiver = staff_client.post(
            "/api/v1/caregivers",
            json={
                "full_name": caregiver_name or f"Test Caregiver {n}",
                "phone": f"42555500{n:02d}",
                "city": "Everett",
                "credential": "CNA",
            },
        )
        assert caregiver.status_code == 201, caregiver.text
        facility = staff_client.post(
            "/api/v1/facilities",
            json={
                "name": facility_name or f"Test Facility {n}",
                "facility_type": "afh",
                "manager_name": "Jane Doe",
                "phone": "4255550100",
                "address": "123 Example St",
                "city": "Everett",
            },
        )
        assert facility.status_code == 201, facility.text
        posting = staff_client.post(
            "/api/v1/postings",
            json={
                "caregiver_id": caregiver.json()["id"],
                "facility_id": facility.json()["id"],
            },
        )
        assert posting.status_code == 201, posting.text
        result = posting.json()
        for step in chains[status]:
            patched = staff_client.patch(
                f"/api/v1/postings/{result['id']}", json={"status": step}
            )
            assert patched.status_code == 200, patched.text
            result = patched.json()
        return result

    return _make