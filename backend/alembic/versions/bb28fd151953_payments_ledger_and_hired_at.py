"""payments ledger and hired_at

Revision ID: bb28fd151953
Revises: d9f3b416069e
Create Date: 2026-12-03 09:25:04.673908

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'bb28fd151953'
down_revision: Union[str, Sequence[str], None] = 'd9f3b416069e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("postings", sa.Column("hired_at", sa.DateTime(timezone=True), nullable=True))
    op.create_index("ix_postings_hired_at", "postings", ["hired_at"])

    # One-off data fix: don't write audit rows for the backfill itself
    op.execute("ALTER TABLE postings DISABLE TRIGGER audit_postings")
    op.execute(
        """
        UPDATE postings p
        SET hired_at = a.first_hired
        FROM (
            SELECT row_id, MIN(changed_at) AS first_hired
            FROM audit_log
            WHERE table_name = 'postings'
              AND action = 'UPDATE'
              AND new_data ->> 'status' = 'hired'
            GROUP BY row_id
        ) a
        WHERE a.row_id = p.id::text AND p.hired_at IS NULL
        """
    )
    op.execute(
        "UPDATE postings SET hired_at = updated_at "
        "WHERE status IN ('hired', 'ended') AND hired_at IS NULL"
    )
    op.execute("ALTER TABLE postings ENABLE TRIGGER audit_postings")

    op.create_table(
        "payments",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("fee_id", sa.UUID(), nullable=False),
        sa.Column("amount", sa.Numeric(10, 2), nullable=False),
        sa.Column("paid_on", sa.Date(), nullable=False),
        sa.Column("method", sa.String(length=20), nullable=False),
        sa.Column("reference", sa.String(length=100), nullable=True),
        sa.Column("notes", sa.String(length=500), nullable=True),
        sa.Column("voided_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("void_reason", sa.String(length=300), nullable=True),
        sa.Column("voided_by", sa.UUID(), nullable=True),
        sa.Column("created_by", sa.UUID(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
        ),
        sa.CheckConstraint("amount > 0", name=op.f("ck_payments_amount_positive")),
        sa.CheckConstraint(
            "method IN ('check', 'ach', 'cash', 'card', 'other')",
            name=op.f("ck_payments_method_valid"),
        ),
        sa.CheckConstraint(
            "(voided_at IS NULL) = (void_reason IS NULL)",
            name=op.f("ck_payments_void_consistent"),
        ),
        sa.ForeignKeyConstraint(
            ["fee_id"], ["fees.id"], name=op.f("fk_payments_fee_id_fees"), ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(
            ["voided_by"], ["users.id"], name=op.f("fk_payments_voided_by_users"), ondelete="SET NULL"
        ),
        sa.ForeignKeyConstraint(
            ["created_by"], ["users.id"], name=op.f("fk_payments_created_by_users"), ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_payments")),
    )
    op.create_index("ix_payments_fee_id", "payments", ["fee_id"])
    op.create_index("ix_payments_paid_on", "payments", ["paid_on"])

    # Existing running totals become one opening-balance payment each
    op.execute(
        """
        INSERT INTO payments (id, fee_id, amount, paid_on, method, notes)
        SELECT gen_random_uuid(), id, amount_paid,
               (updated_at AT TIME ZONE 'America/Los_Angeles')::date,
               'other', 'Migrated opening balance'
        FROM fees
        WHERE amount_paid > 0
        """
    )

    op.execute(
        """
        CREATE TRIGGER audit_payments
        AFTER INSERT OR UPDATE OR DELETE ON payments
        FOR EACH ROW EXECUTE FUNCTION audit_trigger()
        """
    )


def downgrade() -> None:
    op.execute("DROP TRIGGER IF EXISTS audit_payments ON payments")
    op.drop_index("ix_payments_paid_on", table_name="payments")
    op.drop_index("ix_payments_fee_id", table_name="payments")
    op.drop_table("payments")
    op.drop_index("ix_postings_hired_at", table_name="postings")
    op.drop_column("postings", "hired_at")