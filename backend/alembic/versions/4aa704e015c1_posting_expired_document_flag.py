"""posting expired document flag

Revision ID: 4aa704e015c1
Revises: f8f1aa7a9f9b
Create Date: 2026-12-07 06:42:19.986004

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '4aa704e015c1'
down_revision: Union[str, Sequence[str], None] = 'f8f1aa7a9f9b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "postings",
        sa.Column(
            "sent_with_expired_documents",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    op.drop_column("postings", "sent_with_expired_documents")