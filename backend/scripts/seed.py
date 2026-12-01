"""Generate reproducible AgarTrack demo data and optionally load it into Supabase."""

from __future__ import annotations

import argparse
import json
import logging
import math
import os
import re
import sys
from calendar import monthrange
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from random import Random
from typing import Any, Iterable, TypeVar
from uuid import NAMESPACE_URL, UUID, uuid4, uuid5

from faker import Faker
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from supabase import Client, create_client
from tqdm import tqdm

from app.schemas.models import GrowthCreate, InvestorCreate, PlotCreate, TreeCreate

LOGGER = logging.getLogger("agartrack.seed")
T = TypeVar("T")
SAMPLE_IMAGES = Path(__file__).resolve().parent / "sample_images"
BATCH_SIZE = 500
SIZES = {"small": (3, 2, 20), "medium": (8, 4, 120), "large": (25, 8, 600)}
SPECIES = (
    "Aquilaria crassna",
    "Aquilaria malaccensis",
    "Aquilaria subintegra",
)
TREE_STATUSES = {
    "seedling",
    "growing",
    "inoculated",
    "harvest-ready",
    "harvested",
    "dead",
}
HEALTH_STATUSES = ("excellent", "good", "fair", "poor")
INOCULATION_METHODS = ("drill-and-inject", "bio-inoculant", "fungal-culture")
NOTES = (
    "Applied organic fertilizer",
    "Leaf yellowing observed on lower branches",
    "Pruned lower branches",
    "Irrigation checked",
    "Pest inspection clear",
    "Heavy rain, no damage",
    "Mulch refreshed",
    "New leaf flush observed",
    "Soil moisture and drainage checked",
    "No visible pest activity",
)
USER_AGENTS = (
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile Safari/604.1",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36",
)
PLOT_CATALOG = (
    (
        "CEBU-A",
        "Cebu Highlands Plot A",
        "Balamban, Cebu",
        10.5057,
        123.7154,
        12500,
        "Volcanic loam; 430 m elevation.",
    ),
    (
        "BOHOL-B",
        "Bohol Hillside Plot B",
        "Batuan, Bohol",
        9.7652,
        124.1358,
        9800,
        "Clay-loam hillside; 260 m elevation.",
    ),
    (
        "DAVAO-C",
        "Davao Agarwood Farm C",
        "Calinan, Davao City",
        7.1907,
        125.4553,
        18300,
        "Well-drained loam; 180 m elevation.",
    ),
    (
        "PALAWAN-D",
        "Palawan Coastal Plot D",
        "Puerto Princesa, Palawan",
        9.7392,
        118.7353,
        15400,
        "Sandy loam with inland drainage; 35 m elevation.",
    ),
    (
        "ILOILO-E",
        "Iloilo Upland Plot E",
        "Leon, Iloilo",
        10.7808,
        122.3890,
        11200,
        "Red clay loam; 310 m elevation.",
    ),
    (
        "LEYTE-F",
        "Leyte Forest Plot F",
        "Baybay, Leyte",
        10.6785,
        124.8007,
        16700,
        "Humus-rich forest loam; 220 m elevation.",
    ),
    (
        "MINDANAO-G",
        "Mindanao Valley Plot G",
        "Malaybalay, Bukidnon",
        8.1575,
        125.1278,
        20100,
        "Deep volcanic loam; 620 m elevation.",
    ),
    (
        "NEGROS-H",
        "Negros Foothill Plot H",
        "La Carlota, Negros Occidental",
        10.4248,
        122.9207,
        14300,
        "Well-drained foothill loam; 390 m elevation.",
    ),
)
SCENARIO_NAMES = {
    "slow_growth": "slow growth versus benchmark",
    "poor_health": "two consecutive poor-health records",
    "inoculation_candidate": "ready for inoculation",
    "stale_update": "no update for more than 60 days",
    "fast_projection": "fast, healthy growth projection",
    "brand_new": "brand-new tree with one record",
    "dead_tree": "dead tree with a final record",
    "no_records": "tree with zero growth records",
}


