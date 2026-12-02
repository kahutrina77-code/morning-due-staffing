"""assignments and fees

Revision ID: d9f3b416069e
Revises: 04690614c64d
Create Date: 2026-12-02 11:01:20.485981

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd9f3b416069e'
down_revision: Union[str, Sequence[str], None] = '04690614c64d'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "assignments",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("posting_id", sa.UUID(), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("shift", sa.String(length=20), nullable=False),
        sa.Column("pay_rate", sa.Numeric(8, 2), nullable=False),
        sa.Column("schedule", sa.String(length=300), nullable=True),
        sa.Column("status", sa.String(length=20), server_default="scheduled", nullable=False),
        sa.Column("notes", sa.String(length=1000), nullable=True),
        sa.Column("created_by", sa.UUID(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
        ),
        sa.CheckConstraint(
            "shift IN ('day', 'evening', 'night', 'overnight', 'flexible')",
            name=op.f("ck_assignments_shift_valid"),
        ),
        sa.CheckConstraint(
            "status IN ('scheduled', 'active', 'completed', 'cancelled')",
            name=op.f("ck_assignments_status_valid"),
        ),
        sa.CheckConstraint("pay_rate > 0", name=op.f("ck_assignments_pay_rate_positive")),
        sa.CheckConstraint(
            "end_date IS NULL OR end_date >= start_date",
            name=op.f("ck_assignments_dates_ordered"),
        ),
        sa.ForeignKeyConstraint(
            ["posting_id"],
            ["postings.id"],
            name=op.f("fk_assignments_posting_id_postings"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["created_by"],
            ["users.id"],
            name=op.f("fk_assignments_created_by_users"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_assignments")),
        sa.UniqueConstraint("posting_id", name=op.f("uq_assignments_posting_id")),
    )
    op.create_index("ix_assignments_status", "assignments", ["status"])
    op.create_index("ix_assignments_start_date", "assignments", ["start_date"])

    op.create_table(
        "fees",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("posting_id", sa.UUID(), nullable=False),
        sa.Column("agreed_amount", sa.Numeric(10, 2), nullable=False),
        sa.Column("amount_paid", sa.Numeric(10, 2), server_default="0", nullable=False),
        sa.Column("payment_status", sa.String(length=20), server_default="pending", nullable=False),
        sa.Column("waived", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("invoiced_on", sa.Date(), nullable=True),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column("followup_due", sa.Date(), nullable=True),
        sa.Column("notes", sa.String(length=1000), nullable=True),
        sa.Column("created_by", sa.UUID(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
        ),
        sa.CheckConstraint(
            "payment_status IN ('pending', 'invoiced', 'partially_paid', 'paid', 'waived')",
            name=op.f("ck_fees_payment_status_valid"),
        ),
        sa.CheckConstraint("agreed_amount > 0", name=op.f("ck_fees_agreed_amount_positive")),
        sa.CheckConstraint(
            "amount_paid >= 0 AND amount_paid <= agreed_amount",
            name=op.f("ck_fees_amount_paid_range"),
        ),
        sa.ForeignKeyConstraint(
            ["posting_id"],
            ["postings.id"],
            name=op.f("fk_fees_posting_id_postings"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["created_by"],
            ["users.id"],
            name=op.f("fk_fees_created_by_users"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_fees")),
        sa.UniqueConstraint("posting_id", name=op.f("uq_fees_posting_id")),
    )
    op.create_index("ix_fees_payment_status", "fees", ["payment_status"])
    op.create_index("ix_fees_followup_due", "fees", ["followup_due"])

    op.execute(
        """
        CREATE TRIGGER audit_assignments
        AFTER INSERT OR UPDATE OR DELETE ON assignments
        FOR EACH ROW EXECUTE FUNCTION audit_trigger('updated_at')
        """
    )
    op.execute(
        """
        CREATE TRIGGER audit_fees
        AFTER INSERT OR UPDATE OR DELETE ON fees
        FOR EACH ROW EXECUTE FUNCTION audit_trigger('updated_at')
        """
    )


def downgrade() -> None:
    op.execute("DROP TRIGGER IF EXISTS audit_fees ON fees")
    op.execute("DROP TRIGGER IF EXISTS audit_assignments ON assignments")
    op.drop_index("ix_fees_followup_due", table_name="fees")
    op.drop_index("ix_fees_payment_status", table_name="fees")
    op.drop_table("fees")
    op.drop_index("ix_assignments_start_date", table_name="assignments")
    op.drop_index("ix_assignments_status", table_name="assignments")
    op.drop_table("assignments")
