"""Validation and recommendation coverage for generated AgarTrack demo rows."""

from datetime import date
from pathlib import Path
from random import Random
from uuid import UUID

import pytest
from PIL import Image

from app.schemas.models import GrowthCreate, PlotCreate, TreeCreate
from app.services.insights import build_suggestions, expected_growth_per_year
from scripts.seed import (
    SCENARIO_NAMES,
    SIZES,
    _build_photo_rows,
    _validate_dataset,
    build_dataset,
    default_settings,
    generate_placeholder_image,
    _save_thumbnail,
    main,
)

TODAY = date(2026, 11, 30)


@pytest.mark.parametrize(
    "size,expected", [("small", 20), ("medium", 120), ("large", 600)]
)
def test_size_counts_and_schema_validation(size: str, expected: int) -> None:
    dataset = build_dataset(size, seed=42, today=TODAY)
    assert len(dataset.trees) == expected
    assert len(dataset.plots) == SIZES[size][1]
    assert len(dataset.investors) == SIZES[size][0]
    assert sum(row["status"] == "dead" for row in dataset.trees) == max(
        3, round(expected * 0.03)
    )
    _validate_dataset(dataset)
    for row in dataset.plots:
        PlotCreate.model_validate(
            {
                key: value
                for key, value in row.items()
                if key not in {"id", "public_token"}
            }
        )
    for row in dataset.trees:
        TreeCreate.model_validate(
            {
                key: value
                for key, value in row.items()
                if key not in {"id", "public_token"}
            }
        )
    for row in dataset.growth_records:
        GrowthCreate.model_validate(
            {
                key: value
                for key, value in row.items()
                if key not in {"id", "created_by", "created_at", "updated_at"}
            }
        )
    for row in dataset.investors:
        assert 50_000 <= float(row["investment_amount"]) <= 5_000_000
        UUID(row["id"])
        UUID(row["profile_id"])


def test_same_seed_repeats_generated_measurements_and_natural_keys() -> None:
    first = build_dataset("small", seed=7, today=TODAY)
    second = build_dataset("small", seed=7, today=TODAY)
    assert [row["code"] for row in first.trees] == [row["code"] for row in second.trees]
    assert first.growth_records == second.growth_records
    assert first.qr_scans == second.qr_scans
    assert [row["public_token"] for row in first.trees] != [
        row["public_token"] for row in second.trees
    ]
    assert len({row["public_token"] for row in first.trees}) == len(first.trees)


def test_all_eight_scenario_groups_have_at_least_three_trees() -> None:
    dataset = build_dataset("small", seed=42, today=TODAY)
    assert set(dataset.scenarios) == set(SCENARIO_NAMES)
    assert all(len(codes) >= 3 for codes in dataset.scenarios.values())


def test_recommendation_scenarios_trigger_insight_rules() -> None:
    dataset = build_dataset("small", seed=42, today=TODAY)
    tree_by_code = {row["code"]: row for row in dataset.trees}
    records_by_tree: dict[str, list[dict]] = {}
    for row in dataset.growth_records:
        records_by_tree.setdefault(row["tree_id"], []).append(row)
    benchmarks = {
        **default_settings()[0]["value"],
        "harvest_minimum_diameter_cm": 20,
    }
    expected_codes = {
        "slow_growth": {"slow_growth"},
        "poor_health": {"poor_health"},
        "inoculation_candidate": {"inoculation_candidate"},
        "stale_update": {"stale_update"},
        "fast_projection": {"harvest_projection"},
        "brand_new": set(),
        "dead_tree": set(),
        "no_records": {"no_measurements"},
    }
    for scenario, codes in expected_codes.items():
        for tree_code in dataset.scenarios[scenario]:
            tree = tree_by_code[tree_code]
            records = sorted(
                records_by_tree.get(tree["id"], []),
                key=lambda row: row["measured_at"],
            )
            suggestions = build_suggestions(tree, records, benchmarks, today=TODAY)
            actual = {row["code"] for row in suggestions}
            assert codes <= actual, f"{tree_code} ({scenario}) only produced {actual}"
    for tree_code in dataset.scenarios["brand_new"]:
        tree = tree_by_code[tree_code]
        records = records_by_tree[tree["id"]]
        assert len(records) == 1
        assert build_suggestions(tree, records, benchmarks, today=TODAY) == []
    for tree_code in dataset.scenarios["dead_tree"]:
        tree = tree_by_code[tree_code]
        records = records_by_tree[tree["id"]]
        assert tree["status"] == "dead"
        assert "confirmed dead" in records[-1]["notes"]
    for tree_code in dataset.scenarios["no_records"]:
        tree = tree_by_code[tree_code]
        assert records_by_tree.get(tree["id"], []) == []