class SeedSettings(BaseSettings):
    """Environment configuration for connecting to the target Supabase project."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    supabase_url: str = Field(validation_alias="SUPABASE_URL")
    supabase_anon_key: str = Field(validation_alias="SUPABASE_ANON_KEY")
    supabase_service_role_key: str = Field(validation_alias="SUPABASE_SERVICE_ROLE_KEY")
    frontend_url: str = Field(
        default="http://localhost:3000", validation_alias="FRONTEND_URL"
    )
    seed_default_password: str | None = Field(
        default=None, validation_alias="SEED_DEFAULT_PASSWORD"
    )
    app_env: str = Field(default="", validation_alias="APP_ENV")
    environment: str = Field(default="", validation_alias="ENVIRONMENT")


class PhotoSeed(BaseModel):
    """Validated row metadata for a generated image and its storage object."""

    model_config = ConfigDict(extra="forbid")

    id: UUID
    record_id: UUID
    tree_id: UUID
    storage_path: str = Field(min_length=1, max_length=1024)
    caption: str = Field(max_length=500)
    taken_at: datetime


class ProfileSeed(BaseModel):
    """Validate the concrete public.profiles insert shape."""

    model_config = ConfigDict(extra="forbid")

    id: UUID
    full_name: str = Field(min_length=1, max_length=200)
    role: str = Field(pattern=r"^(admin|investor)$")
    phone: str | None = None


class InvestorRowSeed(BaseModel):
    """Validate the public.investors row and its database status constraint."""

    model_config = ConfigDict(extra="forbid")

    id: UUID
    profile_id: UUID
    investment_amount: Decimal = Field(ge=0, le=Decimal("999999999999.99"))
    investment_date: date
    status: str = Field(pattern=r"^(pending|active|inactive)$")
    notes: str | None = None


class QRScanSeed(BaseModel):
    """Validate the exactly-one-target constraint for public.qr_scans."""

    model_config = ConfigDict(extra="forbid")

    id: UUID
    tree_id: UUID | None
    plot_id: UUID | None
    scanned_at: datetime
    user_agent: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def validate_target(self) -> QRScanSeed:
        if (self.tree_id is None) == (self.plot_id is None):
            raise ValueError("A QR scan must reference exactly one tree or plot.")
        return self


@dataclass
class SeedDataset:
    """In-memory generated rows, before any Supabase writes."""

    profiles: list[dict[str, Any]] = field(default_factory=list)
    investors: list[dict[str, Any]] = field(default_factory=list)
    plots: list[dict[str, Any]] = field(default_factory=list)
    trees: list[dict[str, Any]] = field(default_factory=list)
    growth_records: list[dict[str, Any]] = field(default_factory=list)
    qr_scans: list[dict[str, Any]] = field(default_factory=list)
    scenarios: dict[str, list[str]] = field(default_factory=dict)
    photos: list[dict[str, Any]] = field(default_factory=list)

    def counts(self) -> dict[str, int]:
        """Return row counts for the tables this generator populates."""
        return {
            "profiles": len(self.profiles),
            "investors": len(self.investors),
            "plots": len(self.plots),
            "trees": len(self.trees),
            "growth_records": len(self.growth_records),
            "growth_photos": len(self.photos),
            "qr_scans": len(self.qr_scans),
            "settings": 2,
        }

    def as_json(self) -> dict[str, Any]:
        """Convert generated table rows to JSON-compatible values."""
        return {
            "profiles": self.profiles,
            "investors": self.investors,
            "plots": self.plots,
            "trees": self.trees,
            "growth_records": self.growth_records,
            "growth_photos": self.photos,
            "qr_scans": self.qr_scans,
            "scenarios": self.scenarios,
        }


def _stable_uuid(value: str) -> str:
    """Make deterministic row IDs from natural keys."""
    return str(uuid5(NAMESPACE_URL, f"agartrack:{value}"))


def _add_months(value: date, months: int) -> date:
    """Add calendar months while clamping the day to the destination month."""
    month_index = value.month - 1 + months
    year = value.year + month_index // 12
    month = month_index % 12 + 1
    return date(year, month, min(value.day, monthrange(year, month)[1]))


def _years_ago(today: date, years: float) -> date:
    """Return a date a fractional number of years before ``today``."""
    return today - timedelta(days=round(years * 365.25))


def _logistic(age_years: float, initial: float, maximum: float, rate: float) -> float:
    """Evaluate a logistic growth curve with an explicit planting-size baseline."""
    age = max(age_years, 0)
    ratio = maximum / initial - 1
    return maximum / (1 + ratio * math.exp(-rate * age))


def _profile_names(count: int, faker: Faker) -> list[str]:
    """Create a culturally varied list of Filipino and international names."""
    filipino_names = (
        "Maria Santos",
        "Jose Reyes",
        "Angelica Cruz",
        "Ramon Dela Cruz",
        "Liza Mendoza",
        "Miguel Garcia",
        "Ana Villanueva",
        "Carlo Bautista",
        "Isabel Flores",
        "Noah Williams",
        "Amara Okafor",
        "Sofia Martin",
        "Daniel Chen",
        "Elena Rossi",
        "Mateo Silva",
        "Aisha Rahman",
    )
    names = list(filipino_names)
    while len(names) < count:
        names.append(faker.name())
    return names[:count]


def _periods(
    planting_date: date,
    last_date: date,
    cadence: str,
    rng: Random,
    *,
    stale: bool = False,
) -> list[date]:
    """Build monthly, quarterly, yearly, or gapped measurement dates."""
    end_date = last_date - timedelta(days=75) if stale else last_date
    if end_date <= planting_date:
        return []
    if cadence == "single":
        return [min(planting_date + timedelta(days=10), end_date)]
    if cadence == "irregular":
        months = 0
        values = []
        while True:
            months += rng.randint(1, 8)
            measured = _add_months(planting_date, months)
            if measured > end_date:
                break
            if rng.random() > 0.18:
                values.append(measured)
        return values
    interval = {"monthly": 1, "quarterly": 3, "yearly": 12}[cadence]
    values = []
    month = interval
    while True:
        measured = _add_months(planting_date, month)
        if measured > end_date:
            break
        values.append(measured)
        month += interval
    if not values:
        values.append(min(planting_date + timedelta(days=10), end_date))
    return values


def _species_schedule(species: str) -> dict[str, list[list[float]]]:
    """Return species-specific height and diameter reference points by age."""
    schedules = {
        "Aquilaria crassna": ([40, 150, 560], [0.5, 1.5, 12]),
        "Aquilaria malaccensis": ([40, 145, 540], [0.5, 1.4, 11]),
        "Aquilaria subintegra": ([40, 155, 580], [0.5, 1.6, 13]),
    }
    heights, diameters = schedules[species]
    months = [0, 12, 60]
    return {
        "height_cm_by_age_months": [
            [month, value] for month, value in zip(months, heights)
        ],
        "diameter_cm_by_age_months": [
            [month, value] for month, value in zip(months, diameters)
        ],
    }


def default_settings() -> list[dict[str, Any]]:
    """Build benchmark settings using the keys consumed by the insight engine."""
    return [
        {
            "key": "growth_benchmarks",
            "value": {
                "minimum_diameter_cm": 10,
                "minimum_inoculation_age_years": 5,
                "expected_height_cm_per_year": 80,
                "expected_diameter_cm_per_year": 1.2,
                "stale_update_days": 60,
                "poor_health_streak": 2,
                "species_expected_growth": {
                    species: _species_schedule(species) for species in SPECIES
                },
            },
        },
        {
            "key": "harvest_benchmark",
            "value": {"minimum_diameter_cm": 20, "minimum_age_years": 10},
        },
    ]


def build_dataset(
    size: str = "medium",
    seed: int = 42,
    today: date | None = None,
) -> SeedDataset:
    """Generate a deterministic dataset (opaque public UUIDs remain random)."""
    if size not in SIZES:
        raise ValueError(f"Unknown size {size!r}; choose small, medium, or large.")
    today = today or date.today()
    investor_count, plot_count, tree_count = SIZES[size]
    rng = Random(seed)
    faker = Faker("en_US")
    faker.seed_instance(seed)
    dataset = SeedDataset()
    admin_id = _stable_uuid("profile:admin@agartrack.demo")
    names = _profile_names(investor_count + 1, faker)
    account_rows = [
        {
            "email": "admin@agartrack.demo",
            "full_name": names[0],
            "role": "admin",
            "phone": f"+63 9{rng.randint(10, 99)} {rng.randint(100, 999)} {rng.randint(1000, 9999)}",
        }
    ]
    for index in range(1, investor_count + 1):
        account_rows.append(
            {
                "email": f"investor{index}@agartrack.demo",
                "full_name": names[index],
                "role": "investor",
                "phone": f"+63 9{rng.randint(10, 99)} {rng.randint(100, 999)} {rng.randint(1000, 9999)}",
            }
        )
    profile_ids: dict[str, str] = {}
    for account in account_rows:
        profile_id = _stable_uuid(f"profile:{account['email']}")
        profile_ids[account["email"]] = profile_id
        dataset.profiles.append(
            {
                "id": profile_id,
                "full_name": account["full_name"],
                "role": account["role"],
                "phone": account["phone"],
            }
        )
    investors_by_email: dict[str, dict[str, Any]] = {}
    for index in range(1, investor_count + 1):
        email = f"investor{index}@agartrack.demo"
        investor = InvestorCreate(
            email=email,
            password="NotUsedForDryRun42!",
            full_name=next(
                account["full_name"]
                for account in account_rows
                if account["email"] == email
            ),
            phone=next(
                account["phone"]
                for account in account_rows
                if account["email"] == email
            ),
            investment_amount=Decimal(rng.randrange(50_000, 5_000_001)).quantize(
                Decimal("0.01")
            ),
            investment_date=_years_ago(today, rng.uniform(0, 6)),
            notes="AgarTrack demo investor; sample investment data.",
        )
        row = investor.model_dump(mode="json", exclude={"email", "password"})
        investor_id = _stable_uuid(f"investor:{email}")
        dataset.investors.append(
            {
                "id": investor_id,
                "profile_id": profile_ids[email],
                "investment_amount": row["investment_amount"],
                "investment_date": row["investment_date"],
                "status": "active",
                "notes": row["notes"],
            }
        )
        investors_by_email[email] = dataset.investors[-1]

    plots = []
    for index, plot_definition in enumerate(PLOT_CATALOG[:plot_count]):
        code, name, location, lat, lng, area, soil = plot_definition
        planting_date = _years_ago(today, rng.uniform(4.5, 6))
        plot_input = PlotCreate(
            name=f"DEMO | {name}",
            location_name=location,
            lat=lat + rng.uniform(-0.02, 0.02),
            lng=lng + rng.uniform(-0.02, 0.02),
            area_sqm=Decimal(area + rng.randrange(-500, 501)).quantize(Decimal("0.01")),
            planting_date=planting_date,
            notes=f"{soil} Demonstration data only.",
        )
        row = plot_input.model_dump(mode="json")
        row.update(
            {
                "id": _stable_uuid(f"plot:{code}"),
                "public_token": str(uuid4()),
            }
        )
        dataset.plots.append(row)
        plots.append((code, row))

    scenario_assignment: dict[int, set[str]] = {}
    for scenario, start in (
        ("slow_growth", 0),
        ("stale_update", 0),
        ("poor_health", 3),
        ("inoculation_candidate", 6),
        ("fast_projection", 6),
        ("brand_new", 9),
        ("dead_tree", 12),
        ("no_records", 15),
    ):
        for index in range(start, start + 3):
            scenario_assignment.setdefault(index, set()).add(scenario)
    target_dead_count = max(3, round(tree_count * 0.03))
    additional_dead = max(0, target_dead_count - 3)
    if additional_dead:
        for index in rng.sample(range(18, tree_count), additional_dead):
            scenario_assignment.setdefault(index, set()).add("dead_tree")
    plot_counters = {code: 0 for code, _ in plots}
    investor_rows = dataset.investors
    investor_ids = [str(row["id"]) for row in investor_rows]
    for scenario in SCENARIO_NAMES:
        dataset.scenarios[scenario] = []

    tree_id_by_code: dict[str, str] = {}
    records_by_tree: dict[str, list[dict[str, Any]]] = {}
    for tree_index in range(tree_count):
        plot_code, plot = plots[tree_index % plot_count]
        plot_counters[plot_code] += 1
        code = f"DEMO-{plot_code}-{plot_counters[plot_code]:04d}"
        scenarios = scenario_assignment.get(tree_index, set())
        for scenario in scenarios:
            dataset.scenarios[scenario].append(code)

        if "slow_growth" in scenarios or "inoculation_candidate" in scenarios:
            age_years = 5.7
        elif "poor_health" in scenarios:
            age_years = 2.2
        elif "brand_new" in scenarios:
            age_years = 0.08
        elif "dead_tree" in scenarios:
            age_years = 4.0
        elif "no_records" in scenarios:
            age_years = 3.0
        else:
            age_years = rng.uniform(0.25, 6)
        planting_date = max(
            date.fromisoformat(plot["planting_date"]), _years_ago(today, age_years)
        )
        species = rng.choice(SPECIES)
        investor_id = rng.choice(investor_ids) if rng.random() < 0.92 else None
        if "slow_growth" in scenarios or "inoculation_candidate" in scenarios:
            investor_id = investor_ids[tree_index % len(investor_ids)]
        if "brand_new" in scenarios:
            cadence = "single"
        else:
            cadence = rng.choices(
                ("monthly", "quarterly", "yearly", "irregular"),
                weights=(68, 20, 8, 4),
                k=1,
            )[0]
        stagnant = "slow_growth" in scenarios
        schedule = (
            []
            if "no_records" in scenarios
            else _periods(
                planting_date,
                today,
                cadence,
                rng,
                stale="stale_update" in scenarios,
            )
        )
        tree_id = _stable_uuid(f"tree:{code}")
        tree_id_by_code[code] = tree_id
        growth_multiplier = (
            0.35
            if stagnant
            else (
                1.18
                if "fast_projection" in scenarios
                else rng.choice((0.82, 1.0, 1.18))
            )
        )
        per_tree_height = rng.uniform(0.94, 1.06)
        per_tree_diameter = rng.uniform(0.92, 1.08)
        records: list[dict[str, Any]] = []
        last_height = 0.0
        last_diameter = 0.0
        may_inoculate = (
            age_years >= 3.5
            and rng.random() < 0.40
            and not scenarios.intersection(
                {"inoculation_candidate", "slow_growth", "poor_health", "dead_tree"}
            )
        )
        inoculation_started: date | None = None
        inoculation_method = rng.choice(INOCULATION_METHODS) if may_inoculate else None
        for sequence, measured_at in enumerate(schedule):
            elapsed_years = max(0, (measured_at - planting_date).days / 365.25)
            seasonal_rate = (
                1.025 if measured_at.month in (6, 7, 8, 9, 10, 11) else 0.985
            )
            height_rate = 1.3 * growth_multiplier * seasonal_rate
            diameter_rate = 0.82 * growth_multiplier * seasonal_rate
            height = _logistic(elapsed_years, 40, 600, height_rate)
            diameter = _logistic(elapsed_years, 0.5, 15, diameter_rate)
            height *= per_tree_height * rng.uniform(0.975, 1.025)
            diameter *= per_tree_diameter * rng.uniform(0.975, 1.025)
            height = max(last_height, height)
            diameter = max(last_diameter, diameter)
            last_height = height
            last_diameter = diameter
            health = rng.choices(HEALTH_STATUSES, weights=(18, 68, 11, 3), k=1)[0]
            if "fast_projection" in scenarios:
                health = rng.choice(("good", "excellent"))
            if "poor_health" in scenarios and sequence >= max(0, len(schedule) - 2):
                health = "poor"
            if "dead_tree" in scenarios and sequence == len(schedule) - 1:
                health = "poor"

            inoculation_date = None
            inoculation_status = "not_inoculated"
            if (
                may_inoculate
                and inoculation_started is None
                and elapsed_years >= 3.5
                and diameter >= 8
            ):
                inoculation_started = measured_at
            if inoculation_started is not None and measured_at >= inoculation_started:
                inoculation_status = "inoculated"
                inoculation_date = inoculation_started
            record_inoculation_method = (
                inoculation_method if inoculation_status == "inoculated" else None
            )
            notes = rng.choice(NOTES)
            if sequence == 0 and scenarios:
                notes = f"Scenario setup: {', '.join(sorted(scenarios))}. {notes}"
            if "dead_tree" in scenarios and sequence == len(schedule) - 1:
                notes = (
                    "Final field check: tree confirmed dead after prolonged decline."
                )

            growth_input = GrowthCreate(
                tree_id=tree_id,
                measured_at=measured_at,
                height_cm=Decimal(str(round(max(height, 0.1), 2))),
                diameter_cm=Decimal(str(round(max(diameter, 0.05), 2))),
                health_status=health,
                inoculation_status=inoculation_status,
                inoculation_date=inoculation_date,
                inoculation_method=record_inoculation_method,
                notes=notes,
            )
            row = growth_input.model_dump(mode="json")
            row["id"] = _stable_uuid(f"growth:{code}:{measured_at.isoformat()}")
            row["created_by"] = admin_id
            created_at = datetime.combine(
                min(measured_at + timedelta(days=rng.randint(0, 2)), today),
                time(hour=9 + rng.randrange(8)),
                tzinfo=timezone.utc,
            )
            row["created_at"] = created_at.isoformat()
            row["updated_at"] = created_at.isoformat()
            records.append(row)
            dataset.growth_records.append(row)

        if "dead_tree" in scenarios:
            status = "dead"
        elif records and records[-1]["inoculation_status"] == "inoculated":
            status = "inoculated"
        elif (today - planting_date).days < 365:
            status = "seedling"
        elif (
            records
            and float(records[-1]["diameter_cm"]) >= 20
            and (today - planting_date).days >= 3652
        ):
            status = "harvest-ready"
        else:
            status = "growing"
        if status not in TREE_STATUSES:
            raise ValueError(f"Generated unsupported tree status {status!r}.")
        tree_input = TreeCreate(
            code=code,
            plot_id=plot["id"],
            investor_id=investor_id,
            species=species,
            planting_date=planting_date,
            status=status,
        )
        tree_row = tree_input.model_dump(mode="json")
        tree_row.update({"id": tree_id, "public_token": str(uuid4())})
        dataset.trees.append(tree_row)
        records_by_tree[code] = records

    _generate_scans(dataset, records_by_tree, tree_id_by_code, rng, today)
    _validate_dataset(dataset)
    return dataset


def _generate_scans(
    dataset: SeedDataset,
    records_by_tree: dict[str, list[dict[str, Any]]],
    tree_ids: dict[str, str],
    rng: Random,
    today: date,
) -> None:
    """Create repeatable scan rows only after a tree's first measurement."""
    plot_by_tree = {row["code"]: row["plot_id"] for row in dataset.trees}
    for code, records in records_by_tree.items():
        if not records:
            continue
        first_date = date.fromisoformat(records[0]["measured_at"])
        count = rng.randint(0, 40)
        for index in range(count):
            day_span = max(0, (today - first_date).days)
            scanned = first_date + timedelta(days=rng.randint(0, day_span))
            scan_id = _stable_uuid(f"scan:{code}:{index}")
            dataset.qr_scans.append(
                {
                    "id": scan_id,
                    "tree_id": tree_ids[code],
                    "plot_id": None,
                    "scanned_at": datetime.combine(
                        scanned, time(hour=rng.randrange(24)), tzinfo=timezone.utc
                    ).isoformat(),
                    "user_agent": rng.choice(USER_AGENTS),
                }
            )
    for row in dataset.qr_scans:
        if (row["tree_id"] is None) == (row["plot_id"] is None):
            raise ValueError("A QR scan must reference exactly one tree or plot.")
    if plot_by_tree and len(plot_by_tree) != len(dataset.trees):
        raise ValueError("Tree code uniqueness validation failed.")


