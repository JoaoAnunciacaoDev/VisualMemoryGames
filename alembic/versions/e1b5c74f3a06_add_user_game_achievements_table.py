"""add user_game_achievements table

Revision ID: e1b5c74f3a06
Revises: d0a4b63e2f05
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "e1b5c74f3a06"
down_revision: str | None = "d0a4b63e2f05"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "user_game_achievements",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("user_game_id", sa.String(), nullable=False),
        sa.Column("external_key", sa.String(length=128), nullable=True),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("icon_url", sa.String(length=500), nullable=True),
        sa.Column("is_unlocked", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("unlocked_at", sa.DateTime(), nullable=True),
        sa.Column("content_scope", sa.String(length=20), nullable=False, server_default="base"),
        sa.Column("dlc_name", sa.String(length=100), nullable=True),
        sa.Column(
            "play_mode", sa.String(length=20), nullable=False, server_default="singleplayer"
        ),
        sa.Column("source", sa.String(length=20), nullable=False, server_default="manual"),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(
            ["user_game_id"],
            ["user_games.id"],
            name=op.f("fk_user_game_achievements_user_game_id_user_games"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_user_game_achievements")),
    )
    op.create_index(
        op.f("ix_user_game_achievements_user_game_id"),
        "user_game_achievements",
        ["user_game_id"],
        unique=False,
    )
    op.create_index(
        "ix_user_game_achievements_user_game_unlocked",
        "user_game_achievements",
        ["user_game_id", "is_unlocked"],
        unique=False,
    )
    op.create_index(
        "ix_user_game_achievements_user_game_ext",
        "user_game_achievements",
        ["user_game_id", "external_key"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_user_game_achievements_user_game_ext", table_name="user_game_achievements")
    op.drop_index(
        "ix_user_game_achievements_user_game_unlocked", table_name="user_game_achievements"
    )
    op.drop_index(
        op.f("ix_user_game_achievements_user_game_id"), table_name="user_game_achievements"
    )
    op.drop_table("user_game_achievements")
