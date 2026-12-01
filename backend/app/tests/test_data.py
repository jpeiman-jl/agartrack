from datetime import date
from types import SimpleNamespace

from app.services import data


class PlotQuery:
    def __init__(self, table: str) -> None:
        self.table_name = table
        self.plot_ids: list[str] = []
        self.tree_ids: list[str] = []
        self.start = 0

    def select(self, fields: str) -> "PlotQuery":
        assert fields
        return self

    def in_(self, field: str, values: list[str]) -> "PlotQuery":
        if self.table_name == "plots":
            assert field == "id"
            self.plot_ids = values
        else:
            assert field == "tree_id"
            self.tree_ids = values
        return self

    def order(self, field: str, desc: bool) -> "PlotQuery":
        assert self.table_name == "growth_records"
        assert field == "measured_at"
        assert desc is True
        return self

    def range(self, start: int, end: int) -> "PlotQuery":
        self.start = start
        assert end == start + 499
        return self

    def eq(self, field: str, value: str) -> "PlotQuery":
        assert self.table_name == "settings"
        assert (field, value) == ("key", "growth_benchmarks")
        return self

    def maybe_single(self) -> "PlotQuery":
        assert self.table_name == "settings"
        return self

    def execute(self) -> SimpleNamespace:
        if self.table_name == "growth_records":
            records = [
                {
                    "id": "record-1",
                    "tree_id": "tree-1",
                    "measured_at": date.today().isoformat(),
                    "height_cm": 100,
                    "diameter_cm": 2,
                    "health_status": "good",
                }
            ]
            return SimpleNamespace(data=records[self.start : self.start + 500])
        if self.table_name == "settings":
            return SimpleNamespace(data=None)
        return SimpleNamespace(
            data=[
                {
                    "id": "plot-id",
                    "name": "Demo plot",
                    "location_name": "Cebu",
                    "area_sqm": 1000,
                    "planting_date": "2023-01-01",
                }
            ]
        )


class SupabaseStub:
    def __init__(self) -> None:
        self.queries: dict[str, PlotQuery] = {}

    def table(self, name: str) -> PlotQuery:
        self.queries.setdefault(name, PlotQuery(name))
        return self.queries[name]


def test_trees_with_list_details_fetches_plots_in_one_batch(monkeypatch) -> None:
    supabase = SupabaseStub()
    monkeypatch.setattr(data, "get_supabase", lambda: supabase)
    trees = [
        {
            "id": "tree-1",
            "plot_id": "plot-id",
            "planting_date": date.today().isoformat(),
        },
        {
            "id": "tree-2",
            "plot_id": "plot-id",
            "planting_date": date.today().isoformat(),
        },
    ]

    result = data.trees_with_list_details(trees)

    assert supabase.queries["plots"].plot_ids == ["plot-id"]
    assert supabase.queries["growth_records"].tree_ids == ["tree-1", "tree-2"]
    assert len(result) == 2
    assert all(tree["plot"]["name"] == "Demo plot" for tree in result)
    assert all(tree["age_years"] == 0 for tree in result)
    assert result[0]["latest_record"]["id"] == "record-1"
    assert result[0]["growth_records"][0]["id"] == "record-1"
    assert result[0]["suggestions"] == []


def test_trees_with_list_details_skips_plot_query_for_empty_page(monkeypatch) -> None:
    monkeypatch.setattr(
        data,
        "get_supabase",
        lambda: (_ for _ in ()).throw(AssertionError("unexpected Supabase query")),
    )

    assert data.trees_with_list_details([]) == []
