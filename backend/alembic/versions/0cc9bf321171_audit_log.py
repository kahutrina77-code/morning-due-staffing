"""audit log

Revision ID: 0cc9bf321171
Revises: 13d44cab5c75
Create Date: 2026-11-30 14:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = '0cc9bf321171'
down_revision: Union[str, Sequence[str], None] = '13d44cab5c75'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table('audit_log',
    sa.Column('id', sa.BigInteger(), autoincrement=True, nullable=False),
    sa.Column('table_name', sa.String(length=63), nullable=False),
    sa.Column('row_id', sa.String(length=64), nullable=False),
    sa.Column('action', sa.String(length=10), nullable=False),
    sa.Column('changed_by', sa.UUID(), nullable=True),
    sa.Column('old_data', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    sa.Column('new_data', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    sa.Column('changed_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_audit_log'))
    )
    op.create_index('ix_audit_log_table_row', 'audit_log', ['table_name', 'row_id'], unique=False)
    op.create_index(op.f('ix_audit_log_changed_at'), 'audit_log', ['changed_at'], unique=False)

    op.execute(
        """
        CREATE OR REPLACE FUNCTION audit_trigger() RETURNS trigger AS $$
        DECLARE
            excluded text[] := COALESCE(TG_ARGV, ARRAY[]::text[]);
            actor uuid;
            rid text;
            old_row jsonb;
            new_row jsonb;
        BEGIN
            BEGIN
                actor := NULLIF(current_setting('app.user_id', true), '')::uuid;
            EXCEPTION WHEN others THEN
                actor := NULL;
            END;

            IF TG_OP = 'INSERT' THEN
                rid := to_jsonb(NEW) ->> 'id';
                new_row := to_jsonb(NEW) - excluded;
            ELSIF TG_OP = 'UPDATE' THEN
                rid := to_jsonb(NEW) ->> 'id';
                old_row := to_jsonb(OLD) - excluded;
                new_row := to_jsonb(NEW) - excluded;
                IF old_row = new_row THEN
                    RETURN NULL;
                END IF;
            ELSE
                rid := to_jsonb(OLD) ->> 'id';
                old_row := to_jsonb(OLD) - excluded;
            END IF;

            INSERT INTO audit_log (table_name, row_id, action, changed_by, old_data, new_data)
            VALUES (TG_TABLE_NAME, rid, TG_OP, actor, old_row, new_row);
            RETURN NULL;
        END;
        $$ LANGUAGE plpgsql
        """
    )
    op.execute(
        """
        CREATE TRIGGER audit_users
        AFTER INSERT OR UPDATE OR DELETE ON users
        FOR EACH ROW
        EXECUTE FUNCTION audit_trigger('password_hash', 'totp_secret', 'updated_at')
        """
    )
    op.execute(
        """
        CREATE OR REPLACE FUNCTION audit_log_immutable() RETURNS trigger AS $$
        BEGIN
            RAISE EXCEPTION 'audit_log is append-only';
        END;
        $$ LANGUAGE plpgsql
        """
    )
    op.execute(
        """
        CREATE TRIGGER audit_log_no_change
        BEFORE UPDATE OR DELETE ON audit_log
        FOR EACH ROW
        EXECUTE FUNCTION audit_log_immutable()
        """
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.execute("DROP TRIGGER IF EXISTS audit_users ON users")
    op.execute("DROP TRIGGER IF EXISTS audit_log_no_change ON audit_log")
    op.execute("DROP FUNCTION IF EXISTS audit_log_immutable()")
    op.execute("DROP FUNCTION IF EXISTS audit_trigger()")

    op.drop_index(op.f('ix_audit_log_changed_at'), table_name='audit_log')
    op.drop_index('ix_audit_log_table_row', table_name='audit_log')
    op.drop_table('audit_log')