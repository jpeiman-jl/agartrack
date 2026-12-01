import csv
from io import StringIO
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from app.core.security import AuthenticatedUser, get_current_user, require_admin
from app.core.supabase import execute_with_retry, get_supabase
from app.schemas.models import Page, TreeCreate, TreeUpdate
from app.services.data import (
    investor_record_id,
    tree_with_details,
    trees_with_list_details,
)
from app.services.insights import build_suggestions

router = APIRouter()


def _tree_for_user(sb, tree_id: UUID, user: AuthenticatedUser, columns: str) -> dict:
    query = sb.table("trees").select(columns)
    if user.role == "investor":
        query = (
            sb.table("trees")
            .select(f"{columns},investor:investors!inner(profile_id)")
            .eq("investor.profile_id", user.id)
        )
    tree = query.eq("id", str(tree_id)).maybe_single().execute().data
    if not tree:
        raise HTTPException(status_code=404, detail="Tree not found")
    tree.pop("investor", None)
    return tree


@router.get("", response_model=Page)
@router.get("/mine", response_model=Page)
def list_trees(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    plot_id: UUID | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict:
    sb = get_supabase()
    start = (page - 1) * page_size
    query = sb.table("trees").select("*", count="exact")
    if user.role == "investor":
        query = query.eq("investor_id", investor_record_id(user.id))
    if plot_id:
        query = query.eq("plot_id", str(plot_id))
    if status_filter:
        query = query.eq("status", status_filter)
    result = query.order("code").range(start, start + page_size - 1).execute()
    data = result.data or []
    items = trees_with_list_details(data)
    for tree in items:
        tree["public_token"] = tree["public_token"] if user.role == "admin" else None
    return {
        "items": items,
        "total": result.count or 0,
        "page": page,
        "page_size": page_size,
    }


@router.get("/export.csv")
def export_trees_csv(user: AuthenticatedUser = Depends(require_admin)) -> Response:
    del user
    sb = get_supabase()
    trees = sb.table("trees").select("*").order("code").execute().data or []
    output = StringIO()
    writer = csv.writer(output)
    writer.writerow(
        ["code", "species", "plot_id", "investor_id", "planting_date", "status"]
    )
    for tree in trees:
        writer.writerow(
            [
                tree.get(key, "")
                for key in (
                    "code",
                    "species",
                    "plot_id",
                    "investor_id",
                    "planting_date",
                    "status",
                )
            ]
        )
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="agartrack-trees.csv"'},
    )


@router.post("", status_code=status.HTTP_201_CREATED)
def create_tree(
    payload: TreeCreate, user: AuthenticatedUser = Depends(require_admin)
) -> dict:
    del user
    sb = get_supabase()
    result = sb.table("trees").insert(payload.model_dump(mode="json")).execute()
    return tree_with_details(result.data[0])


@router.get("/{tree_id}")
def get_tree(
    tree_id: UUID,
    include_records: bool = True,
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict:
    sb = get_supabase()
    tree = _tree_for_user(
        sb,
        tree_id,
        user,
        "*,plot:plots(id,name,location_name,area_sqm,planting_date)",
    )
    detailed = tree_with_details(tree, include_records=include_records)
    if include_records:
        settings = (
            sb.table("settings")
            .select("value")
            .eq("key", "growth_benchmarks")
            .maybe_single()
            .execute()
            .data
        )
        detailed["suggestions"] = build_suggestions(
            tree,
            detailed["growth_records"],
            settings["value"] if settings else {},
        )
    if user.role != "admin":
        detailed["public_token"] = None
    return detailed


@router.get("/{tree_id}/history")
def get_tree_history(
    tree_id: UUID, user: AuthenticatedUser = Depends(get_current_user)
) -> list[dict]:
    sb = get_supabase()
    _tree_for_user(sb, tree_id, user, "id")

    records = execute_with_retry(
        lambda: (
            sb.table("growth_records")
            .select("*")
            .eq("tree_id", str(tree_id))
            .order("measured_at", desc=True)
            .execute()
            .data
        ),
        "tree growth history lookup",
    )
    return records or []


@router.get("/{tree_id}/photos")
def get_tree_photos(
    tree_id: UUID, user: AuthenticatedUser = Depends(get_current_user)
) -> list[dict]:
    sb = get_supabase()
    _tree_for_user(sb, tree_id, user, "id")

    photos = execute_with_retry(
        lambda: (
            sb.table("growth_photos")
            .select("*")
            .eq("tree_id", str(tree_id))
            .order("taken_at", desc=True)
            .execute()
            .data
        ),
        "tree photo history lookup",
    )
    if not photos:
        return []

    photo_paths = [f'{photo["storage_path"]}.thumb.webp' for photo in photos]
    signed_photos = execute_with_retry(
        lambda: sb.storage.from_("growth-photos").create_signed_urls(photo_paths, 3600),
        "tree photo URL signing",
    )
    signed_by_path = {
        item["path"]: item["signedURL"]
        for item in signed_photos
        if not item.get("error") and item.get("signedURL")
    }
    for photo in photos:
        photo["signed_url"] = signed_by_path.get(f'{photo["storage_path"]}.thumb.webp')
    return photos


@router.patch("/{tree_id}")
def update_tree(
    tree_id: UUID, payload: TreeUpdate, user: AuthenticatedUser = Depends(require_admin)
) -> dict:
    changes = payload.model_dump(exclude_unset=True, mode="json")
    if any(
        key in changes and changes[key] is None
        for key in ("code", "plot_id", "species", "planting_date", "status")
    ):
        raise HTTPException(
            status_code=422, detail="Required tree fields cannot be null"
        )
    result = (
        get_supabase().table("trees").update(changes).eq("id", str(tree_id)).execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Tree not found")
    return tree_with_details(result.data[0])


@router.delete("/{tree_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_tree(
    tree_id: UUID, user: AuthenticatedUser = Depends(require_admin)
) -> None:
    sb = get_supabase()
    existing = (
        sb.table("trees")
        .select("id")
        .eq("id", str(tree_id))
        .maybe_single()
        .execute()
        .data
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Tree not found")
    sb.table("trees").delete().eq("id", str(tree_id)).execute()


@router.post("/{tree_id}/token")
def regenerate_public_token(
    tree_id: UUID, user: AuthenticatedUser = Depends(require_admin)
) -> dict:
    token = str(uuid4())
    result = (
        get_supabase()
        .table("trees")
        .update({"public_token": token})
        .eq("id", str(tree_id))
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Tree not found")
    return {"public_token": token}
