from collections import OrderedDict
from copy import deepcopy
import logging
import re
from threading import RLock
from time import monotonic
from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Header, HTTPException, Request, Response
from fastapi import Query

from app.core.config import get_settings
from app.core.supabase import get_supabase
from app.schemas.models import ContactCreate
from app.services.insights import build_suggestions
from app.services.rate_limit import limiter

router = APIRouter()
logger = logging.getLogger(__name__)
_PUBLIC_CACHE_TTL_SECONDS = 30
_PUBLIC_CACHE_MAX_ENTRIES = 256
_PUBLIC_STATS_CACHE_TTL_SECONDS = 300
_public_cache: OrderedDict[str, tuple[float, dict]] = OrderedDict()
_public_cache_lock = RLock()
_public_stats_cache: tuple[float, dict[str, int]] | None = None
_public_stats_cache_lock = RLock()


def _benchmarks() -> dict:
    response = (
        get_supabase()
        .table("settings")
        .select("value")
        .eq("key", "growth_benchmarks")
        .maybe_single()
        .execute()
        .data
    )
    return response["value"] if response else {}


def _record_qr_scan(scan: dict) -> None:
    try:
        get_supabase().table("qr_scans").insert(scan).execute()
    except Exception:
        logger.exception("Could not record public QR scan")


def _cached_public_record(token: str) -> dict | None:
    with _public_cache_lock:
        cached = _public_cache.get(token)
        if cached is None:
            return None
        expires_at, record = cached
        if expires_at <= monotonic():
            del _public_cache[token]
            return None
        _public_cache.move_to_end(token)
        return deepcopy(record)


def _cache_public_record(token: str, record: dict) -> None:
    with _public_cache_lock:
        _public_cache[token] = (
            monotonic() + _PUBLIC_CACHE_TTL_SECONDS,
            deepcopy(record),
        )
        _public_cache.move_to_end(token)
        while len(_public_cache) > _PUBLIC_CACHE_MAX_ENTRIES:
            _public_cache.popitem(last=False)


def _queue_qr_scan(
    background_tasks: BackgroundTasks, record: dict, user_agent: str | None
) -> None:
    scan = {"user_agent": (user_agent or "")[:500]}
    if record.get("type") == "plot":
        scan["plot_id"] = record["id"]
    else:
        scan["tree_id"] = record["id"]
    background_tasks.add_task(_record_qr_scan, scan)


def _cached_public_stats() -> dict[str, int] | None:
    with _public_stats_cache_lock:
        if _public_stats_cache is None:
            return None
        expires_at, stats = _public_stats_cache
        if expires_at <= monotonic():
            return None
        return stats.copy()


def _cache_public_stats(stats: dict[str, int]) -> None:
    global _public_stats_cache
    with _public_stats_cache_lock:
        _public_stats_cache = (
            monotonic() + _PUBLIC_STATS_CACHE_TTL_SECONDS,
            stats.copy(),
        )


@router.post("/contact", status_code=202)
@limiter.limit("5/minute")
def public_contact(request: Request, contact: ContactCreate) -> dict[str, str]:
    if contact.website:
        return {"status": "received"}

    get_supabase().table("contact_messages").insert(
        {
            "name": contact.name,
            "email": contact.email,
            "message": contact.message,
        }
    ).execute()
    return {"status": "received"}


@router.get("/stats")
@limiter.limit(get_settings().rate_limit_public)
def public_stats(request: Request, response: Response) -> dict[str, int]:
    cached = _cached_public_stats()
    if cached is not None:
        response.headers["Cache-Control"] = "public, max-age=60, s-maxage=300"
        return cached

    sb = get_supabase()
    stats = {
        "trees_monitored": 0,
        "plots": 0,
        "investors": 0,
        "photos_recorded": 0,
    }
    for key, table in (
        ("trees_monitored", "trees"),
        ("plots", "plots"),
        ("investors", "investors"),
        ("photos_recorded", "growth_photos"),
    ):
        result = sb.table(table).select("id", count="exact", head=True).execute()
        stats[key] = result.count or 0

    _cache_public_stats(stats)
    response.headers["Cache-Control"] = "public, max-age=60, s-maxage=300"
    return stats


@router.get("/blog")
@limiter.limit(get_settings().rate_limit_public)
def public_blog_posts(
    request: Request,
    response: Response,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=9, ge=1, le=30),
    tag: str | None = Query(default=None, max_length=40),
    search: str | None = Query(default=None, max_length=120),
) -> dict:
    sb = get_supabase()
    query = (
        sb.table("blog_posts")
        .select(
            "id,slug,title,excerpt,cover_image_path,tags,author_name,published_at,reading_time_minutes,seo_title,seo_description",
            count="exact",
        )
        .eq("status", "published")
    )
    if tag:
        query = query.contains("tags", [tag.strip()[:40]])
    if search:
        term = re.sub(r"[^a-zA-Z0-9\s'-]", " ", search).strip()[:80]
        if term:
            query = query.or_(f"title.ilike.%{term}%,excerpt.ilike.%{term}%")
    start = (page - 1) * page_size
    result = (
        query.order("published_at", desc=True)
        .range(start, start + page_size - 1)
        .execute()
    )
    items = result.data or []
    for post in items:
        path = post.get("cover_image_path")
        post["cover_image_url"] = (
            path
            if path and path.startswith("/")
            else sb.storage.from_("blog-covers").get_public_url(path) if path else None
        )
    tags_result = (
        sb.table("blog_posts").select("tags").eq("status", "published").execute()
    )
    available_tags = sorted(
        {
            value
            for row in tags_result.data or []
            for value in row.get("tags", [])
            if isinstance(value, str) and value
        },
        key=str.casefold,
    )
    response.headers["Cache-Control"] = "public, max-age=60, s-maxage=300"
    return {
        "items": items,
        "total": result.count or 0,
        "page": page,
        "page_size": page_size,
        "available_tags": available_tags,
    }


