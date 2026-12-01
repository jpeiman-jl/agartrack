from datetime import datetime, timezone
from io import BytesIO
import json
import logging
import re
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from PIL import Image, UnidentifiedImageError

from app.core.config import get_settings
from app.core.security import AuthenticatedUser, require_admin
from app.core.supabase import get_supabase
from app.schemas.models import BlogPostCreate, BlogPostUpdate, Page

router = APIRouter()
logger = logging.getLogger(__name__)
_BLOG_FIELDS = (
    "id,slug,title,excerpt,content_md,cover_image_path,tags,author_name,status,"
    "published_at,reading_time_minutes,seo_title,seo_description,created_at,updated_at"
)
_IMAGE_TYPES = {
    "image/jpeg": ("jpg", "JPEG"),
    "image/png": ("png", "PNG"),
    "image/webp": ("webp", "WEBP"),
}


def _reading_time(content: str) -> int:
    words = len(re.findall(r"\b[\w'-]+\b", content))
    return max(1, (words + 199) // 200)


def _prepare_post(post: dict) -> dict:
    post["reading_time_minutes"] = _reading_time(post["content_md"])
    if post["status"] == "published" and not post.get("published_at"):
        post["published_at"] = datetime.now(timezone.utc).isoformat()
    if post["status"] == "draft":
        post["published_at"] = None
    return post


def _revalidate_frontend(slug: str | None = None) -> bool:
    settings = get_settings()
    if not settings.blog_revalidate_url or not settings.blog_revalidate_secret:
        return False
    body = json.dumps({"slug": slug}).encode("utf-8")
    request = Request(
        settings.blog_revalidate_url,
        data=body,
        headers={
            "Authorization": f"Bearer {settings.blog_revalidate_secret}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=3) as response:
            if response.status != 200:
                logger.warning(
                    "Frontend blog revalidation returned HTTP %s", response.status
                )
                return False
            return True
    except (HTTPError, URLError, TimeoutError) as exc:
        logger.warning("Frontend blog revalidation failed: %s", exc)
        return False


@router.get("", response_model=Page)
def list_blog_posts(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: AuthenticatedUser = Depends(require_admin),
) -> dict:
    del user
    start = (page - 1) * page_size
    result = (
        get_supabase()
        .table("blog_posts")
        .select(_BLOG_FIELDS, count="exact")
        .order("updated_at", desc=True)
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
def create_blog_post(
    payload: BlogPostCreate, user: AuthenticatedUser = Depends(require_admin)
) -> dict:
    del user
    sb = get_supabase()
    duplicate = (
        sb.table("blog_posts")
        .select("id")
        .eq("slug", payload.slug)
        .maybe_single()
        .execute()
        .data
    )
    if duplicate:
        raise HTTPException(
            status_code=409, detail="A blog post already uses this slug"
        )

    post = _prepare_post(payload.model_dump(mode="json"))
    result = sb.table("blog_posts").insert(post).execute()
    saved = result.data[0]
    return {"post": saved, "cache_revalidated": _revalidate_frontend(saved["slug"])}


@router.get("/{post_id}")
def get_blog_post(
    post_id: UUID, user: AuthenticatedUser = Depends(require_admin)
) -> dict:
    del user
    post = (
        get_supabase()
        .table("blog_posts")
        .select(_BLOG_FIELDS)
        .eq("id", str(post_id))
        .maybe_single()
        .execute()
        .data
    )
    if not post:
        raise HTTPException(status_code=404, detail="Blog post not found")
    return post


@router.patch("/{post_id}")
def update_blog_post(
    post_id: UUID,
    payload: BlogPostUpdate,
    user: AuthenticatedUser = Depends(require_admin),
) -> dict:
    del user
    sb = get_supabase()
    existing = (
        sb.table("blog_posts")
        .select(_BLOG_FIELDS)
        .eq("id", str(post_id))
        .maybe_single()
        .execute()
        .data
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Blog post not found")

    changes = payload.model_dump(exclude_unset=True, mode="json")
    if "slug" in changes and changes["slug"] != existing["slug"]:
        duplicate = (
            sb.table("blog_posts")
            .select("id")
            .eq("slug", changes["slug"])
            .maybe_single()
            .execute()
            .data
        )
        if duplicate:
            raise HTTPException(
                status_code=409, detail="A blog post already uses this slug"
            )

    updated = {**existing, **changes}
    if updated["status"] == "published" and not updated.get("published_at"):
        updated["published_at"] = datetime.now(timezone.utc).isoformat()
    if updated["status"] == "draft":
        updated["published_at"] = None
    if "content_md" in changes:
        updated["reading_time_minutes"] = _reading_time(updated["content_md"])
    result = sb.table("blog_posts").update(updated).eq("id", str(post_id)).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Blog post not found")
    saved = result.data[0]
    return {"post": saved, "cache_revalidated": _revalidate_frontend(saved["slug"])}


@router.delete("/{post_id}")
def delete_blog_post(
    post_id: UUID, user: AuthenticatedUser = Depends(require_admin)
) -> dict[str, bool]:
    del user
    sb = get_supabase()
    existing = (
        sb.table("blog_posts")
        .select("slug")
        .eq("id", str(post_id))
        .maybe_single()
        .execute()
        .data
    )
    if not existing:
        raise HTTPException(status_code=404, detail="Blog post not found")
    result = sb.table("blog_posts").delete().eq("id", str(post_id)).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Blog post not found")
    return {"cache_revalidated": _revalidate_frontend(existing["slug"])}


@router.post("/covers", status_code=status.HTTP_201_CREATED)
async def upload_blog_cover(
    file: UploadFile = File(...),
    user: AuthenticatedUser = Depends(require_admin),
) -> dict[str, str]:
    del user
    image_type = _IMAGE_TYPES.get(file.content_type or "")
    if image_type is None:
        raise HTTPException(status_code=415, detail="Cover must be JPEG, PNG, or WebP")

    max_size = min(get_settings().max_upload_size_mb, 5) * 1024 * 1024
    content = await file.read(max_size + 1)
    if not content or len(content) > max_size:
        raise HTTPException(
            status_code=413, detail="Cover exceeds the 5 MB upload limit"
        )

    extension, expected_format = image_type
    try:
        image = Image.open(BytesIO(content))
        image.verify()
        image = Image.open(BytesIO(content))
        if image.format != expected_format:
            raise HTTPException(
                status_code=415, detail="Image contents do not match the declared type"
            )
        if image.width * image.height > 40_000_000:
            raise HTTPException(
                status_code=413, detail="Image dimensions exceed the processing limit"
            )
        image.thumbnail((1800, 1200), Image.Resampling.LANCZOS)
        if expected_format == "JPEG" and image.mode not in ("RGB", "L"):
            image = image.convert("RGB")
        elif expected_format in {"PNG", "WEBP"} and image.mode not in (
            "RGB",
            "RGBA",
            "L",
            "LA",
        ):
            image = image.convert("RGBA")
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(
            status_code=422, detail="Uploaded file is not a valid image"
        ) from exc

    optimized = BytesIO()
    image.save(optimized, format=expected_format, optimize=True)
    path = f"{datetime.now(timezone.utc):%Y/%m}/{uuid4()}.{extension}"
    bucket = get_supabase().storage.from_("blog-covers")
    bucket.upload(
        path,
        optimized.getvalue(),
        {"content-type": file.content_type, "upsert": "false"},
    )
    return {"cover_image_path": path, "cover_image_url": bucket.get_public_url(path)}
