from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.user_game import UserGame


class UserGameAchievement(Base):
    __tablename__ = "user_game_achievements"
    __table_args__ = (
        Index("ix_user_game_achievements_user_game_unlocked", "user_game_id", "is_unlocked"),
        Index("ix_user_game_achievements_user_game_ext", "user_game_id", "external_key"),
    )

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_game_id: Mapped[str] = mapped_column(
        String, ForeignKey("user_games.id", ondelete="CASCADE"), nullable=False, index=True
    )
    external_key: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    icon_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    is_unlocked: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    unlocked_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    content_scope: Mapped[str] = mapped_column(String(20), default="base", nullable=False)
    dlc_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    play_mode: Mapped[str] = mapped_column(String(20), default="singleplayer", nullable=False)
    source: Mapped[str] = mapped_column(String(20), default="manual", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.now, onupdate=datetime.now, nullable=False
    )

    user_game: Mapped["UserGame"] = relationship("UserGame", back_populates="achievements")
