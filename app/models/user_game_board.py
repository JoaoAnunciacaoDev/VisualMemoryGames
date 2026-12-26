from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.user_game import UserGame


class UserGameBoard(Base):
    __tablename__ = "user_game_boards"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_game_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("user_games.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    scene_json: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    images_metadata: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    images_total_bytes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.now, onupdate=datetime.now, nullable=False
    )

    user_game: Mapped["UserGame"] = relationship("UserGame", back_populates="board")
