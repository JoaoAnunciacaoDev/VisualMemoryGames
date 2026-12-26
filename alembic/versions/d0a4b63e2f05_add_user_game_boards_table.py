"""add user_game_boards table

Revision ID: d0a4b63e2f05
Revises: c9f3a52d1e04
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "d0a4b63e2f05"
down_revision: str | None = "c9f3a52d1e04"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "user_game_boards",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("user_game_id", sa.String(), nullable=False),
        sa.Column("scene_json", sa.JSON(), nullable=False),
        sa.Column("images_metadata", sa.JSON(), nullable=False),
        sa.Column("images_total_bytes", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(
            ["user_game_id"],
            ["user_games.id"],
            name=op.f("fk_user_game_boards_user_game_id_user_games"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_user_game_boards")),
    )
    op.create_index(
        op.f("ix_user_game_boards_user_game_id"),
        "user_game_boards",
        ["user_game_id"],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_user_game_boards_user_game_id"), table_name="user_game_boards")
    op.drop_table("user_game_boards")
