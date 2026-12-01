from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.security import AuthenticatedUser, get_current_user, require_admin
from app.core.supabase import get_supabase
from app.schemas.models import BulkGrowthCreate, GrowthCreate, GrowthUpdate, Page
from app.services.data import investor_record_id

router = APIRouter()


def _assert_tree_access(tree_id: str, user: AuthenticatedUser) -> dict:
    tree = (
        get_supabase()
        .table("trees")
        .select("id,investor_id")
        .eq("id", tree_id)
        .maybe_single()
        .execute()
        .data
    )
    if not tree:
        raise HTTPException(status_code=404, detail="Tree not found")
    if user.role != "admin" and tree["investor_id"] != investor_record_id(user.id):
        raise HTTPException(status_code=404, detail="Tree not found")
    return tree


@router.get("", response_model=Page)
def list_growth_records(
    tree_id: UUID | None = None,
    since: date | None = None,
    until: date | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict:
    sb = get_supabase()
    start = (page - 1) * page_size
    query = sb.table("growth_records").select("*", count="exact")
    if tree_id:
        _assert_tree_access(str(tree_id), user)
        query = query.eq("tree_id", str(tree_id))
    elif user.role == "investor":
        tree_rows = (
            sb.table("trees")
            .select("id")
            .eq("investor_id", investor_record_id(user.id))
            .execute()
            .data
            or []
        )
        tree_ids = [tree["id"] for tree in tree_rows]
        if not tree_ids:
            return {"items": [], "total": 0, "page": page, "page_size": page_size}
        query = query.in_("tree_id", tree_ids)
    if since:
        query = query.gte("measured_at", since.isoformat())
    if until:
        query = query.lte("measured_at", until.isoformat())
    result = (
        query.order("measured_at", desc=True)
        .range(start, start + page_size - 1)
        .execute()
    )
    return {
        "items": result.data or [],
        "total": result.count or 0,
        "page": page,
        "page_size": page_size,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_growth_record(
    payload: GrowthCreate, user: AuthenticatedUser = Depends(require_admin)
) -> dict:
    body = payload.model_dump(mode="json")
    body["created_by"] = user.id
    response = get_supabase().table("growth_records").insert(body).execute()
    return response.data[0]


@router.post("/bulk", status_code=status.HTTP_201_CREATED)
def bulk_create_growth_records(
    payload: BulkGrowthCreate, user: AuthenticatedUser = Depends(require_admin)
) -> dict:
    sb = get_supabase()
    selected = (
        sb.table("trees")
        .select("id,plot_id")
        .in_("id", [str(tree_id) for tree_id in payload.tree_ids])
        .execute()
        .data
        or []
    )
    if len(selected) != len(set(payload.tree_ids)) or any(
        row["plot_id"] != str(payload.plot_id) for row in selected
    ):
        raise HTTPException(
            status_code=422,
            detail="All selected trees must exist in the requested plot",
        )
    fields = payload.model_dump(exclude={"plot_id", "tree_ids"}, mode="json")
    records = [
        {**fields, "tree_id": tree["id"], "created_by": user.id} for tree in selected
    ]
    response = sb.table("growth_records").insert(records).execute()
    return {"items": response.data or [], "total": len(response.data or [])}


@router.patch("/{record_id}")
def update_growth_record(
    record_id: UUID,
    payload: GrowthUpdate,
    user: AuthenticatedUser = Depends(require_admin),
) -> dict:
    sb = get_supabase()
    previous = (
        sb.table("growth_records")
        .select("*")
        .eq("id", str(record_id))
        .maybe_single()
        .execute()
        .data
    )
    if not previous:
        raise HTTPException(status_code=404, detail="Growth record not found")
    changes = payload.model_dump(exclude_unset=True, mode="json")
    non_nullable = {
        "measured_at",
        "height_cm",
        "diameter_cm",
        "health_status",
        "inoculation_status",
    }
    if any(key in changes and changes[key] is None for key in non_nullable):
        raise HTTPException(
            status_code=422, detail="Required growth fields cannot be null"
        )
    updated = {**previous, **changes}
    if updated["inoculation_status"] == "inoculated" and not updated.get(
        "inoculation_date"
    ):
        raise HTTPException(status_code=422, detail="Inoculation date is required")
    if updated["inoculation_status"] == "not_inoculated" and updated.get(
        "inoculation_date"
    ):
        raise HTTPException(status_code=422, detail="Inoculation date must be empty")
    response = (
        sb.table("growth_records").update(changes).eq("id", str(record_id)).execute()
    )
    if not response.data:
        raise HTTPException(status_code=404, detail="Growth record not found")
    sb.table("growth_record_revisions").insert(
        {
            "record_id": str(record_id),
            "tree_id": previous["tree_id"],
            "action": "update",
            "previous_values": previous,
            "changed_by": user.id,
        }
    ).execute()
    return response.data[0]


@router.delete("/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_growth_record(
    record_id: UUID, user: AuthenticatedUser = Depends(require_admin)
) -> None:
    sb = get_supabase()
    previous = (
        sb.table("growth_records")
        .select("*")
        .eq("id", str(record_id))
        .maybe_single()
        .execute()
        .data
    )
    if not previous:
        raise HTTPException(status_code=404, detail="Growth record not found")
    photos = (
        sb.table("growth_photos")
        .select("storage_path")
        .eq("record_id", str(record_id))
        .execute()
        .data
        or []
    )
    sb.table("growth_record_revisions").insert(
        {
            "record_id": str(record_id),
            "tree_id": previous["tree_id"],
            "action": "delete",
            "previous_values": previous,
            "changed_by": user.id,
        }
    ).execute()
    (sb.table("growth_records").delete().eq("id", str(record_id)).execute())
    paths = [
        path
        for photo in photos
        for path in (photo["storage_path"], f'{photo["storage_path"]}.thumb.webp')
    ]
    if paths:
        sb.storage.from_("growth-photos").remove(paths)
