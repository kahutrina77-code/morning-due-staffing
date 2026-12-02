FACILITY = {
    "name": "Everett AFH",
    "facility_type": "afh",
    "manager_name": "Jane Doe",
    "phone": "425-555-0100",
    "address": "123 Example St",
    "city": "Everett",
}


def test_create_facility(staff_client):
    r = staff_client.post("/api/v1/facilities", json=FACILITY)
    assert r.status_code == 201
    assert r.json()["phone"] == "4255550100"


def test_duplicate_name_in_same_city_rejected_case_insensitively(staff_client):
    assert staff_client.post("/api/v1/facilities", json=FACILITY).status_code == 201
    dup = FACILITY | {"name": "EVERETT afh"}
    assert staff_client.post("/api/v1/facilities", json=dup).status_code == 409


def test_same_name_in_a_different_city_is_allowed(staff_client):
    assert staff_client.post("/api/v1/facilities", json=FACILITY).status_code == 201
    other = FACILITY | {"city": "Bothell"}
    assert staff_client.post("/api/v1/facilities", json=other).status_code == 201


def test_search_by_partial_name(staff_client):
    staff_client.post("/api/v1/facilities", json=FACILITY)
    r = staff_client.get("/api/v1/facilities", params={"q": "everet"})
    assert r.json()["total"] == 1


def test_invalid_facility_type_rejected(staff_client):
    bad = FACILITY | {"facility_type": "hospital"}
    assert staff_client.post("/api/v1/facilities", json=bad).status_code == 422