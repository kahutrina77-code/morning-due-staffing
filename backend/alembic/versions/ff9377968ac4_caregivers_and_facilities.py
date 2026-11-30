"""caregivers and facilities

Revision ID: ff9377968ac4
Revises: 0cc9bf321171
Create Date: 2026-11-30 15:21:15.167473

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ff9377968ac4'
down_revision: Union[str, Sequence[str], None] = '0cc9bf321171'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table('caregivers',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('full_name', sa.String(length=120), nullable=False),
    sa.Column('phone', sa.String(length=10), nullable=False),
    sa.Column('email', sa.String(length=255), nullable=True),
    sa.Column('city', sa.String(length=80), nullable=False),
    sa.Column('credential', sa.String(length=10), nullable=False),
    sa.Column('experience_years', sa.Integer(), server_default='0', nullable=False),
    sa.Column('availability', sa.String(length=200), nullable=True),
    sa.Column('status', sa.String(length=20), server_default='active', nullable=False),
    sa.Column('created_by', sa.UUID(), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint("credential IN ('CNA', 'HCA', 'LPN', 'RN')", name=op.f('ck_caregivers_credential_valid')),
    sa.CheckConstraint("status IN ('active', 'inactive')", name=op.f('ck_caregivers_status_valid')),
    sa.CheckConstraint('experience_years BETWEEN 0 AND 60', name=op.f('ck_caregivers_experience_range')),
    sa.ForeignKeyConstraint(['created_by'], ['users.id'], name=op.f('fk_caregivers_created_by_users'), ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_caregivers')),
    sa.UniqueConstraint('phone', name=op.f('uq_caregivers_phone'))
    )
    op.create_index('ix_caregivers_full_name_trgm', 'caregivers', ['full_name'], unique=False, postgresql_using='gin', postgresql_ops={'full_name': 'gin_trgm_ops'})
    op.create_table('facilities',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('name', sa.String(length=160), nullable=False),
    sa.Column('facility_type', sa.String(length=30), nullable=False),
    sa.Column('manager_name', sa.String(length=120), nullable=False),
    sa.Column('phone', sa.String(length=10), nullable=False),
    sa.Column('email', sa.String(length=255), nullable=True),
    sa.Column('address', sa.String(length=255), nullable=False),
    sa.Column('city', sa.String(length=80), nullable=False),
    sa.Column('status', sa.String(length=20), server_default='active', nullable=False),
    sa.Column('created_by', sa.UUID(), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint("facility_type IN ('afh', 'group_home', 'assisted_living')", name=op.f('ck_facilities_facility_type_valid')),
    sa.CheckConstraint("status IN ('active', 'inactive')", name=op.f('ck_facilities_status_valid')),
    sa.ForeignKeyConstraint(['created_by'], ['users.id'], name=op.f('fk_facilities_created_by_users'), ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_facilities'))
    )
    op.create_index('ix_facilities_name_trgm', 'facilities', ['name'], unique=False, postgresql_using='gin', postgresql_ops={'name': 'gin_trgm_ops'})

    op.execute(
        """
        CREATE TRIGGER audit_caregivers
        AFTER INSERT OR UPDATE OR DELETE ON caregivers
        FOR EACH ROW EXECUTE FUNCTION audit_trigger('updated_at')
        """
    )
    op.execute(
        """
        CREATE TRIGGER audit_facilities
        AFTER INSERT OR UPDATE OR DELETE ON facilities
        FOR EACH ROW EXECUTE FUNCTION audit_trigger('updated_at')
        """
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.execute("DROP TRIGGER IF EXISTS audit_caregivers ON caregivers")
    op.execute("DROP TRIGGER IF EXISTS audit_facilities ON facilities")

    op.drop_index('ix_facilities_name_trgm', table_name='facilities', postgresql_using='gin', postgresql_ops={'name': 'gin_trgm_ops'})
    op.drop_table('facilities')
    op.drop_index('ix_caregivers_full_name_trgm', table_name='caregivers', postgresql_using='gin', postgresql_ops={'full_name': 'gin_trgm_ops'})
    op.drop_table('caregivers')