from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from app.core.security import AuthenticatedUser, get_current_user
from app.core.supabase import execute_with_retry, get_supabase
from app.services.insights import (
    build_suggestions,
    expected_growth_per_year,
    growth_rate_per_month,
)

router = APIRouter()


def _benchmarks() -> dict[str, Any]:
    response = execute_with_retry(
        lambda: (
            get_supabase()
            .table("settings")
            .select("value")
            .eq("key", "growth_benchmarks")
            .maybe_single()
            .execute()
        ),
        "growth benchmark lookup",
    )
    values = response.data["value"] if response.data else {}
    harvest = execute_with_retry(
        lambda: (
            get_supabase()
            .table("settings")
            .select("value")
            .eq("key", "harvest_benchmark")
            .maybe_single()
            .execute()
        ),
        "harvest benchmark lookup",
    )
    harvest_values = harvest.data["value"] if harvest.data else {}
    return {
        **values,
        "harvest_minimum_diameter_cm": harvest_values.get("minimum_diameter_cm", 20),
    }


def _tree_data(tree_id: UUID, user: AuthenticatedUser) -> tuple[dict, list[dict]]:
    sb = get_supabase()
    tree_response = execute_with_retry(
        lambda: (
            sb.table("trees")
            .select("*")
            .eq("id", str(tree_id))
            .maybe_single()
            .execute()
        ),
        "tree insight lookup",
    )
    if not tree_response.data:
        raise HTTPException(status_code=404, detail="Tree not found")
    tree = tree_response.data
    if user.role == "investor":
        ownership = execute_with_retry(
            lambda: (
                sb.table("investors")
                .select("id")
                .eq("profile_id", user.id)
                .maybe_single()
                .execute()
                .data
            ),
            "investor ownership lookup",
        )
        if not ownership or tree["investor_id"] != ownership["id"]:
            raise HTTPException(status_code=404, detail="Tree not found")
    records = (
        execute_with_retry(
            lambda: (
                sb.table("growth_records")
                .select("*")
                .eq("tree_id", str(tree_id))
                .order("measured_at")
                .execute()
                .data
            ),
            "tree growth history lookup",
        )
        or []
    )
    return tree, records


@router.get("/{tree_id}")
def tree_insights(
    tree_id: UUID, user: AuthenticatedUser = Depends(get_current_user)
) -> dict[str, Any]:
    tree, records = _tree_data(tree_id, user)
    benchmarks = _benchmarks()
    return {
        "growth_rate_height_cm_month": growth_rate_per_month(records, "height_cm"),
        "growth_rate_diameter_cm_month": growth_rate_per_month(records, "diameter_cm"),
        "expected_height_cm_month": expected_growth_per_year(
            tree, records, benchmarks, "height"
        )
        / 12,
        "expected_diameter_cm_month": expected_growth_per_year(
            tree, records, benchmarks, "diameter"
        )
        / 12,
        "suggestions": build_suggestions(tree, records, benchmarks),
    }
