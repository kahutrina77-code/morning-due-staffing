"""Create fake demo data for development.

Run from backend/:  python -m scripts.seed_demo
Refuses to run unless ENVIRONMENT=development. Everything it creates is made up
(the 555-01xx phone numbers are reserved for fiction).
"""

import sys
from datetime import timedelta

from sqlalchemy import select

from app.core.config import get_settings
from app.core.timeutil import business_today
from app.db.audit import set_audit_user
from app.db.session import SessionLocal
from app.models.caregiver import Caregiver
from app.models.user import User
from app.schemas.caregiver import CaregiverCreate, CaregiverUpdate
from app.schemas.facility import FacilityCreate
from app.schemas.posting import PostingCreate, PostingUpdate
from app.services import caregivers, facilities, postings
from app.services.documents import create_document
from app.services.storage import get_storage

PEOPLE = [
    ("Mary Wanjiku", "4255550101", "Everett", "CNA", 4, "Nights and weekends"),
    ("John Kamau", "4255550102", "Bothell", "HCA", 2, "Weekdays"),
    ("Peter Mwangi", "4255550103", "Redmond", "LPN", 7, "Any shift"),
    ("Grace Achieng", "4255550104", "Seattle", "RN", 10, "Days"),
    ("Samuel Otieno", "4255550105", "Lynnwood", "CNA", 1, None),
]

HOMES = [
    ("Everett AFH", "afh", "Jane Doe", "4255550111", "123 Example St", "Everett"),
    ("Bothell Group Home", "group_home", "Alan Smith", "4255550112", "45 Sample Ave", "Bothell"),
    ("Redmond Assisted Living", "assisted_living", "Rita Jones", "4255550113", "9 Demo Way", "Redmond"),
]


def main() -> None:
    if get_settings().environment != "development":
        sys.exit("Refusing to seed: ENVIRONMENT is not 'development'.")

    with SessionLocal() as db:
        actor = db.scalar(
            select(User)
            .where(User.role == "owner", User.is_active.is_(True))
            .order_by(User.created_at)
        )
        if actor is None:
            sys.exit("Create an owner first: python -m scripts.create_user --role owner")
        if db.scalar(select(Caregiver.id).where(Caregiver.phone == PEOPLE[0][1])):
            sys.exit("Demo data is already present.")
        set_audit_user(db, actor.id)

        people = {}
        for name, phone, city, credential, years, availability in PEOPLE:
            people[name] = caregivers.create_caregiver(
                db,
                CaregiverCreate(
                    full_name=name,
                    phone=phone,
                    city=city,
                    credential=credential,
                    experience_years=years,
                    availability=availability,
                ),
                actor,
            )

        homes = {}
        for name, kind, manager, phone, address, city in HOMES:
            homes[name] = facilities.create_facility(
                db,
                FacilityCreate(
                    name=name,
                    facility_type=kind,
                    manager_name=manager,
                    phone=phone,
                    address=address,
                    city=city,
                ),
                actor,
            )

        def submit(person: str, home: str, status: str | None = None) -> None:
            posting = postings.create_posting(
                db,
                PostingCreate(caregiver_id=people[person].id, facility_id=homes[home].id),
                actor,
            )
            if status:
                postings.update_posting(db, posting.id, PostingUpdate(status=status))

        # Postings first, so the expired document below doesn't need a confirmation
        submit("Mary Wanjiku", "Bothell Group Home", "declined")
        submit("Mary Wanjiku", "Everett AFH")
        submit("John Kamau", "Bothell Group Home", "interview")
        submit("Peter Mwangi", "Redmond Assisted Living", "hired")

        today = business_today()

        def add_doc(person: str, doc_type: str, label: str, days: int, tag: str) -> None:
            create_document(
                db,
                get_storage(),
                people[person].id,
                doc_type=doc_type,
                label=label,
                issued_on=None,
                expires_on=today + timedelta(days=days),
                filename=f"{doc_type}.pdf",
                data=b"%PDF-1.4\n% fake demo file " + tag.encode(),
                actor=actor,
            )

        add_doc("Mary Wanjiku", "certification", "WA HCA certificate", 200, "m1")
        add_doc("Mary Wanjiku", "tb_test", "TB test", 10, "m2")
        add_doc("Mary Wanjiku", "background_check", "Background check", -20, "m3")
        add_doc("Peter Mwangi", "certification", "LPN license", 300, "p1")
        add_doc("Grace Achieng", "cpr_first_aid", "CPR card", 25, "g1")

        caregivers.update_caregiver(
            db, people["Samuel Otieno"], CaregiverUpdate(status="inactive")
        )

        print(f"Created {len(people)} caregivers, {len(homes)} facilities, 4 postings, 5 documents.")


if __name__ == "__main__":
    main()