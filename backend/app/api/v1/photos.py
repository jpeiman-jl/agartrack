from datetime import datetime
from io import BytesIO
from uuid import UUID, uuid4

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from PIL import Image, UnidentifiedImageError

from app.core.config import get_settings
from app.core.security import AuthenticatedUser, require_admin
from app.core.supabase import get_supabase
from app.schemas.models import Page, PhotoUpdate

router = APIRouter()
ALLOWED_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}


@router.get("", response_model=Page)
def list_photos(
    tree_id: UUID | None = None,
    record_id: UUID | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    user: AuthenticatedUser = Depends(require_admin),
) -> dict:
    del user
    start = (page - 1) * page_size
    query = get_supabase().table("growth_photos").select("*", count="exact")
    if tree_id:
        query = query.eq("tree_id", str(tree_id))
    if record_id:
        query = query.eq("record_id", str(record_id))
    result = (
        query.order("taken_at", desc=True).range(start, start + page_size - 1).execute()
    )
    photos = result.data or []
    bucket = get_supabase().storage.from_("growth-photos")
    for photo in photos:
        photo["signed_url"] = bucket.create_signed_url(
            f'{photo["storage_path"]}.thumb.webp', 3600
        )["signedURL"]
    return {
        "items": photos,
        "total": result.count or 0,
        "page": page,
        "page_size": page_size,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
async def upload_photo(
    record_id: UUID = Form(...),
    tree_id: UUID = Form(...),
    file: UploadFile = File(...),
    caption: str | None = Form(default=None, max_length=500),
    taken_at: datetime | None = Form(default=None),
    user: AuthenticatedUser = Depends(require_admin),
) -> dict:
    del user
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=415, detail="Upload must be a JPEG, PNG, or WebP image"
        )
    content = await file.read(get_settings().max_upload_size_mb * 1024 * 1024 + 1)
    if not content or len(content) > get_settings().max_upload_size_mb * 1024 * 1024:
        raise HTTPException(
            status_code=413, detail="Image exceeds the configured upload limit"
        )
    try:
        image = Image.open(BytesIO(content))
        image.verify()
        image = Image.open(BytesIO(content))
        expected_format = {
            "image/jpeg": "JPEG",
            "image/png": "PNG",
            "image/webp": "WEBP",
        }[file.content_type]
        if image.format != expected_format:
            raise HTTPException(
                status_code=415,
                detail="Image contents do not match the declared content type",
            )
        if image.width * image.height > 40_000_000:
            raise HTTPException(
                status_code=413, detail="Image dimensions exceed the processing limit"
            )
        image.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
        thumb = image.copy()
        thumb.thumbnail((480, 480), Image.Resampling.LANCZOS)
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(
            status_code=422, detail="Uploaded file is not a valid image"
        ) from exc

    record = (
        get_supabase()
        .table("growth_records")
        .select("id,tree_id")
        .eq("id", str(record_id))
        .maybe_single()
        .execute()
        .data
    )
    if not record or record["tree_id"] != str(tree_id):
        raise HTTPException(
            status_code=422, detail="Photo record and tree do not match"
        )
    extension = ALLOWED_TYPES[file.content_type]
    path = f"{tree_id}/{record_id}/{uuid4()}.{extension}"
    optimized = BytesIO()
    output_format = "JPEG" if extension == "jpg" else extension.upper()
    if output_format == "JPEG" and image.mode not in ("RGB", "L"):
        image = image.convert("RGB")
        thumb = thumb.convert("RGB")
    elif output_format == "PNG" and image.mode not in ("RGB", "RGBA", "L", "LA"):
        image = image.convert("RGBA")
        thumb = thumb.convert("RGBA")
    elif output_format == "WEBP" and image.mode not in ("RGB", "RGBA", "L", "LA"):
        image = image.convert("RGBA")
        thumb = thumb.convert("RGBA")
    image.save(optimized, format=output_format, optimize=True)
    thumbnail = BytesIO()
    thumb.save(thumbnail, format="WEBP", quality=78, method=6)
    bucket = get_supabase().storage.from_("growth-photos")
    bucket.upload(
        path,
        optimized.getvalue(),
        {"content-type": file.content_type, "upsert": "false"},
    )
    bucket.upload(
        f"{path}.thumb.webp",
        thumbnail.getvalue(),
        {"content-type": "image/webp", "upsert": "false"},
    )
    result = (
        get_supabase()
        .table("growth_photos")
        .insert(
            {
                "record_id": str(record_id),
                "tree_id": str(tree_id),
                "storage_path": path,
                "caption": caption,
                "taken_at": taken_at.isoformat() if taken_at else None,
            }
        )
        .execute()
    )
    photo = result.data[0]
    photo["signed_url"] = bucket.create_signed_url(f"{path}.thumb.webp", 3600)[
        "signedURL"
    ]
    return photo


@router.patch("/{photo_id}")
def update_photo(
    photo_id: UUID,
    payload: PhotoUpdate,
    user: AuthenticatedUser = Depends(require_admin),
) -> dict:
    del user
    result = (
        get_supabase()
        .table("growth_photos")
        .update(payload.model_dump(exclude_unset=True, mode="json"))
        .eq("id", str(photo_id))
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Photo not found")
    photo = result.data[0]
    photo["signed_url"] = (
        get_supabase()
        .storage.from_("growth-photos")
        .create_signed_url(f'{photo["storage_path"]}.thumb.webp', 3600)["signedURL"]
    )
    return photo


@router.delete("/{photo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_photo(
    photo_id: UUID, user: AuthenticatedUser = Depends(require_admin)
) -> None:
    del user
    sb = get_supabase()
    photo = (
        sb.table("growth_photos")
        .select("storage_path")
        .eq("id", str(photo_id))
        .maybe_single()
        .execute()
        .data
    )
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")
    storage = sb.storage.from_("growth-photos")
    sb.table("growth_photos").delete().eq("id", str(photo_id)).execute()
    storage.remove([photo["storage_path"], f'{photo["storage_path"]}.thumb.webp'])