@router.get("/blog/{slug}")
@limiter.limit(get_settings().rate_limit_public)
def public_blog_post(slug: str, request: Request, response: Response) -> dict:
    sb = get_supabase()
    post = (
        sb.table("blog_posts")
        .select(
            "id,slug,title,excerpt,content_md,cover_image_path,tags,author_name,published_at,reading_time_minutes,seo_title,seo_description"
        )
        .eq("slug", slug)
        .eq("status", "published")
        .maybe_single()
        .execute()
        .data
    )
    if not post:
        raise HTTPException(status_code=404, detail="Blog post not found")
    path = post.get("cover_image_path")
    post["cover_image_url"] = (
        path
        if path and path.startswith("/")
        else sb.storage.from_("blog-covers").get_public_url(path) if path else None
    )
    response.headers["Cache-Control"] = "public, max-age=60, s-maxage=300"
    return post


@router.get("/{token}")
@limiter.limit(get_settings().rate_limit_public)
def public_record(
    request: Request,
    background_tasks: BackgroundTasks,
    token: UUID,
    user_agent: Annotated[str | None, Header(alias="User-Agent")] = None,
) -> dict:
    token_value = str(token)
    cached = _cached_public_record(token_value)
    if cached is not None:
        _queue_qr_scan(background_tasks, cached, user_agent)
        return cached

    sb = get_supabase()
    tree_response = (
        sb.table("trees")
        .select("id,code,plot_id,species,planting_date,status")
        .eq("public_token", token_value)
        .maybe_single()
        .execute()
    )
    tree = tree_response.data if tree_response else None
    if tree:
        plot = (
            sb.table("plots")
            .select("id,name,location_name")
            .eq("id", tree["plot_id"])
            .maybe_single()
            .execute()
            .data
        )
        records = (
            sb.table("growth_records")
            .select(
                "id,tree_id,measured_at,height_cm,diameter_cm,health_status,inoculation_status,inoculation_date"
            )
            .eq("tree_id", tree["id"])
            .order("measured_at", desc=True)
            .execute()
            .data
            or []
        )
        benchmarks = _benchmarks()

        photos = (
            sb.table("growth_photos")
            .select("id,record_id,storage_path,caption,taken_at")
            .eq("tree_id", tree["id"])
            .order("taken_at", desc=True)
            .execute()
            .data
            or []
        )
        photo_paths = [f'{photo["storage_path"]}.thumb.webp' for photo in photos]
        if photo_paths:
            signed_photos = sb.storage.from_("growth-photos").create_signed_urls(
                photo_paths, 3600
            )
            failed_signatures = sum(bool(item["error"]) for item in signed_photos)
            if failed_signatures:
                logger.warning(
                    "Could not sign %s public tree photo URLs", failed_signatures
                )
            signed_by_path = {
                item["path"]: item["signedURL"]
                for item in signed_photos
                if not item["error"]
            }
        else:
            signed_by_path = {}
        photos_by_record: dict[str, list[dict]] = {}
        for photo in photos:
            photo["signed_url"] = signed_by_path.get(
                f'{photo["storage_path"]}.thumb.webp'
            )
            photos_by_record.setdefault(photo["record_id"], []).append(
                {
                    "id": photo["id"],
                    "caption": photo.get("caption"),
                    "taken_at": photo.get("taken_at"),
                    "signed_url": photo["signed_url"],
                }
            )
        for record in records:
            record["photos"] = photos_by_record.get(record["id"], [])
        tree["plot"] = plot
        tree["age_years"] = max(
            0,
            (date.today() - date.fromisoformat(str(tree["planting_date"])[:10])).days
            / 365.25,
        )
        tree["growth_records"] = records
        tree["latest_record"] = records[0] if records else None
        tree["suggestions"] = build_suggestions(tree, records, benchmarks)
        _cache_public_record(token_value, tree)
        _queue_qr_scan(background_tasks, tree, user_agent)
        return tree

    plot_response = (
        sb.table("plots")
        .select("id,name,location_name,area_sqm,planting_date")
        .eq("public_token", token_value)
        .maybe_single()
        .execute()
    )
    plot = plot_response.data if plot_response else None
    if not plot:
        raise HTTPException(status_code=404, detail="Public record not found")
    trees = (
        sb.table("trees")
        .select("id,code,species,planting_date,status")
        .eq("plot_id", plot["id"])
        .order("code")
        .execute()
        .data
        or []
    )
    latest_records = []
    tree_ids = [tree_row["id"] for tree_row in trees]
    start = 0
    while tree_ids:
        batch = (
            sb.table("growth_records")
            .select("tree_id,measured_at,height_cm,diameter_cm,health_status")
            .in_("tree_id", tree_ids)
            .order("measured_at", desc=True)
            .range(start, start + 499)
            .execute()
            .data
            or []
        )
        latest_records.extend(batch)
        if len(batch) < 500:
            break
        start += 500
    latest_by_tree: dict[str, dict] = {}
    for record in latest_records:
        latest_by_tree.setdefault(record["tree_id"], record)
    for tree_row in trees:
        tree_row["latest_record"] = latest_by_tree.get(tree_row["id"])
    plot["age_years"] = max(
        0,
        (date.today() - date.fromisoformat(str(plot["planting_date"])[:10])).days
        / 365.25,
    )
    result = {"type": "plot", **plot, "trees": trees}
    _cache_public_record(token_value, result)
    _queue_qr_scan(background_tasks, result, user_agent)
    return result