def _validate_dataset(dataset: SeedDataset) -> None:
    """Check all write models and cross-row database constraints before insert."""
    plot_ids = {row["id"] for row in dataset.plots}
    tree_ids = {row["id"] for row in dataset.trees}
    investor_ids = {row["id"] for row in dataset.investors}
    admin_id = dataset.profiles[0]["id"]
    if len({row["code"] for row in dataset.trees}) != len(dataset.trees):
        raise ValueError("Generated tree codes are not unique.")
    if len({row["name"] for row in dataset.plots}) != len(dataset.plots):
        raise ValueError("Generated plot names are not unique.")
    seen_dates: set[tuple[str, str]] = set()
    prior_values: dict[str, tuple[float, float]] = {}
    for row in dataset.profiles:
        ProfileSeed.model_validate(row)
    for row in dataset.investors:
        InvestorRowSeed.model_validate(row)
    for plot in dataset.plots:
        PlotCreate.model_validate(
            {
                key: value
                for key, value in plot.items()
                if key not in {"id", "public_token"}
            }
        )
        if UUID(plot["public_token"]).version != 4:
            raise ValueError("Plot public tokens must be random UUIDs.")
    for tree in dataset.trees:
        TreeCreate.model_validate(
            {
                key: value
                for key, value in tree.items()
                if key not in {"id", "public_token"}
            }
        )
        if tree["plot_id"] not in plot_ids:
            raise ValueError(f"Tree {tree['code']} references an unknown plot.")
        if tree["investor_id"] is not None and tree["investor_id"] not in investor_ids:
            raise ValueError(f"Tree {tree['code']} references an unknown investor.")
        if UUID(tree["public_token"]).version != 4:
            raise ValueError("Tree public tokens must be random UUIDs.")
    for row in dataset.growth_records:
        GrowthCreate.model_validate(
            {
                key: value
                for key, value in row.items()
                if key not in {"id", "created_by", "created_at", "updated_at"}
            }
        )
        if row["tree_id"] not in tree_ids:
            raise ValueError("Growth record references an unknown tree.")
        if row["created_by"] != admin_id:
            raise ValueError("Growth records must be attributed to the demo admin.")
        natural_key = (row["tree_id"], row["measured_at"])
        if natural_key in seen_dates:
            raise ValueError("Duplicate tree measurement dates were generated.")
        seen_dates.add(natural_key)
        height = float(row["height_cm"])
        diameter = float(row["diameter_cm"])
        previous_height, previous_diameter = prior_values.get(row["tree_id"], (0, 0))
        if height < previous_height or diameter < previous_diameter:
            raise ValueError("Measurements must not decrease.")
        prior_values[row["tree_id"]] = (height, diameter)
    for scan in dataset.qr_scans:
        QRScanSeed.model_validate(scan)
        if scan["tree_id"] is not None and scan["tree_id"] not in tree_ids:
            raise ValueError("QR scan references an unknown tree.")


