"""postings

Revision ID: 04690614c64d
Revises: ff9377968ac4
Create Date: 2026-12-02 09:08:26.437641

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '04690614c64d'
down_revision: Union[str, Sequence[str], None] = 'ff9377968ac4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "postings",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("caregiver_id", sa.UUID(), nullable=False),
        sa.Column("facility_id", sa.UUID(), nullable=False),
        sa.Column("submitted_by", sa.UUID(), nullable=True),
        sa.Column("status", sa.String(length=20), server_default="pending", nullable=False),
        sa.Column("notes", sa.String(length=1000), nullable=True),
        sa.Column(
            "submitted_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
        ),
        sa.CheckConstraint(
            "status IN ('pending', 'interview', 'hired', 'declined', 'withdrawn', 'ended')",
            name=op.f("ck_postings_status_valid"),
        ),
        sa.ForeignKeyConstraint(
            ["caregiver_id"],
            ["caregivers.id"],
            name=op.f("fk_postings_caregiver_id_caregivers"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["facility_id"],
            ["facilities.id"],
            name=op.f("fk_postings_facility_id_facilities"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["submitted_by"],
            ["users.id"],
            name=op.f("fk_postings_submitted_by_users"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_postings")),
    )
    op.create_index(
        "ix_postings_caregiver_submitted", "postings", ["caregiver_id", "submitted_at"]
    )
    op.create_index(
        "ix_postings_facility_submitted", "postings", ["facility_id", "submitted_at"]
    )
    op.create_index(
        "uq_postings_open_pair",
        "postings",
        ["caregiver_id", "facility_id"],
        unique=True,
        postgresql_where=sa.text("status IN ('pending', 'interview', 'hired')"),
    )

    op.execute(
        """
        CREATE TRIGGER audit_postings
        AFTER INSERT OR UPDATE OR DELETE ON postings
        FOR EACH ROW EXECUTE FUNCTION audit_trigger('updated_at')
        """
    )


def downgrade() -> None:
    op.execute("DROP TRIGGER IF EXISTS audit_postings ON postings")
    op.drop_index("uq_postings_open_pair", table_name="postings")
    op.drop_index("ix_postings_facility_submitted", table_name="postings")
    op.drop_index("ix_postings_caregiver_submitted", table_name="postings")
    op.drop_table("postings")