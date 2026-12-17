from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class Strict(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name_km: str
    name_en: str


class CategoryCount(CategoryOut):
    count: int


class DisputeNote(BaseModel):
    status: str  # open | upheld | dismissed
    note: str | None = None


class SearchResult(BaseModel):
    type: str
    normalized_value: str
    found: bool
    status: Literal["none", "reported", "verified", "disputed"]
    report_count: int
    categories: list[CategoryCount]
    first_reported_at: datetime | None = None
    last_reported_at: datetime | None = None
    dispute: DisputeNote | None = None


class SearchResponse(BaseModel):
    result: SearchResult


class ReportIn(Strict):
    q: str = Field(min_length=3, max_length=300)
    category_id: int
    description: str = Field(min_length=10, max_length=2000)
    amount_lost: Decimal | None = Field(default=None, ge=0, le=10_000_000)
    captcha_token: str | None = None


class ReportCreated(BaseModel):
    id: int
    upload_token: str


class DisputeIn(Strict):
    q: str = Field(min_length=3, max_length=300)
    message: str = Field(min_length=10, max_length=2000)
    contact: str = Field(min_length=3, max_length=200)
    captcha_token: str | None = None


# ---- admin ----
class LoginIn(Strict):
    email: EmailStr
    password: str = Field(min_length=1, max_length=200)


class ReportAction(Strict):
    action: Literal["approve", "reject"]
    confirm: bool = False
    reason: str | None = Field(default=None, max_length=500)


class DisputeAction(Strict):
    status: Literal["upheld", "dismissed"]
    resolution: str = Field(min_length=5, max_length=500)


class MergeIn(Strict):
    source_id: int
    target_id: int
