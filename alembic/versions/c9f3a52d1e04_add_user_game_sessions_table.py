"""add user_game_sessions table

Revision ID: c9f3a52d1e04
Revises: b8e2f41c9d03
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "c9f3a52d1e04"
down_revision: str | None = "b8e2f41c9d03"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "user_game_sessions",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("user_game_id", sa.String(), nullable=False),
        sa.Column("played_on", sa.Date(), nullable=False),
        sa.Column("duration_minutes", sa.Integer(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("synced_to_total", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(
            ["user_game_id"],
            ["user_games.id"],
            name=op.f("fk_user_game_sessions_user_game_id_user_games"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_user_game_sessions")),
    )
    op.create_index(
        op.f("ix_user_game_sessions_user_game_id"),
        "user_game_sessions",
        ["user_game_id"],
        unique=False,
    )
    op.create_index(
        "ix_user_game_sessions_user_game_played_on",
        "user_game_sessions",
        ["user_game_id", "played_on", "created_at"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_user_game_sessions_user_game_played_on", table_name="user_game_sessions")
    op.drop_index(op.f("ix_user_game_sessions_user_game_id"), table_name="user_game_sessions")
    op.drop_table("user_game_sessions")