def _chunks(rows: list[T], size: int = BATCH_SIZE) -> Iterable[list[T]]:
    for start in range(0, len(rows), size):
        yield rows[start : start + size]


def _pages(client: Client) -> list[Any]:
    """Read Supabase Auth users with bounded page sizes."""
    users = []
    page = 1
    while True:
        response = client.auth.admin.list_users(page=page, per_page=1000)
        batch = getattr(response, "users", response)
        users.extend(batch or [])
        if len(batch or []) < 1000:
            return users
        page += 1


def _account_rows(dataset: SeedDataset) -> list[dict[str, Any]]:
    return [
        {
            "email": "admin@agartrack.demo",
            "full_name": dataset.profiles[0]["full_name"],
            "role": "admin",
            "phone": dataset.profiles[0]["phone"],
        },
        *[
            {
                "email": f"investor{index}@agartrack.demo",
                "full_name": profile["full_name"],
                "role": "investor",
                "phone": profile["phone"],
            }
            for index, profile in enumerate(dataset.profiles[1:], 1)
        ],
    ]


def _demo_account_emails(users: list[Any]) -> dict[str, Any]:
    return {
        str(getattr(user, "email", "")).lower(): user
        for user in users
        if str(getattr(user, "email", "")).lower().endswith("@agartrack.demo")
        and str(getattr(user, "email", "")).lower()
        in {"admin@agartrack.demo"}
        | {f"investor{i}@agartrack.demo" for i in range(1, 26)}
    }


