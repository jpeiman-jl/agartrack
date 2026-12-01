from datetime import date

import pytest
from pydantic import ValidationError

from app.schemas.models import GrowthCreate
from app.services.insights import (
    build_suggestions,
    growth_rate_per_month,
    projected_harvest_date,
)


def test_growth_rate_uses_elapsed_calendar_months() -> None:
    records = [
        {"measured_at": "2025-01-01", "height_cm": 100},
        {"measured_at": "2025-03-02", "height_cm": 160},
    ]
    rate = growth_rate_per_month(records, "height_cm")
    assert rate is not None
    assert 29 < rate < 31


def test_growth_rate_requires_two_distinct_measurement_dates() -> None:
    assert (
        growth_rate_per_month(
            [{"measured_at": "2025-01-01", "height_cm": 100}], "height_cm"
        )
        is None
    )
    assert (
        growth_rate_per_month(
            [
                {"measured_at": "2025-01-01", "height_cm": 100},
                {"measured_at": "2025-01-01", "height_cm": 120},
            ],
            "height_cm",
        )
        is None
    )


def test_poor_health_and_stale_updates_create_suggestions() -> None:
    tree = {"planting_date": "2018-01-01"}
    records = [
        {
            "measured_at": "2025-01-01",
            "height_cm": 500,
            "diameter_cm": 12,
            "health_status": "poor",
            "inoculation_status": "not_inoculated",
        },
        {
            "measured_at": "2025-02-01",
            "height_cm": 505,
            "diameter_cm": 12.1,
            "health_status": "poor",
            "inoculation_status": "not_inoculated",
        },
    ]
    suggestions = build_suggestions(
        tree,
        records,
        {"stale_update_days": 60, "expected_height_cm_per_year": 80},
        today=date(2025, 6, 1),
    )
    codes = {suggestion["code"] for suggestion in suggestions}
    assert {"stale_update", "poor_health", "slow_growth"} <= codes


def test_poor_health_suggestion_requires_a_consecutive_streak() -> None:
    tree = {"planting_date": "2020-01-01"}
    records = [
        {
            "measured_at": f"2025-0{month}-01",
            "height_cm": 400 + month,
            "diameter_cm": 10,
            "health_status": health,
            "inoculation_status": "inoculated",
        }
        for month, health in [(1, "poor"), (2, "good"), (3, "poor")]
    ]
    suggestions = build_suggestions(tree, records, {}, today=date(2025, 3, 5))
    assert "poor_health" not in {suggestion["code"] for suggestion in suggestions}


def test_missing_first_update_becomes_stale_after_configured_interval() -> None:
    suggestions = build_suggestions(
        {"planting_date": "2025-01-01"},
        [],
        {"stale_update_days": 60},
        today=date(2025, 4, 1),
    )
    assert {"no_measurements", "stale_update"} <= {
        suggestion["code"] for suggestion in suggestions
    }


def test_projection_returns_none_without_positive_trend() -> None:
    records = [
        {"measured_at": "2020-01-01", "diameter_cm": 5},
        {"measured_at": "2021-01-01", "diameter_cm": 4},
    ]
    assert projected_harvest_date(records, 20, date(2020, 1, 1)) is None


def test_growth_schema_rejects_non_positive_measurements() -> None:
    with pytest.raises(ValidationError):
        GrowthCreate(
            tree_id="b1000000-0000-4000-8000-000000000001",
            measured_at="2025-01-01",
            height_cm=0,
            diameter_cm=1,
            health_status="good",
        )
