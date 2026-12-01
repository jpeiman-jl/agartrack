from fastapi import APIRouter, Depends, HTTPException

from app.core.security import AuthenticatedUser, get_current_user, require_investor
from app.core.supabase import get_supabase

router = APIRouter()


@router.get("/me")
def me(user: AuthenticatedUser = Depends(get_current_user)) -> dict:
    response = (
        get_supabase()
        .table("profiles")
        .select("id,full_name,role,phone,created_at")
        .eq("id", user.id)
        .single()
        .execute()
    )
    return response.data


@router.get("/me/investment")
def my_investment(
    user: AuthenticatedUser = Depends(require_investor),
) -> dict:
    response = (
        get_supabase()
        .table("investors")
        .select("id,investment_amount,investment_date,notes,created_at")
        .eq("profile_id", user.id)
        .maybe_single()
        .execute()
    )
    if not response.data:
        raise HTTPException(status_code=404, detail="Investor record not found")
    return response.data