def reset_demo_data(client: Client) -> dict[str, int]:
    """Delete only explicitly tagged AgarTrack demo records and demo accounts."""
    tree_result = (
        client.table("trees").select("id,code").like("code", "DEMO-%").execute()
    )
    trees = tree_result.data or []
    tree_ids = [row["id"] for row in trees]
    plot_result = (
        client.table("plots").select("id,name").like("name", "DEMO | %").execute()
    )
    plots = plot_result.data or []
    plot_ids = [row["id"] for row in plots]
    photos = []
    for tree_batch in _chunks(tree_ids, 100):
        photos.extend(
            client.table("growth_photos")
            .select("storage_path")
            .in_("tree_id", tree_batch)
            .execute()
            .data
            or []
        )
    storage = client.storage.from_("growth-photos")
    for start in range(0, len(photos), 50):
        paths = []
        for photo in photos[start : start + 50]:
            paths.extend((photo["storage_path"], f'{photo["storage_path"]}.thumb.webp'))
        if paths:
            storage.remove(paths)
    for tree_batch in _chunks(tree_ids, 100):
        client.table("trees").delete().in_("id", tree_batch).execute()
    if plot_ids:
        client.table("plots").delete().in_("id", plot_ids).execute()
    users = _demo_account_emails(_pages(client))
    deleted_users = 0
    for email, user in users.items():
        if not email.startswith(("admin@", "investor")):
            continue
        client.auth.admin.delete_user(str(user.id))
        deleted_users += 1
    return {
        "trees": len(trees),
        "plots": len(plots),
        "photos": len(photos),
        "users": deleted_users,
    }


