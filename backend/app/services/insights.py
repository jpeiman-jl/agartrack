from datetime import date, timedelta
from math import isfinite
from typing import Any


def _interpolate_age_schedule(points: list[list[float]], age_months: float) -> float:
    """Interpolate a species benchmark at an age, clamping outside its schedule."""
    ordered = sorted((float(month), float(value)) for month, value in points)
    if not ordered:
        return 0.0
    if age_months <= ordered[0][0]:
        return ordered[0][1]
    for (start_month, start_value), (end_month, end_value) in zip(ordered, ordered[1:]):
        if end_month <= start_month:
            continue
        if age_months <= end_month:
            fraction = (age_months - start_month) / (end_month - start_month)
            return start_value + (end_value - start_value) * fraction
    return ordered[-1][1]


def expected_growth_per_year(
    tree: dict[str, Any],
    records: list[dict[str, Any]],
    benchmarks: dict[str, Any],
    field: str,
) -> float:
    """Return species/age-specific expected growth, falling back to annual defaults."""
    benchmark_key = f"expected_{field}_cm_per_year"
    fallback = float(benchmarks.get(benchmark_key, 0))
    species = str(tree.get("species", ""))
    species_schedule = benchmarks.get("species_expected_growth", {}).get(species, {})
    points = species_schedule.get(f"{field}_cm_by_age_months", [])
    ordered = sorted(records, key=lambda record: record["measured_at"])
    if len(points) < 2 or len(ordered) < 2:
        return fallback

    planted_on = date.fromisoformat(str(tree["planting_date"])[:10])
    start_date = date.fromisoformat(str(ordered[0]["measured_at"])[:10])
    end_date = date.fromisoformat(str(ordered[-1]["measured_at"])[:10])
    elapsed_years = (end_date - start_date).days / 365.25
    if elapsed_years <= 0 or start_date < planted_on:
        return fallback
    start_months = (start_date - planted_on).days / 30.4375
    end_months = (end_date - planted_on).days / 30.4375
    expected_delta = _interpolate_age_schedule(
        points, end_months
    ) - _interpolate_age_schedule(points, start_months)
    return expected_delta / elapsed_years if expected_delta > 0 else fallback


def growth_rate_per_month(records: list[dict[str, Any]], field: str) -> float | None:
    ordered = sorted(records, key=lambda record: record["measured_at"])
    if len(ordered) < 2:
        return None
    start = ordered[0]
    end = ordered[-1]
    start_date = date.fromisoformat(str(start["measured_at"])[:10])
    end_date = date.fromisoformat(str(end["measured_at"])[:10])
    months = (end_date - start_date).days / 30.4375
    if months <= 0:
        return None
    rate = (float(end[field]) - float(start[field])) / months
    return rate if isfinite(rate) else None


def projected_harvest_date(
    records: list[dict[str, Any]], minimum_diameter_cm: float, planted_on: date
) -> date | None:
    usable = []
    for record in records:
        measured = date.fromisoformat(str(record["measured_at"])[:10])
        days = (measured - planted_on).days
        if days >= 0:
            usable.append((days / 365.25, float(record["diameter_cm"])))
    if len(usable) < 2:
        return None
    x_mean = sum(point[0] for point in usable) / len(usable)
    y_mean = sum(point[1] for point in usable) / len(usable)
    denominator = sum((x - x_mean) ** 2 for x, _ in usable)
    if denominator <= 0:
        return None
    slope = sum((x - x_mean) * (y - y_mean) for x, y in usable) / denominator
    if slope <= 0:
        return None
    current_diameter = usable[-1][1]
    if current_diameter >= minimum_diameter_cm:
        return date.today()
    years_remaining = (minimum_diameter_cm - current_diameter) / slope
    return date.today() + timedelta(days=round(years_remaining * 365.25))


def build_suggestions(
    tree: dict[str, Any],
    records: list[dict[str, Any]],
    benchmarks: dict[str, Any],
    today: date | None = None,
) -> list[dict[str, str]]:
    today = today or date.today()
    ordered = sorted(records, key=lambda row: row["measured_at"])
    suggestions: list[dict[str, str]] = []
    last = ordered[-1] if ordered else None
    if last:
        last_date = date.fromisoformat(str(last["measured_at"])[:10])
        stale_days = int(benchmarks.get("stale_update_days", 60))
        if (today - last_date).days > stale_days:
            suggestions.append(
                {
                    "code": "stale_update",
                    "severity": "warning",
                    "message": f"No growth update has been recorded for {(today - last_date).days} days.",
                    "investor_message": "A recent field update is due for this tree.",
                }
            )

        poor_health_streak = max(1, int(benchmarks.get("poor_health_streak", 2)))
        poor_streak = len(ordered) >= poor_health_streak and all(
            row["health_status"] == "poor" for row in ordered[-poor_health_streak:]
        )
        if poor_streak:
            suggestions.append(
                {
                    "code": "poor_health",
                    "severity": "urgent",
                    "message": (
                        f"Health has been rated poor for {poor_health_streak} or more "
                        "consecutive records; inspect for pests or disease."
                    ),
                    "investor_message": "Recent checkups suggest the field team should inspect this tree more closely.",
                }
            )

        expected = expected_growth_per_year(tree, ordered, benchmarks, "height")
        rate = growth_rate_per_month(ordered, "height_cm")
        if expected > 0 and rate is not None and rate * 12 < expected * 0.75:
            suggestions.append(
                {
                    "code": "slow_growth",
                    "severity": "warning",
                    "message": "Height growth is below the configured benchmark; check watering, fertilizer, and soil conditions.",
                    "investor_message": "This tree is growing more slowly than expected. The field team may review its care.",
                }
            )

        min_diameter = float(benchmarks.get("minimum_diameter_cm", 10))
        min_age = float(benchmarks.get("minimum_inoculation_age_years", 5))
        age_years = (
            today - date.fromisoformat(str(tree["planting_date"])[:10])
        ).days / 365.25
        inoculated = last.get("inoculation_status") == "inoculated"
        if (
            not inoculated
            and age_years >= min_age
            and float(last["diameter_cm"]) >= min_diameter
        ):
            suggestions.append(
                {
                    "code": "inoculation_candidate",
                    "severity": "info",
                    "message": "Minimum configured age and diameter are met; review this tree for inoculation.",
                    "investor_message": "This tree may be approaching the stage for a specialist inoculation assessment.",
                }
            )

        projected = projected_harvest_date(
            ordered,
            float(benchmarks.get("harvest_minimum_diameter_cm", 20)),
            date.fromisoformat(str(tree["planting_date"])[:10]),
        )
        if projected:
            suggestions.append(
                {
                    "code": "harvest_projection",
                    "severity": "info",
                    "message": f"Linear-trend diameter projection reaches the configured target around {projected.isoformat()}.",
                    "investor_message": f"Based on recorded growth, the current estimate for reaching the target is {projected.isoformat()}. This is a projection, not a guarantee.",
                }
            )
    else:
        suggestions.append(
            {
                "code": "no_measurements",
                "severity": "warning",
                "message": "No growth updates are available.",
                "investor_message": "A first growth update has not been recorded yet.",
            }
        )
        planted_on = date.fromisoformat(str(tree["planting_date"])[:10])
        stale_days = int(benchmarks.get("stale_update_days", 60))
        if (today - planted_on).days > stale_days:
            suggestions.append(
                {
                    "code": "stale_update",
                    "severity": "warning",
                    "message": f"No growth update has been recorded since planting {(today - planted_on).days} days ago.",
                    "investor_message": "A first field update is overdue for this tree.",
                }
            )
    return suggestions
