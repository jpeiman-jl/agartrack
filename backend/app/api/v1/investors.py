from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.security import AuthenticatedUser, require_admin
from app.core.supabase import get_supabase
from app.schemas.models import InvestorCreate, InvestorUpdate, Page

router = APIRouter()


@router.get("", response_model=Page)
def list_investors(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    user: AuthenticatedUser = Depends(require_admin),
) -> dict:
    del user
    sb = get_supabase()
    start = (page - 1) * page_size
    result = (
        sb.table("investors")
        .select("*", count="exact")
        .order("investment_date", desc=True)
        .range(start, start + page_size - 1)
        .execute()
    )
    investor_rows = result.data or []
    profiles = {
        row["id"]: row
        for row in (
            sb.table("profiles")
            .select("id,full_name,phone")
            .in_("id", [item["profile_id"] for item in investor_rows])
            .execute()
            .data
            or []
        )
    }
    items = [{**row, **profiles.get(row["profile_id"], {})} for row in investor_rows]
    return {
        "items": items,
        "total": result.count or 0,
        "page": page,
        "page_size": page_size,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_investor(
    payload: InvestorCreate, user: AuthenticatedUser = Depends(require_admin)
) -> dict:
    del user
    sb = get_supabase()
    auth_user = sb.auth.admin.create_user(
        {"email": payload.email, "password": payload.password, "email_confirm": True}
    )
    if not auth_user.user:
        raise HTTPException(
            status_code=502, detail="Supabase Auth did not create an investor account"
        )
    profile_id = str(auth_user.user.id)
    sb.table("profiles").insert(
        {
            "id": profile_id,
            "full_name": payload.full_name,
            "role": "investor",
            "phone": payload.phone,
        }
    ).execute()
    created = (
        sb.table("investors")
        .insert(
            {
                "profile_id": profile_id,
                "investment_amount": str(payload.investment_amount),
                "investment_date": payload.investment_date.isoformat(),
                "notes": payload.notes,
            }
        )
        .execute()
    )
    return {**created.data[0], "full_name": payload.full_name, "email": payload.email}


@router.patch("/{investor_id}")
def update_investor(
    investor_id: UUID,
    payload: InvestorUpdate,
    user: AuthenticatedUser = Depends(require_admin),
) -> dict:
    del user
    sb = get_supabase()
    investor = (
        sb.table("investors")
        .select("id,profile_id")
        .eq("id", str(investor_id))
        .maybe_single()
        .execute()
        .data
    )
    if not investor:
        raise HTTPException(status_code=404, detail="Investor not found")
    changes = payload.model_dump(exclude_unset=True)
    if any(
        key in changes and changes[key] is None
        for key in ("full_name", "investment_amount", "investment_date")
    ):
        raise HTTPException(
            status_code=422, detail="Required investor fields cannot be null"
        )
    profile_changes = {}
    for key in ("full_name", "phone"):
        if key in changes:
            profile_changes[key] = changes.pop(key)
    if profile_changes:
        sb.table("profiles").update(profile_changes).eq(
            "id", investor["profile_id"]
        ).execute()
    if changes:
        sb.table("investors").update(changes).eq("id", str(investor_id)).execute()
    return (
        sb.table("investors")
        .select("*")
        .eq("id", str(investor_id))
        .single()
        .execute()
        .data
    )


@router.delete("/{investor_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_investor(
    investor_id: UUID, user: AuthenticatedUser = Depends(require_admin)
) -> None:
    del user
    sb = get_supabase()
    investor = (
        sb.table("investors")
        .select("profile_id")
        .eq("id", str(investor_id))
        .maybe_single()
        .execute()
        .data
    )
    if not investor:
        raise HTTPException(status_code=404, detail="Investor not found")
    sb.auth.admin.delete_user(investor["profile_id"])