def _ensure_auth_users(
    client: Client, dataset: SeedDataset, password: str
) -> tuple[dict[str, str], list[dict[str, str]]]:
    """Create or refresh only the recognizable demo Auth accounts."""
    existing = _demo_account_emails(_pages(client))
    profile_ids: dict[str, str] = {}
    for account in _account_rows(dataset):
        email = account["email"]
        user = existing.get(email)
        if user is None:
            result = client.auth.admin.create_user(
                {
                    "email": email,
                    "password": password,
                    "email_confirm": True,
                    "user_metadata": {
                        "full_name": account["full_name"],
                        "seed_batch": "agartrack-demo",
                    },
                }
            )
            user = getattr(result, "user", result)
        else:
            client.auth.admin.update_user_by_id(
                str(user.id),
                {
                    "password": password,
                    "email_confirm": True,
                    "user_metadata": {
                        **(getattr(user, "user_metadata", {}) or {}),
                        "full_name": account["full_name"],
                        "seed_batch": "agartrack-demo",
                    },
                },
            )
        profile_ids[email] = str(user.id)
    profile_by_email = {row["email"]: row for row in _account_rows(dataset)}
    profiles = [
        {
            "id": profile_ids[email],
            "full_name": account["full_name"],
            "role": account["role"],
            "phone": account["phone"],
        }
        for email, account in profile_by_email.items()
    ]
    return profile_ids, profiles


def _write_batches(
    client: Client,
    table: str,
    rows: list[dict[str, Any]],
    conflict: str,
) -> None:
    """Upsert validated rows in PostgREST-safe chunks."""
    for batch in tqdm(list(_chunks(rows)), desc=f"Upserting {table}", unit="batch"):
        if batch:
            client.table(table).upsert(batch, on_conflict=conflict).execute()


def _existing_tokens(
    client: Client, table: str, natural_key: str, rows: list[dict[str, Any]]
) -> dict[str, str]:
    values = [row[natural_key] for row in rows]
    if not values:
        return {}
    tokens = {}
    for batch in _chunks(values, 100):
        response = (
            client.table(table)
            .select(f"{natural_key},public_token")
            .in_(natural_key, batch)
            .execute()
        )
        tokens.update(
            {
                row[natural_key]: row["public_token"]
                for row in response.data or []
                if row.get("public_token")
            }
        )
    return tokens


def _ensure_settings(client: Client, admin_id: str) -> int:
    """Insert benchmark defaults only when the project has no configured value."""
    settings = default_settings()
    existing = (
        client.table("settings")
        .select("key")
        .in_("key", [row["key"] for row in settings])
        .execute()
        .data
        or []
    )
    existing_keys = {row["key"] for row in existing}
    missing = [
        {**row, "updated_by": admin_id}
        for row in settings
        if row["key"] not in existing_keys
    ]
    _write_batches(client, "settings", missing, "key")
    return len(missing)


def _upload_photos(client: Client, photos: list[dict[str, Any]]) -> None:
    """Upload image and thumbnail objects before upserting their metadata."""
    bucket = client.storage.from_("growth-photos")
    for photo in tqdm(photos, desc="Uploading photos", unit="photo"):
        image_path = Path(photo.pop("local_path"))
        raw = image_path.read_bytes()
        thumb_path = image_path.with_name(f"{image_path.stem}.thumb.webp")
        if not thumb_path.is_file():
            _save_thumbnail(image_path, thumb_path)
        bucket.upload(
            photo["storage_path"],
            raw,
            {"content-type": "image/webp", "upsert": "true"},
        )
        bucket.upload(
            f'{photo["storage_path"]}.thumb.webp',
            thumb_path.read_bytes(),
            {"content-type": "image/webp", "upsert": "true"},
        )
    metadata = [
        {key: value for key, value in photo.items() if key != "local_path"}
        for photo in photos
    ]
    _write_batches(client, "growth_photos", metadata, "storage_path")


def _save_thumbnail(source: Path, destination: Path) -> None:
    """Resize a generated image to the thumbnail size used by the API."""
    from PIL import Image

    with Image.open(source) as image:
        image.thumbnail((480, 480), Image.Resampling.LANCZOS)
        image.save(destination, format="WEBP", quality=78, method=6)


