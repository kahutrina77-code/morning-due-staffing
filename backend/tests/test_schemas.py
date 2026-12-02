import pytest
from pydantic import ValidationError

from app.schemas.caregiver import CaregiverCreate, CaregiverUpdate

VALID = {
    "full_name": "Mary Wanjiku",
    "phone": "425-555-0123",
    "city": "Everett",
    "credential": "CNA",
}


def test_phone_is_normalized():
    assert CaregiverCreate(**VALID | {"phone": "(425) 555-0123"}).phone == "4255550123"


def test_country_code_is_stripped():
    assert CaregiverCreate(**VALID | {"phone": "+1 425 555 0123"}).phone == "4255550123"


def test_bad_phone_rejected():
    with pytest.raises(ValidationError):
        CaregiverCreate(**VALID | {"phone": "12345"})


def test_bad_credential_rejected():
    with pytest.raises(ValidationError):
        CaregiverCreate(**VALID | {"credential": "MD"})


def test_update_rejects_null_required_field():
    with pytest.raises(ValidationError):
        CaregiverUpdate(full_name=None)
         