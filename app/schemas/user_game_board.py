from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field


class BoardImageMetadata(BaseModel):
    url: str
    size_bytes: int
    mime_type: str


class BoardUpdateRequest(BaseModel):
    scene_json: dict[str, Any] = Field(default_factory=dict)
    expected_version: Optional[int] = None


class BoardResponse(BaseModel):
    user_game_id: str
    game_title: str
    scene_json: dict[str, Any]
    images_metadata: dict[str, BoardImageMetadata]
    images_total_bytes: int
    images_quota_bytes: int
    version: int
    updated_at: Optional[datetime] = None
    read_only: bool = False


class BoardImageUploadResponse(BaseModel):
    file_id: str
    url: str
    mime_type: str
    size_bytes: int
    images_total_bytes: int
    images_quota_bytes: int
