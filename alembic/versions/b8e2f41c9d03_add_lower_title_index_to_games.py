"""add lower(title) index to games

Revision ID: b8e2f41c9d03
Revises: a7c92e1f4b31
"""

from collections.abc import Sequence

from alembic import op

revision: str = "b8e2f41c9d03"
down_revision: str | None = "a7c92e1f4b31"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("CREATE INDEX IF NOT EXISTS ix_games_lower_title ON games (lower(title))")


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_games_lower_title")
