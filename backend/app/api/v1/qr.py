from datetime import datetime
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response

from app.core.config import get_settings
from app.core.security import AuthenticatedUser, require_admin
from app.core.supabase import get_supabase
from app.schemas.models import Page
from app.services.qr import create_qr

router = APIRouter()


@router.get("/scans", response_model=Page)
def list_qr_scans(
    tree_id: UUID | None = None,
    plot_id: UUID | None = None,
    since: datetime | None = None,
    until: datetime | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    user: AuthenticatedUser = Depends(require_admin),
) -> dict:
    del user
    if tree_id and plot_id:
        raise HTTPException(
            status_code=422, detail="Filter by either tree_id or plot_id, not both"
        )
    start = (page - 1) * page_size
    query = get_supabase().table("qr_scans").select("*", count="exact")
    if tree_id:
        query = query.eq("tree_id", str(tree_id))
    if plot_id:
        query = query.eq("plot_id", str(plot_id))
    if since:
        query = query.gte("scanned_at", since.isoformat())
    if until:
        query = query.lte("scanned_at", until.isoformat())
    result = (
        query.order("scanned_at", desc=True)
        .range(start, start + page_size - 1)
        .execute()
    )
    return {
        "items": result.data or [],
        "total": result.count or 0,
        "page": page,
        "page_size": page_size,
    }


@router.get("/tree/{tree_id}")
def tree_qr(
    tree_id: UUID,
    format: str = Query(default="png", pattern="^(png|svg)$"),
    user: AuthenticatedUser = Depends(require_admin),
) -> Response:
    del user
    tree = (
        get_supabase()
        .table("trees")
        .select("public_token")
        .eq("id", str(tree_id))
        .maybe_single()
        .execute()
        .data
    )
    if not tree:
        raise HTTPException(status_code=404, detail="Tree not found")
    url = f"{get_settings().frontend_url.rstrip('/')}/t/{tree['public_token']}"
    content, media_type = create_qr(url, format)
    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="tree-{tree_id}.{format}"'
        },
    )


@router.get("/plot/{plot_id}")
def plot_qr(
    plot_id: UUID,
    format: str = Query(default="png", pattern="^(png|svg)$"),
    user: AuthenticatedUser = Depends(require_admin),
) -> Response:
    del user
    plot = (
        get_supabase()
        .table("plots")
        .select("public_token")
        .eq("id", str(plot_id))
        .maybe_single()
        .execute()
        .data
    )
    if not plot:
        raise HTTPException(status_code=404, detail="Plot not found")
    url = f"{get_settings().frontend_url.rstrip('/')}/t/{plot['public_token']}"
    content, media_type = create_qr(url, format)
    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="plot-{plot_id}.{format}"'
        },
    )


@router.post("/tree/{tree_id}/regenerate")
def regenerate_tree_token(
    tree_id: UUID, user: AuthenticatedUser = Depends(require_admin)
) -> dict:
    del user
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


@router.post("/plot/{plot_id}/regenerate")
def regenerate_plot_token(
    plot_id: UUID, user: AuthenticatedUser = Depends(require_admin)
) -> dict:
    del user
    token = str(uuid4())
    result = (
        get_supabase()
        .table("plots")
        .update({"public_token": token})
        .eq("id", str(plot_id))
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Plot not found")
    return {"public_token": token}
