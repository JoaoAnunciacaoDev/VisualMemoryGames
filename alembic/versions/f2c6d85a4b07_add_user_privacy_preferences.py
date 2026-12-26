"""add sessions_public and achievements_public to users

Revision ID: f2c6d85a4b07
Revises: e1b5c74f3a06
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "f2c6d85a4b07"
down_revision: str | None = "e1b5c74f3a06"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("sessions_public", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "users",
        sa.Column("achievements_public", sa.Boolean(), nullable=False, server_default=sa.false()),
    )


def downgrade() -> None:
    op.drop_column("users", "achievements_public")
    op.drop_column("users", "sessions_public")
