import pytest

CAREGIVER = {
    "full_name": "Mary Wanjiku",
    "phone": "(425) 555-0123",
    "city": "Everett",
    "credential": "CNA",
}
FACILITY = {
    "name": "Everett AFH",
    "facility_type": "afh",
    "manager_name": "Jane Doe",
    "phone": "425-555-0100",
    "address": "123 Example St",
    "city": "Everett",
}


def _make_changes(staff_client) -> dict:
    created = staff_client.post("/api/v1/caregivers", json=CAREGIVER).json()
    staff_client.patch(f"/api/v1/caregivers/{created['id']}", json={"status": "inactive"})
    return created


def test_requires_login(client):
    assert client.get("/api/v1/audit").status_code == 401


def test_staff_cannot_read_the_audit_log(staff_client):
    assert staff_client.get("/api/v1/audit").status_code == 403


def test_owner_sees_newest_first_with_who_and_what(staff_client, owner_client, staff_user):
    created = _make_changes(staff_client)
    r = owner_client.get("/api/v1/audit", params={"table_name": "caregivers"})
    assert r.status_code == 200
    body = r.json()
    assert body["total"] == 2

    update, insert = body["items"]
    assert update["action"] == "UPDATE"
    assert insert["action"] == "INSERT"
    assert update["row_id"] == insert["row_id"] == created["id"]
    assert update["changed_by"] == str(staff_user.id)
    assert update["changed_by_name"] == staff_user.full_name
    assert update["changes"] == [{"field": "status", "old": "active", "new": "inactive"}]
    fields = {change["field"] for change in insert["changes"]}
    assert {"full_name", "phone", "status"} <= fields


def test_filters(staff_client, owner_client):
    created = _make_changes(staff_client)
    staff_client.post("/api/v1/facilities", json=FACILITY)

    one_record = owner_client.get("/api/v1/audit", params={"row_id": created["id"]}).json()
    assert one_record["total"] == 2

    updates = owner_client.get(
        "/api/v1/audit", params={"action": "UPDATE", "table_name": "caregivers"}
    ).json()
    assert updates["total"] == 1

    facilities = owner_client.get("/api/v1/audit", params={"table_name": "facilities"}).json()
    assert facilities["total"] == 1


def test_filter_by_person(staff_client, owner_client, staff_user):
    _make_changes(staff_client)
    mine = owner_client.get("/api/v1/audit", params={"changed_by": str(staff_user.id)}).json()
    assert mine["total"] >= 2
    assert all(item["changed_by"] == str(staff_user.id) for item in mine["items"])


def test_pagination(staff_client, owner_client):
    _make_changes(staff_client)
    params = {"table_name": "caregivers", "limit": 1}
    first = owner_client.get("/api/v1/audit", params=params).json()
    assert first["total"] == 2
    assert len(first["items"]) == 1

    second = owner_client.get("/api/v1/audit", params={**params, "offset": 1}).json()
    assert second["items"][0]["action"] == "INSERT"


@pytest.mark.parametrize(
    "params",
    [
        {"table_name": "sessions"},
        {"action": "TRUNCATE"},
        {"changed_by": "not-a-uuid"},
        {"limit": 0},
        {"limit": 101},
    ],
)
def test_bad_filters_are_rejected(owner_client, params):
    assert owner_client.get("/api/v1/audit", params=params).status_code == 422


def test_secrets_never_appear(owner_client, staff_user):
    r = owner_client.get("/api/v1/audit", params={"table_name": "users"})
    assert r.status_code == 200
    assert r.json()["total"] >= 2
    assert "password_hash" not in r.text
    assert "totp_secret" not in r.text