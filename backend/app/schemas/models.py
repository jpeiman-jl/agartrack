from datetime import date, datetime
from decimal import Decimal
import re
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ContactCreate(StrictModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=254)
    message: str = Field(min_length=1, max_length=5000)
    website: str = Field(default="", max_length=200)

    @field_validator("name", "email", "message", "website", mode="before")
    @classmethod
    def trim_contact_fields(cls, value: Any) -> Any:
        return value.strip() if isinstance(value, str) else value

    @field_validator("email")
    @classmethod
    def validate_contact_email(cls, value: str) -> str:
        if re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value) is None:
            raise ValueError("Provide a valid email address")
        return value


class BlogPostCreate(StrictModel):
    slug: str = Field(
        min_length=1, max_length=180, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
    )
    title: str = Field(min_length=1, max_length=240)
    excerpt: str = Field(min_length=1, max_length=500)
    content_md: str = Field(min_length=1, max_length=100000)
    cover_image_path: str | None = Field(default=None, max_length=500)
    tags: list[str] = Field(default_factory=list, max_length=12)
    author_name: str = Field(min_length=1, max_length=120)
    status: Literal["draft", "published"] = "draft"
    published_at: datetime | None = None
    reading_time_minutes: int = Field(default=1, ge=1, le=240)
    seo_title: str | None = Field(default=None, max_length=240)
    seo_description: str | None = Field(default=None, max_length=320)

    @field_validator(
        "slug", "title", "excerpt", "content_md", "author_name", mode="before"
    )
    @classmethod
    def trim_blog_fields(cls, value: Any) -> Any:
        return value.strip() if isinstance(value, str) else value

    @field_validator("tags")
    @classmethod
    def validate_blog_tags(cls, values: list[str]) -> list[str]:
        normalized = [value.strip() for value in values]
        if any(not value or len(value) > 40 for value in normalized):
            raise ValueError("Tags must contain 1 to 40 characters")
        if len({value.casefold() for value in normalized}) != len(normalized):
            raise ValueError("Tags must be unique")
        return normalized


class BlogPostUpdate(StrictModel):
    slug: str | None = Field(
        default=None,
        min_length=1,
        max_length=180,
        pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$",
    )
    title: str | None = Field(default=None, min_length=1, max_length=240)
    excerpt: str | None = Field(default=None, min_length=1, max_length=500)
    content_md: str | None = Field(default=None, min_length=1, max_length=100000)
    cover_image_path: str | None = Field(default=None, max_length=500)
    tags: list[str] | None = Field(default=None, max_length=12)
    author_name: str | None = Field(default=None, min_length=1, max_length=120)
    status: Literal["draft", "published"] | None = None
    published_at: datetime | None = None
    reading_time_minutes: int | None = Field(default=None, ge=1, le=240)
    seo_title: str | None = Field(default=None, max_length=240)
    seo_description: str | None = Field(default=None, max_length=320)

    @field_validator(
        "slug", "title", "excerpt", "content_md", "author_name", mode="before"
    )
    @classmethod
    def trim_blog_update_fields(cls, value: Any) -> Any:
        return value.strip() if isinstance(value, str) else value

    @field_validator("tags")
    @classmethod
    def validate_updated_blog_tags(cls, values: list[str] | None) -> list[str] | None:
        if values is None:
            return None
        normalized = [value.strip() for value in values]
        if any(not value or len(value) > 40 for value in normalized):
            raise ValueError("Tags must contain 1 to 40 characters")
        if len({value.casefold() for value in normalized}) != len(normalized):
            raise ValueError("Tags must be unique")
        return normalized

    @model_validator(mode="after")
    def reject_null_required_fields(self) -> "BlogPostUpdate":
        required_fields = {
            "slug",
            "title",
            "excerpt",
            "content_md",
            "tags",
            "author_name",
            "status",
            "reading_time_minutes",
        }
        for field in self.model_fields_set & required_fields:
            if getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")
        return self


class Page(BaseModel):
    items: list[Any]
    total: int
    page: int
    page_size: int


class InvestorCreate(StrictModel):
    email: str
    password: str = Field(min_length=12)
    full_name: str = Field(min_length=1, max_length=200)
    phone: str | None = None
    investment_amount: Decimal = Field(ge=0)
    investment_date: date
    notes: str | None = None


