from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _clean_notes(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip()
    if len(cleaned) > 5000:
        raise ValueError("As anotações da sessão não podem exceder 5000 caracteres.")
    return cleaned or None


class UserGameSessionCreate(BaseModel):
    played_on: date
    duration_minutes: int = Field(..., ge=1, le=1440)
    notes: Optional[str] = None
    sync_to_total: bool = True

    @field_validator("notes")
    @classmethod
    def validate_notes(cls, value: Optional[str]) -> Optional[str]:
        return _clean_notes(value)


class UserGameSessionUpdate(BaseModel):
    played_on: Optional[date] = None
    duration_minutes: Optional[int] = Field(default=None, ge=1, le=1440)
    notes: Optional[str] = None

    @field_validator("notes")
    @classmethod
    def validate_notes(cls, value: Optional[str]) -> Optional[str]:
        return _clean_notes(value)


class UserGameSessionResponse(BaseModel):
    id: str
    user_game_id: str
    played_on: date
    duration_minutes: int
    notes: Optional[str] = None
    synced_to_total: bool
    created_at: datetime
    updated_at: datetime
    updated_hours_played: Optional[float] = None

    model_config = ConfigDict(from_attributes=True)
