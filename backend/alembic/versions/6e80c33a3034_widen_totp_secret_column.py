"""widen totp secret column

Revision ID: 6e80c33a3034
Revises: 7291d252b8ab
Create Date: 2026-12-17 23:11:35.113147

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '6e80c33a3034'
down_revision: Union[str, Sequence[str], None] = '7291d252b8ab'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column(
        "users",
        "totp_secret",
        existing_type=sa.String(length=64),
        type_=sa.String(length=255),
        existing_nullable=True,
    )


def downgrade() -> None:
    # Fails if any stored secret is longer than 64 characters (every encrypted one is)
    op.alter_column(
        "users",
        "totp_secret",
        existing_type=sa.String(length=255),
        type_=sa.String(length=64),
        existing_nullable=True,
    )