def generate_placeholder_image(
    tree_code: str,
    measured_at: str,
    height_cm: float,
    diameter_cm: float,
    variant: str,
    output: Path,
) -> None:
    """Render a compact, offline green-gradient tree-photo placeholder."""
    from PIL import Image, ImageDraw, ImageFont

    width, height = (640, 480)
    image = Image.new("RGB", (width, height))
    gradient = ImageDraw.Draw(image)
    for y in range(height):
        ratio = y / (height - 1)
        color = (
            int(29 + (153 - 29) * ratio),
            int(88 + (190 - 88) * ratio),
            int(52 + (120 - 52) * ratio),
        )
        gradient.line((0, y, width, y), fill=color)
    draw = ImageDraw.Draw(image, "RGBA")
    draw.ellipse((355, 35, 560, 240), fill=(244, 218, 128, 180))
    draw.rectangle((0, 350, width, height), fill=(48, 88, 52, 255))
    if variant == "closeup trunk":
        draw.rounded_rectangle((260, 100, 405, 430), radius=35, fill=(91, 61, 39, 255))
        for offset in range(120, 420, 42):
            draw.arc(
                (270, offset, 390, offset + 26),
                180,
                350,
                fill=(164, 121, 76, 220),
                width=4,
            )
        draw.ellipse((190, 65, 475, 185), fill=(38, 104, 57, 245))
    else:
        scale = max(0.65, min(1.45, height_cm / 450))
        trunk_width = int(24 * scale)
        trunk_top = int(380 - min(height_cm, 590) / 2.1)
        trunk_top = max(95, trunk_top)
        center = 320
        draw.polygon(
            (
                (center - trunk_width // 2, 390),
                (center + trunk_width // 2, 390),
                (center + 5, trunk_top),
                (center - 5, trunk_top),
            ),
            fill=(99, 65, 41, 255),
        )
        canopy_y = max(48, trunk_top - 28)
        for x, y, radius in (
            (center, canopy_y, 93),
            (center - 70, canopy_y + 32, 68),
            (center + 67, canopy_y + 27, 74),
            (center - 20, canopy_y - 48, 57),
            (center + 23, canopy_y + 55, 58),
        ):
            draw.ellipse(
                (x - radius, y - radius, x + radius, y + radius),
                fill=(36, 112, 62, 235),
            )
    draw.rectangle((18, 18, 340, 122), fill=(11, 42, 29, 195))
    font = ImageFont.load_default()
    draw.text((31, 30), tree_code, font=font, fill=(255, 255, 255, 255))
    draw.text((31, 53), measured_at, font=font, fill=(235, 246, 232, 255))
    draw.text(
        (31, 76),
        f"Height {height_cm:.1f} cm | Diameter {diameter_cm:.1f} cm",
        font=font,
        fill=(235, 246, 232, 255),
    )
    image.save(output, "WEBP", quality=70, method=6)


def _build_photo_rows(
    dataset: SeedDataset,
    rng: Random,
    *,
    photo_cap: int,
    dry_run: bool,
) -> list[dict[str, Any]]:
    """Select about 60% of growth records and render one to three photos each."""
    image_specs = []
    trees = {row["id"]: row for row in dataset.trees}
    for record in dataset.growth_records:
        if len(image_specs) >= photo_cap or rng.random() >= 0.60:
            continue
        count = min(rng.randint(1, 3), photo_cap - len(image_specs))
        tree = trees[record["tree_id"]]
        for index in range(count):
            variant = "closeup trunk" if index == 1 else "full tree"
            photo_id = _stable_uuid(f"photo:{record['id']}:{index}")
            filename = re.sub(
                r"[^A-Za-z0-9._-]",
                "_",
                f"{tree['code']}-{record['measured_at']}-{index + 1}",
            )
            image_path = SAMPLE_IMAGES / f"{filename}.webp"
            if not dry_run:
                SAMPLE_IMAGES.mkdir(parents=True, exist_ok=True)
                generate_placeholder_image(
                    tree["code"],
                    record["measured_at"],
                    float(record["height_cm"]),
                    float(record["diameter_cm"]),
                    variant,
                    image_path,
                )
            payload = PhotoSeed(
                id=photo_id,
                record_id=record["id"],
                tree_id=record["tree_id"],
                storage_path=f'{record["tree_id"]}/{record["id"]}/{photo_id}.webp',
                caption=variant.title(),
                taken_at=datetime.fromisoformat(record["measured_at"]).replace(
                    tzinfo=timezone.utc
                )
                + timedelta(hours=12),
            ).model_dump(mode="json")
            payload["local_path"] = str(image_path)
            image_specs.append(payload)
    return image_specs


def _preserve_tokens(client: Client, dataset: SeedDataset) -> None:
    """Keep established public QR URLs stable across idempotent re-seeds."""
    plot_tokens = _existing_tokens(client, "plots", "name", dataset.plots)
    tree_tokens = _existing_tokens(client, "trees", "code", dataset.trees)
    for row in dataset.plots:
        if row["name"] in plot_tokens:
            row["public_token"] = plot_tokens[row["name"]]
    for row in dataset.trees:
        if row["code"] in tree_tokens:
            row["public_token"] = tree_tokens[row["code"]]


def _upsert_dataset(
    client: Client,
    dataset: SeedDataset,
    password: str,
) -> dict[str, int]:
    """Insert all dataset rows in dependency order using idempotent upserts."""
    auth_ids, profile_rows = _ensure_auth_users(client, dataset, password)
    admin_id = auth_ids["admin@agartrack.demo"]
    for index, row in enumerate(dataset.investors, 1):
        row["profile_id"] = auth_ids[f"investor{index}@agartrack.demo"]
    for row in dataset.growth_records:
        row["created_by"] = admin_id
    _preserve_tokens(client, dataset)
    _write_batches(client, "profiles", profile_rows, "id")
    _write_batches(client, "investors", dataset.investors, "profile_id")
    _write_batches(client, "plots", dataset.plots, "name")
    _write_batches(client, "trees", dataset.trees, "code")
    _write_batches(
        client, "growth_records", dataset.growth_records, "tree_id,measured_at"
    )
    _write_batches(client, "qr_scans", dataset.qr_scans, "id")
    photo_count = 0
    if dataset.photos:
        _upload_photos(client, dataset.photos)
        photo_count = len(dataset.photos)
    settings_count = _ensure_settings(client, admin_id)
    return {
        **dataset.counts(),
        "profiles": len(profile_rows),
        "growth_photos": photo_count,
        "settings_inserted": settings_count,
    }


def _dump_json(dataset: SeedDataset, path: Path = Path("seed_output.json")) -> None:
    path.write_text(json.dumps(dataset.as_json(), indent=2, sort_keys=True) + "\n")
    LOGGER.info("Exported generated rows to %s", path.resolve())


def _print_summary(
    dataset: SeedDataset,
    counts: dict[str, int],
    settings: SeedSettings,
    password: str | None,
    dry_run: bool,
) -> None:
    print("\nSeed summary")
    print("-" * 44)
    for table, count in counts.items():
        print(f"{table:<20} {count:>8}")
    print("\nDemo logins")
    print("-" * 76)
    credential_password = password if password else "(set SEED_DEFAULT_PASSWORD)"
    for account in _account_rows(dataset):
        print(
            f"{account['email']:<32} {credential_password:<26} "
            f"{account['role']:<9} {account['full_name']}"
        )
    print("\nSample public QR URLs")
    print("-" * 76)
    frontend_url = settings.frontend_url.rstrip("/")
    for row in dataset.trees[: min(5, len(dataset.trees))]:
        print(f"{row['code']:<28} {frontend_url}/t/{row['public_token']}")
    print("\nScenario trees")
    print("-" * 76)
    for key, description in SCENARIO_NAMES.items():
        codes = dataset.scenarios.get(key, [])
        print(f"{description:<43} {', '.join(codes) or '(none)'}")
    if dry_run:
        print("\nDry run only: no Supabase/Auth/Storage writes were made.")


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    """Parse seed command arguments."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--size", choices=tuple(SIZES), default="medium")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Delete only tagged AgarTrack demo rows first.",
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=42,
        help="Random seed for repeatable generated data.",
    )
    parser.add_argument(
        "--with-photos",
        action="store_true",
        help="Generate, upload, and link tree photo placeholders.",
    )
    parser.add_argument(
        "--photo-cap", type=int, default=300, help="Maximum photos to create/upload."
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate and report without contacting Supabase.",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Allow writes when APP_ENV/ENVIRONMENT is production.",
    )
    parser.add_argument(
        "--export-json",
        action="store_true",
        help="Export generated rows to seed_output.json.",
    )
    parser.add_argument(
        "--log-level", default="INFO", choices=("DEBUG", "INFO", "WARNING", "ERROR")
    )
    args = parser.parse_args(argv)
    if args.photo_cap < 0:
        parser.error("--photo-cap must not be negative.")
    if args.with_photos and args.photo_cap == 0:
        parser.error("--photo-cap must be greater than zero with --with-photos.")
    return args


def main(argv: list[str] | None = None) -> int:
    """Generate rows, protect production by default, and optionally seed Supabase."""
    args = parse_args(argv)
    logging.basicConfig(
        level=getattr(logging, args.log_level),
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )
    try:
        settings = SeedSettings()
    except ValidationError as exc:
        if not args.dry_run:
            LOGGER.error("Missing or invalid Supabase configuration: %s", exc)
            return 2
        settings = SeedSettings.model_construct(
            supabase_url="https://dry-run.supabase.co",
            supabase_anon_key="dry-run",
            supabase_service_role_key="dry-run",
            frontend_url=os.getenv("FRONTEND_URL", "http://localhost:3000"),
            seed_default_password=os.getenv("SEED_DEFAULT_PASSWORD"),
            app_env=os.getenv("APP_ENV", ""),
            environment=os.getenv("ENVIRONMENT", ""),
        )
    environment = (settings.app_env or settings.environment).lower()
    if not args.dry_run and environment == "production" and not args.force:
        LOGGER.error("Refusing to seed APP_ENV=production without --force.")
        return 2
    if not args.dry_run and (
        not settings.seed_default_password or len(settings.seed_default_password) < 12
    ):
        LOGGER.error(
            "Set SEED_DEFAULT_PASSWORD (at least 12 characters) before seeding Auth users."
        )
        return 2
    if not args.dry_run and not args.force:
        project_ref = settings.supabase_url.removeprefix("https://").split(".", 1)[0]
        if project_ref == "mkqdxdrcoiectonstfrh":
            LOGGER.error(
                "This is the production project. Refusing writes without --force."
            )
            return 2

    dataset = build_dataset(args.size, args.seed)
    if args.with_photos:
        photo_rng = Random(args.seed ^ 0xA6A7)
        dataset.photos = _build_photo_rows(
            dataset,
            photo_rng,
            photo_cap=args.photo_cap,
            dry_run=args.dry_run,
        )
    if args.export_json:
        _dump_json(dataset)
    counts = dataset.counts()
    if args.dry_run:
        if args.reset:
            LOGGER.info("--reset is recorded but not executed during dry-run.")
        _print_summary(dataset, counts, settings, settings.seed_default_password, True)
        return 0

    try:
        client = create_client(
            settings.supabase_url, settings.supabase_service_role_key
        )
        if args.reset:
            removed = reset_demo_data(client)
            LOGGER.info("Removed prior demo rows: %s", removed)
        actual_counts = _upsert_dataset(
            client, dataset, settings.seed_default_password or ""
        )
    except Exception:
        LOGGER.exception(
            "Supabase seeding failed. Only DEMO-tagged data is in scope; "
            "rerun with --reset to remove a partial demo batch."
        )
        if args.reset:
            try:
                LOGGER.warning(
                    "Cleaning up the partial demo batch after failed reset run."
                )
                reset_demo_data(client)
            except Exception:
                LOGGER.exception(
                    "Automatic cleanup failed; rerun the documented --reset command."
                )
        return 1
    _print_summary(
        dataset, actual_counts, settings, settings.seed_default_password, False
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
