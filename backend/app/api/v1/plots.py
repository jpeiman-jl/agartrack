from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.security import AuthenticatedUser, require_admin, get_current_user
from app.core.supabase import get_supabase
from app.schemas.models import Page, PlotCreate, PlotUpdate

router = APIRouter()


@router.get("", response_model=Page)
def list_plots(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict:
    sb = get_supabase()
    start = (page - 1) * page_size
    if user.role == "admin":
        result = (
            sb.table("plots")
            .select("*", count="exact")
            .order("name")
            .range(start, start + page_size - 1)
            .execute()
        )
        data = result.data or []
        total = result.count or 0
    else:
        investor = (
            sb.table("investors")
            .select("id")
            .eq("profile_id", user.id)
            .maybe_single()
            .execute()
            .data
        )
        if not investor:
            return {"items": [], "total": 0, "page": page, "page_size": page_size}
        trees = (
            sb.table("trees")
            .select("plot_id")
            .eq("investor_id", investor["id"])
            .execute()
            .data
            or []
        )
        plot_ids = list({row["plot_id"] for row in trees})
        if plot_ids:
            result = (
                sb.table("plots")
                .select("*", count="exact")
                .in_("id", plot_ids)
                .order("name")
                .range(start, start + page_size - 1)
                .execute()
            )
            data = result.data or []
            total = result.count or 0
        else:
            data = []
            total = 0
    if user.role != "admin":
        data = [
            {key: value for key, value in plot.items() if key != "public_token"}
            for plot in data
        ]
    return {
        "items": data,
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get("/{plot_id}")
def get_plot(
    plot_id: UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict:
    sb = get_supabase()
    plot = (
        sb.table("plots")
        .select("*")
        .eq("id", str(plot_id))
        .maybe_single()
        .execute()
        .data
    )
    if not plot:
        raise HTTPException(status_code=404, detail="Plot not found")
    if user.role != "admin":
        investor = (
            sb.table("investors")
            .select("id")
            .eq("profile_id", user.id)
            .maybe_single()
            .execute()
            .data
        )
        owns_tree = (
            sb.table("trees")
            .select("id")
            .eq("plot_id", str(plot_id))
            .eq("investor_id", investor["id"])
            .limit(1)
            .execute()
            .data
            if investor
            else []
        )
        if not owns_tree:
            raise HTTPException(status_code=404, detail="Plot not found")
        plot.pop("public_token", None)
    return plot


@router.post("", status_code=status.HTTP_201_CREATED)
def create_plot(
    payload: PlotCreate, user: AuthenticatedUser = Depends(require_admin)
) -> dict:
    del user
    result = (
        get_supabase().table("plots").insert(payload.model_dump(mode="json")).execute()
    )
    return result.data[0]


@router.patch("/{plot_id}")
def update_plot(
    plot_id: UUID,
    payload: PlotUpdate,
    user: AuthenticatedUser = Depends(require_admin),
) -> dict:
    sb = get_supabase()
    changes = payload.model_dump(exclude_unset=True, mode="json")
    if any(
        key in changes and changes[key] is None
        for key in ("name", "location_name", "area_sqm", "planting_date")
    ):
        raise HTTPException(
            status_code=422, detail="Required plot fields cannot be null"
        )
    result = sb.table("plots").update(changes).eq("id", str(plot_id)).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Plot not found")
    return result.data[0]


@router.delete("/{plot_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_plot(
    plot_id: UUID, user: AuthenticatedUser = Depends(require_admin)
) -> None:
    sb = get_supabase()
    existing = (
        sb.table("plots")
        .select("id")
        .eq("id", str(plot_id))
        .maybe_single()
        .execute()
        .data
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Plot not found")
    sb.table("plots").delete().eq("id", str(plot_id)).execute()
