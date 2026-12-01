from fastapi import APIRouter, Depends

from fastapi import HTTPException

from app.core.security import AuthenticatedUser, get_current_user
from app.core.supabase import get_supabase
from app.services.data import investor_record_id
from app.services.insights import build_suggestions, growth_rate_per_month

router = APIRouter()


def _dashboard(
    tree_rows: list[dict],
    investor_count: int = 0,
    plot_count: int = 0,
    total_tree_count: int | None = None,
) -> dict:
    sb = get_supabase()
    trees_by_id = {tree["id"]: {**tree, "growth_records": []} for tree in tree_rows}
    all_records = (
        sb.table("growth_records")
        .select("*")
        .in_("tree_id", list(trees_by_id))
        .order("measured_at", desc=True)
        .execute()
        .data
        or []
        if trees_by_id
        else []
    )
    for record in all_records:
        trees_by_id[record["tree_id"]]["growth_records"].append(record)
    plot_ids = list({tree["plot_id"] for tree in tree_rows})
    plots = (
        sb.table("plots")
        .select("id,name,location_name")
        .in_("id", plot_ids)
        .execute()
        .data
        or []
        if plot_ids
        else []
    )
    plots_by_id = {plot["id"]: plot for plot in plots}
    trees = list(trees_by_id.values())
    for tree in trees:
        records = tree["growth_records"]
        tree["latest_record"] = records[0] if records else None
        tree["plot"] = plots_by_id.get(tree["plot_id"])
    rates = [
        rate
        for tree in trees
        if (rate := growth_rate_per_month(tree.get("growth_records", []), "height_cm"))
        is not None
    ]
    all_records.sort(
        key=lambda row: (row["measured_at"], row["created_at"]), reverse=True
    )
    setting = (
        sb.table("settings")
        .select("value")
        .eq("key", "growth_benchmarks")
        .maybe_single()
        .execute()
        .data
    )
    benchmarks = setting["value"] if setting else {}
    attention = []
    for tree in trees:
        suggestions = build_suggestions(
            tree, tree.get("growth_records", []), benchmarks
        )
        tree["suggestions"] = suggestions
        if any(
            suggestion["severity"] in {"warning", "urgent"}
            for suggestion in suggestions
        ):
            attention.append(tree)
    return {
        "total_investors": investor_count,
        "total_plots": plot_count,
        "total_trees": total_tree_count if total_tree_count is not None else len(trees),
        "average_growth_rate_cm_month": sum(rates) / len(rates) if rates else None,
        "recent_updates": all_records[:10],
        "trees_needing_attention": attention,
    }


@router.get("/admin")
def admin_dashboard(user: AuthenticatedUser = Depends(get_current_user)) -> dict:
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin role required")
    sb = get_supabase()
    tree_result = (
        sb.table("trees")
        .select("*", count="exact")
        .order("code")
        .range(0, 999)
        .execute()
    )
    investors = sb.table("investors").select("id", count="exact").execute()
    plots = sb.table("plots").select("id", count="exact").execute()
    return _dashboard(
        tree_result.data or [],
        investors.count or 0,
        plots.count or 0,
        tree_result.count or 0,
    )


@router.get("/investor")
def investor_dashboard(user: AuthenticatedUser = Depends(get_current_user)) -> dict:
    if user.role != "investor":
        raise HTTPException(status_code=403, detail="Investor role required")
    investor_id = investor_record_id(user.id)
    tree_result = (
        get_supabase()
        .table("trees")
        .select("*", count="exact")
        .eq("investor_id", investor_id)
        .order("code")
        .range(0, 999)
        .execute()
    )
    return _dashboard(tree_result.data or [], total_tree_count=tree_result.count or 0)
