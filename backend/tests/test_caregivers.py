CAREGIVER = {
    "full_name": "Mary Wanjiku",
    "phone": "(425) 555-0123",
    "city": "Everett",
    "credential": "CNA",
    "experience_years": 4,
}


def test_requires_login(client):
    assert client.get("/api/v1/caregivers").status_code == 401


def test_create_normalizes_phone(staff_client):
    r = staff_client.post("/api/v1/caregivers", json=CAREGIVER)
    assert r.status_code == 201
    assert r.json()["phone"] == "4255550123"


def test_duplicate_phone_rejected_in_any_format(staff_client):
    assert staff_client.post("/api/v1/caregivers", json=CAREGIVER).status_code == 201
    other = CAREGIVER | {"full_name": "Someone Else", "phone": "425.555.0123"}
    assert staff_client.post("/api/v1/caregivers", json=other).status_code == 409


def test_search_finds_partial_name_typo_and_phone(staff_client):
    staff_client.post("/api/v1/caregivers", json=CAREGIVER)
    for q in ("wanj", "Wanjiko", "5550123"):
        r = staff_client.get("/api/v1/caregivers", params={"q": q})
        assert r.json()["total"] == 1, q
    assert staff_client.get("/api/v1/caregivers", params={"q": "zzzzzz"}).json()["total"] == 0


def test_deactivate_and_status_filter(staff_client):
    created = staff_client.post("/api/v1/caregivers", json=CAREGIVER).json()
    r = staff_client.patch(f"/api/v1/caregivers/{created['id']}", json={"status": "inactive"})
    assert r.status_code == 200
    assert r.json()["status"] == "inactive"
    active = staff_client.get("/api/v1/caregivers", params={"status": "active"}).json()
    assert active["total"] == 0


def test_patch_cannot_null_a_required_field(staff_client):
    created = staff_client.post("/api/v1/caregivers", json=CAREGIVER).json()
    r = staff_client.patch(f"/api/v1/caregivers/{created['id']}", json={"full_name": None})
    assert r.status_code == 422


def test_invalid_credential_rejected(staff_client):
    bad = CAREGIVER | {"credential": "MD", "phone": "425-555-0199"}
    assert staff_client.post("/api/v1/caregivers", json=bad).status_code == 422