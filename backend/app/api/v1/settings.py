from fastapi import APIRouter, Depends, HTTPException

from app.core.security import AuthenticatedUser, get_current_user, require_admin
from app.core.supabase import get_supabase
from app.schemas.models import SettingUpdate

router = APIRouter()


@router.get("")
def list_settings(user: AuthenticatedUser = Depends(get_current_user)) -> list[dict]:
    del user
    return (
        get_supabase()
        .table("settings")
        .select("key,value,updated_at")
        .order("key")
        .execute()
        .data
        or []
    )


@router.put("/{key}")
def update_setting(
    key: str, payload: SettingUpdate, user: AuthenticatedUser = Depends(require_admin)
) -> dict:
    response = (
        get_supabase()
        .table("settings")
        .upsert({"key": key, "value": payload.value, "updated_by": user.id})
        .execute()
    )
    if not response.data:
        raise HTTPException(status_code=500, detail="Setting was not saved")
    return response.data[0]
