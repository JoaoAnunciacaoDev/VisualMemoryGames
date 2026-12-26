from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

ContentScope = Literal["base", "dlc"]
PlayMode = Literal["singleplayer", "coop", "multiplayer"]
AchievementSource = Literal["steam", "manual"]


def _clean_text(value: Optional[str], max_len: int) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip()
    if len(cleaned) > max_len:
        raise ValueError(f"O texto não pode exceder {max_len} caracteres.")
    return cleaned or None


class UserGameAchievementCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    is_unlocked: bool = False
    content_scope: ContentScope = "base"
    dlc_name: Optional[str] = None
    play_mode: PlayMode = "singleplayer"

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("O nome da conquista não pode estar vazio.")
        return cleaned

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: Optional[str]) -> Optional[str]:
        return _clean_text(value, 2000)

    @field_validator("dlc_name")
    @classmethod
    def validate_dlc_name(cls, value: Optional[str]) -> Optional[str]:
        return _clean_text(value, 100)


class UserGameAchievementBulkCreate(BaseModel):
    items: list[UserGameAchievementCreate] = Field(..., min_length=1, max_length=100)


class UserGameAchievementUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=200)
    description: Optional[str] = None
    is_unlocked: Optional[bool] = None
    content_scope: Optional[ContentScope] = None
    dlc_name: Optional[str] = None
    play_mode: Optional[PlayMode] = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("O nome da conquista não pode estar vazio.")
        return cleaned

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: Optional[str]) -> Optional[str]:
        return _clean_text(value, 2000)

    @field_validator("dlc_name")
    @classmethod
    def validate_dlc_name(cls, value: Optional[str]) -> Optional[str]:
        return _clean_text(value, 100)


class UserGameAchievementResponse(BaseModel):
    id: str
    user_game_id: str
    external_key: Optional[str] = None
    name: str
    description: Optional[str] = None
    icon_url: Optional[str] = None
    is_unlocked: bool
    unlocked_at: Optional[datetime] = None
    content_scope: ContentScope
    dlc_name: Optional[str] = None
    play_mode: PlayMode
    source: AchievementSource
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AchievementSummaryResponse(BaseModel):
    total: int
    unlocked: int
    base_total: int
    base_unlocked: int
    dlc_total: int
    dlc_unlocked: int


class AchievementListResponse(BaseModel):
    items: list[UserGameAchievementResponse]
    summary: AchievementSummaryResponse
    steam_appid: Optional[int] = None


class SteamAchievementSyncRequest(BaseModel):
    steam_appid: Optional[int] = Field(default=None, ge=1)
    language: Literal["brazilian", "english"] = "brazilian"


class SteamAchievementSyncResponse(BaseModel):
    steam_appid: int
    added_count: int
    updated_count: int
    synced_player_progress: bool
    summary: AchievementSummaryResponse