class InvestorUpdate(StrictModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=200)
    phone: str | None = None
    investment_amount: Decimal | None = Field(default=None, ge=0)
    investment_date: date | None = None
    notes: str | None = None


class PlotCreate(StrictModel):
    name: str = Field(min_length=1, max_length=120)
    location_name: str = Field(min_length=1, max_length=200)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    area_sqm: Decimal = Field(gt=0)
    planting_date: date
    notes: str | None = None


class PlotUpdate(StrictModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    location_name: str | None = None
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    area_sqm: Decimal | None = Field(default=None, gt=0)
    planting_date: date | None = None
    notes: str | None = None


class TreeCreate(StrictModel):
    code: str = Field(min_length=1, max_length=80)
    plot_id: UUID
    investor_id: UUID | None = None
    species: str = Field(default="Aquilaria", min_length=1, max_length=120)
    planting_date: date
    status: Literal[
        "seedling", "growing", "inoculated", "harvest-ready", "harvested", "dead"
    ] = "seedling"


class TreeUpdate(StrictModel):
    code: str | None = Field(default=None, min_length=1, max_length=80)
    plot_id: UUID | None = None
    investor_id: UUID | None = None
    species: str | None = Field(default=None, min_length=1, max_length=120)
    planting_date: date | None = None
    status: (
        Literal[
            "seedling", "growing", "inoculated", "harvest-ready", "harvested", "dead"
        ]
        | None
    ) = None


class GrowthCreate(StrictModel):
    tree_id: UUID
    measured_at: date
    height_cm: Decimal = Field(gt=0, le=100000)
    diameter_cm: Decimal = Field(gt=0, le=10000)
    health_status: Literal["excellent", "good", "fair", "poor"]
    inoculation_status: Literal["not_inoculated", "inoculated"] = "not_inoculated"
    inoculation_date: date | None = None
    inoculation_method: str | None = Field(default=None, max_length=200)
    notes: str | None = Field(default=None, max_length=5000)

    @model_validator(mode="after")
    def validate_inoculation(self) -> "GrowthCreate":
        if self.inoculation_status == "inoculated" and not self.inoculation_date:
            raise ValueError("inoculation_date is required when the tree is inoculated")
        if self.inoculation_status == "not_inoculated" and self.inoculation_date:
            raise ValueError("inoculation_date must be empty when not inoculated")
        return self


class GrowthUpdate(StrictModel):
    measured_at: date | None = None
    height_cm: Decimal | None = Field(default=None, gt=0, le=100000)
    diameter_cm: Decimal | None = Field(default=None, gt=0, le=10000)
    health_status: Literal["excellent", "good", "fair", "poor"] | None = None
    inoculation_status: Literal["not_inoculated", "inoculated"] | None = None
    inoculation_date: date | None = None
    inoculation_method: str | None = Field(default=None, max_length=200)
    notes: str | None = Field(default=None, max_length=5000)


class BulkGrowthCreate(StrictModel):
    plot_id: UUID
    tree_ids: list[UUID] = Field(min_length=1, max_length=500)
    measured_at: date
    height_cm: Decimal = Field(gt=0, le=100000)
    diameter_cm: Decimal = Field(gt=0, le=10000)
    health_status: Literal["excellent", "good", "fair", "poor"]
    inoculation_status: Literal["not_inoculated", "inoculated"] = "not_inoculated"
    inoculation_date: date | None = None
    inoculation_method: str | None = None
    notes: str | None = None

    @model_validator(mode="after")
    def validate_inoculation(self) -> "BulkGrowthCreate":
        if self.inoculation_status == "inoculated" and not self.inoculation_date:
            raise ValueError("inoculation_date is required when the tree is inoculated")
        if self.inoculation_status == "not_inoculated" and self.inoculation_date:
            raise ValueError("inoculation_date must be empty when not inoculated")
        return self


class PhotoMetadata(StrictModel):
    record_id: UUID
    caption: str | None = Field(default=None, max_length=500)
    taken_at: datetime | None = None


class PhotoUpdate(StrictModel):
    caption: str | None = Field(default=None, max_length=500)
    taken_at: datetime | None = None


class SettingUpdate(StrictModel):
    value: dict[str, Any]


class HealthResponse(BaseModel):
    status: Literal["ok"]
