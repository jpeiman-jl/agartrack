from datetime import date
from typing import Any
from uuid import UUID

from fastapi import HTTPException

from app.core.supabase import get_supabase
from app.services.insights import build_suggestions


def rows(table: str, columns: str = "*") -> list[dict[str, Any]]:
    response = get_supabase().table(table).select(columns).execute()
    return response.data or []


def get_row(table: str, row_id: UUID | str, columns: str = "*") -> dict[str, Any]:
    response = (
        get_supabase()
        .table(table)
        .select(columns)
        .eq("id", str(row_id))
        .maybe_single()
        .execute()
    )
    if not response.data:
        raise HTTPException(
            status_code=404, detail=f"{table.rstrip('s').capitalize()} not found"
        )
    return response.data


def investor_record_id(profile_id: str) -> str:
    response = (
        get_supabase()
        .table("investors")
        .select("id")
        .eq("profile_id", profile_id)
        .maybe_single()
        .execute()
    )
    if not response.data:
        raise HTTPException(status_code=404, detail="Investor record not found")
    return response.data["id"]


def tree_with_details(
    tree: dict[str, Any], include_records: bool = True
) -> dict[str, Any]:
    sb = get_supabase()
    plot = tree.get("plot")
    if "plot" not in tree:
        plot = (
            sb.table("plots")
            .select("id,name,location_name,area_sqm,planting_date")
            .eq("id", tree["plot_id"])
            .maybe_single()
            .execute()
            .data
        )
    planted_on = date.fromisoformat(str(tree["planting_date"])[:10])
    age_years = max(0, (date.today() - planted_on).days / 365.25)
    result = {**tree, "plot": plot, "age_years": age_years}
    if include_records:
        records = (
            sb.table("growth_records")
            .select("*")
            .eq("tree_id", tree["id"])
            .order("measured_at", desc=True)
            .execute()
            .data
            or []
        )
        for record in records:
            photos = (
                sb.table("growth_photos")
                .select("*")
                .eq("record_id", record["id"])
                .order("taken_at", desc=True)
                .execute()
                .data
                or []
            )
            bucket = sb.storage.from_("growth-photos")
            for photo in photos:
                photo["signed_url"] = bucket.create_signed_url(
                    f'{photo["storage_path"]}.thumb.webp', 3600
                )["signedURL"]
            record["photos"] = photos
        result["growth_records"] = records
        result["latest_record"] = records[0] if records else None
    return result


def trees_with_list_details(trees: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Attach tree summaries using batched plot and growth-record queries."""
    if not trees:
        return []

    sb = get_supabase()
    plot_ids = list({tree["plot_id"] for tree in trees})
    plots = (
        sb.table("plots")
        .select("id,name,location_name,area_sqm,planting_date")
        .in_("id", plot_ids)
        .execute()
        .data
        or []
    )
    plots_by_id = {plot["id"]: plot for plot in plots}
    tree_ids = [tree["id"] for tree in trees]
    growth_records = []
    start = 0
    while True:
        batch = (
            sb.table("growth_records")
            .select("*")
            .in_("tree_id", tree_ids)
            .order("measured_at", desc=True)
            .range(start, start + 499)
            .execute()
            .data
            or []
        )
        growth_records.extend(batch)
        if len(batch) < 500:
            break
        start += 500
    records_by_tree: dict[str, list[dict[str, Any]]] = {}
    for record in growth_records:
        records_by_tree.setdefault(record["tree_id"], []).append(record)
    setting = (
        sb.table("settings")
        .select("value")
        .eq("key", "growth_benchmarks")
        .maybe_single()
        .execute()
        .data
    )
    benchmarks = setting["value"] if setting else {}

    today = date.today()
    result = []
    for tree in trees:
        planted_on = date.fromisoformat(str(tree["planting_date"])[:10])
        records = records_by_tree.get(tree["id"], [])
        result.append(
            {
                **tree,
                "plot": plots_by_id.get(tree["plot_id"]),
                "age_years": max(0, (today - planted_on).days / 365.25),
                "growth_records": records,
                "latest_record": records[0] if records else None,
                "suggestions": build_suggestions(tree, records, benchmarks),
            }
        )
    return result