def test_insight_engine_respects_configured_poor_health_streak() -> None:
    tree = {"planting_date": "2020-01-01"}
    records = [
        {
            "measured_at": f"2025-0{month}-01",
            "height_cm": 200 + month,
            "diameter_cm": 10,
            "health_status": "poor",
            "inoculation_status": "not_inoculated",
        }
        for month in range(1, 4)
    ]
    suggestions = build_suggestions(
        tree, records, {"poor_health_streak": 3}, today=date(2025, 4, 1)
    )
    assert "poor_health" in {row["code"] for row in suggestions}


def test_insight_engine_reads_species_growth_schedule() -> None:
    tree = {
        "planting_date": "2024-01-01",
        "species": "Aquilaria malaccensis",
    }
    records = [
        {"measured_at": "2024-01-01", "height_cm": 40, "diameter_cm": 0.5},
        {"measured_at": "2025-01-01", "height_cm": 145, "diameter_cm": 1.4},
    ]
    benchmarks = default_settings()[0]["value"]
    assert 95 < expected_growth_per_year(tree, records, benchmarks, "height") < 115
    assert 0.7 < expected_growth_per_year(tree, records, benchmarks, "diameter") < 1.1


def test_generated_measurements_obey_database_positive_and_monotonic_rules() -> None:
    dataset = build_dataset("medium", seed=99, today=TODAY)
    prior: dict[str, tuple[float, float]] = {}
    for row in dataset.growth_records:
        GrowthCreate.model_validate(
            {
                key: value
                for key, value in row.items()
                if key not in {"id", "created_by", "created_at", "updated_at"}
            }
        )
        height, diameter = float(row["height_cm"]), float(row["diameter_cm"])
        old_height, old_diameter = prior.get(row["tree_id"], (0.0, 0.0))
        assert height > 0 and diameter > 0
        assert height >= old_height and diameter >= old_diameter
        prior[row["tree_id"]] = (height, diameter)


def test_public_token_and_scan_constraints_match_schema() -> None:
    dataset = build_dataset("small", seed=2, today=TODAY)
    tokens = [UUID(row["public_token"]) for row in dataset.trees + dataset.plots]
    assert len(tokens) == len(set(tokens))
    assert all(token.version == 4 for token in tokens)
    assert all(
        (row["tree_id"] is None) != (row["plot_id"] is None) for row in dataset.qr_scans
    )


def test_generated_placeholder_photo_is_valid_and_small(tmp_path) -> None:
    output = tmp_path / "demo-tree.webp"
    generate_placeholder_image(
        "DEMO-CEBU-A-0001", "2026-11-30", 420.5, 9.2, "full tree", output
    )
    assert output.stat().st_size < 150_000
    with Image.open(output) as image:
        assert image.format == "WEBP"
        assert image.size == (640, 480)


def test_photo_selection_obeys_cap_and_backend_thumbnail_path(
    monkeypatch, tmp_path
) -> None:
    import scripts.seed as seed_module

    monkeypatch.setattr(seed_module, "SAMPLE_IMAGES", tmp_path)
    dataset = build_dataset("small", seed=4, today=TODAY)
    photos = _build_photo_rows(dataset, Random(5), photo_cap=10, dry_run=False)
    assert 0 < len(photos) <= 10
    for photo in photos:
        image_path = tmp_path / Path(photo["local_path"]).name
        assert image_path.is_file()
        assert image_path.stat().st_size < 150_000
        thumbnail_path = tmp_path / f"{image_path.stem}.thumb.webp"
        _save_thumbnail(image_path, thumbnail_path)
        assert thumbnail_path.is_file()
        assert photo["storage_path"].startswith(
            f'{photo["tree_id"]}/{photo["record_id"]}/'
        )
        assert photo["storage_path"].endswith(".webp")
        assert f'{photo["storage_path"]}.thumb.webp'.endswith(".thumb.webp")


def test_seed_refuses_production_without_force(monkeypatch) -> None:
    monkeypatch.setenv("SUPABASE_URL", "https://safe-demo.supabase.co")
    monkeypatch.setenv("SUPABASE_ANON_KEY", "anon-test")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "service-test")
    monkeypatch.setenv("SEED_DEFAULT_PASSWORD", "long-demo-password")
    monkeypatch.setenv("APP_ENV", "production")
    assert main(["--size", "small"]) == 2


def test_settings_include_engine_keys_and_species_age_benchmarks() -> None:
    settings = {row["key"]: row["value"] for row in default_settings()}
    growth = settings["growth_benchmarks"]
    assert {
        "expected_height_cm_per_year",
        "expected_diameter_cm_per_year",
        "minimum_diameter_cm",
        "minimum_inoculation_age_years",
        "stale_update_days",
        "poor_health_streak",
    } <= growth.keys()
    assert growth["poor_health_streak"] == 2
    assert set(growth["species_expected_growth"]) == {
        "Aquilaria crassna",
        "Aquilaria malaccensis",
        "Aquilaria subintegra",
    }
