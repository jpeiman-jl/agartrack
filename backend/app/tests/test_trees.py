from types import SimpleNamespace
from uuid import UUID

import pytest
from fastapi import HTTPException

from app.api.v1 import trees
from app.core.security import AuthenticatedUser

TREE_ID = UUID("387ad404-3286-5764-a956-004f39593fe4")


class TreeQuery:
    def __init__(self, table: str, database: "TreeDatabase") -> None:
        self.table_name = table
        self.database = database
        self.filters: dict[str, str] = {}
        self.record_ids: list[str] = []
        self.selected_fields = ""
        self.single = False

    def select(self, fields: str) -> "TreeQuery":
        self.selected_fields = fields
        return self

    def eq(self, field: str, value: str) -> "TreeQuery":
        self.filters[field] = value
        return self

    def in_(self, field: str, values: list[str]) -> "TreeQuery":
        assert self.table_name == "growth_photos"
        assert field == "record_id"
        self.record_ids = values
        return self

    def maybe_single(self) -> "TreeQuery":
        self.single = True
        return self

    def order(self, field: str, desc: bool = False) -> "TreeQuery":
        assert field in {"measured_at", "taken_at"}
        if field == "measured_at":
            assert desc is True
        return self

    def execute(self) -> SimpleNamespace:
        self.database.queries.append(self.table_name)
        if self.table_name == "trees":
            tree = self.database.tree
            if self.filters.get("id") != tree["id"]:
                return SimpleNamespace(data=None)
            if (
                "investor:investors!inner(profile_id)" in self.selected_fields
                and self.filters.get("investor.profile_id") != "investor-profile"
            ):
                return SimpleNamespace(data=None)
            result = dict(tree)
            if "plot:plots(" in self.selected_fields:
                result["plot"] = self.database.plot
            if "investor:investors!inner(profile_id)" in self.selected_fields:
                result["investor"] = {"profile_id": "investor-profile"}
            return SimpleNamespace(data=result)
        if self.table_name == "plots":
            return SimpleNamespace(data=self.database.plot)
        if self.table_name == "investors":
            return SimpleNamespace(data={"id": self.database.tree["investor_id"]})
        if self.table_name == "growth_records":
            return SimpleNamespace(data=self.database.records)
        if self.table_name == "growth_photos":
            assert self.filters.get("tree_id") == str(TREE_ID)
            return SimpleNamespace(data=self.database.photos)
        raise AssertionError(f"Unexpected table: {self.table_name}")


class TreeDatabase:
    tree = {
        "id": str(TREE_ID),
        "code": "DEMO-001",
        "plot_id": "plot-id",
        "investor_id": "investor-row",
        "investor_profile_id": "investor-profile",
        "planting_date": "2022-01-01",
    }
    plot = {
        "id": "plot-id",
        "name": "Demo plot",
        "location_name": "Cebu",
        "area_sqm": 1000,
        "planting_date": "2022-01-01",
    }
    records = [
        {
            "id": "record-1",
            "tree_id": str(TREE_ID),
            "measured_at": "2025-01-01",
            "height_cm": 100,
            "diameter_cm": 3,
            "health_status": "good",
        }
    ]
    photos = [
        {
            "id": "photo-1",
            "record_id": "record-1",
            "storage_path": "trees/demo/photo",
            "caption": "Healthy canopy",
            "taken_at": "2025-01-01T10:00:00+00:00",
        }
    ]

    def __init__(self) -> None:
        self.queries: list[str] = []
        self.signed_paths: list[str] = []

    def table(self, name: str) -> TreeQuery:
        return TreeQuery(name, self)

    @property
    def storage(self) -> "TreeDatabase":
        return self

    def from_(self, bucket: str) -> "TreeDatabase":
        assert bucket == "growth-photos"
        return self

    def create_signed_urls(self, paths: list[str], expires_in: int) -> list[dict]:
        assert expires_in == 3600
        self.signed_paths = paths
        return [
            {
                "path": path,
                "signedURL": f"https://storage.example/{path}",
                "error": None,
            }
            for path in paths
        ]


def test_get_tree_can_return_summary_without_loading_growth_history(
    monkeypatch,
) -> None:
    database = TreeDatabase()
    monkeypatch.setattr(trees, "get_supabase", lambda: database)
    monkeypatch.setattr("app.services.data.get_supabase", lambda: database)

    result = trees.get_tree(
        TREE_ID,
        include_records=False,
        user=AuthenticatedUser(id="investor-profile", role="investor"),
    )

    assert result["code"] == "DEMO-001"
    assert result["plot"]["name"] == "Demo plot"
    assert "growth_records" not in result
    assert database.queries == ["trees"]


def test_investor_history_returns_measurements_without_waiting_for_photos(
    monkeypatch,
) -> None:
    database = TreeDatabase()
    monkeypatch.setattr(trees, "get_supabase", lambda: database)
    monkeypatch.setattr(trees, "investor_record_id", lambda _: "investor-row")

    records = trees.get_tree_history(
        TREE_ID,
        user=AuthenticatedUser(id="investor-profile", role="investor"),
    )

    assert records[0]["height_cm"] == 100
    assert "photos" not in records[0]
    assert database.signed_paths == []
    assert database.queries == ["trees", "growth_records"]


def test_investor_photos_are_signed_in_a_single_background_request(
    monkeypatch,
) -> None:
    database = TreeDatabase()
    monkeypatch.setattr(trees, "get_supabase", lambda: database)
    monkeypatch.setattr(trees, "investor_record_id", lambda _: "investor-row")

    photos = trees.get_tree_photos(
        TREE_ID,
        user=AuthenticatedUser(id="investor-profile", role="investor"),
    )

    assert photos[0]["record_id"] == "record-1"
    assert photos[0]["signed_url"] == (
        "https://storage.example/trees/demo/photo.thumb.webp"
    )
    assert database.signed_paths == ["trees/demo/photo.thumb.webp"]
    assert database.queries == ["trees", "growth_photos"]


def test_investor_cannot_load_history_for_another_investors_tree(monkeypatch) -> None:
    database = TreeDatabase()
    monkeypatch.setattr(trees, "get_supabase", lambda: database)

    with pytest.raises(HTTPException) as error:
        trees.get_tree_history(
            TREE_ID,
            user=AuthenticatedUser(id="different-profile", role="investor"),
        )

    assert error.value.status_code == 404
    assert database.queries == ["trees"]


def test_investor_cannot_load_photos_for_another_investors_tree(monkeypatch) -> None:
    database = TreeDatabase()
    monkeypatch.setattr(trees, "get_supabase", lambda: database)

    with pytest.raises(HTTPException) as error:
        trees.get_tree_photos(
            TREE_ID,
            user=AuthenticatedUser(id="different-profile", role="investor"),
        )

    assert error.value.status_code == 404
    assert database.queries == ["trees"]
