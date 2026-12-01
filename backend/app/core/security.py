import logging
import time
from dataclasses import dataclass
from functools import lru_cache
from typing import Annotated, Literal

import jwt
from fastapi import Depends, Header, HTTPException, status
from jwt import InvalidTokenError, PyJWKClient, PyJWKClientConnectionError

from app.core.config import get_settings
from app.core.supabase import execute_with_retry, get_supabase

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class AuthenticatedUser:
    id: str
    role: Literal["admin", "investor"]


@lru_cache(maxsize=4)
def _jwks_client(supabase_url: str) -> PyJWKClient:
    """Cache Supabase's signing-key client for efficient ES256 verification."""
    issuer = f"{supabase_url.rstrip('/')}/auth/v1"
    return PyJWKClient(f"{issuer}/.well-known/jwks.json")


def _bearer_token(authorization: str | None) -> str:
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required"
        )
    scheme, separator, token = authorization.partition(" ")
    if not separator or scheme.lower() != "bearer" or not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authorization header",
        )
    return token


def get_current_user(
    authorization: Annotated[str | None, Header()] = None
) -> AuthenticatedUser:
    token = _bearer_token(authorization)
    settings = get_settings()
    try:
        algorithm = jwt.get_unverified_header(token).get("alg")
        if algorithm == "ES256":
            key_client = _jwks_client(settings.supabase_url)
            try:
                signing_key = key_client.get_signing_key_from_jwt(token)
            except PyJWKClientConnectionError:
                logger.warning("Transient Supabase signing-key fetch failure; retrying")
                time.sleep(0.15)
                signing_key = key_client.get_signing_key_from_jwt(token)
            verification_key = signing_key.key
        elif algorithm == "HS256":
            verification_key = settings.supabase_jwt_secret
        else:
            raise InvalidTokenError("Unsupported access token algorithm")

        claims = jwt.decode(
            token,
            verification_key,
            algorithms=[algorithm],
            audience="authenticated",
            issuer=f"{settings.supabase_url.rstrip('/')}/auth/v1",
            options={"require": ["exp", "sub"]},
        )
    except PyJWKClientConnectionError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to verify access token signing key",
        ) from exc
    except InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token",
        ) from exc

    user_id = claims.get("sub")
    if not isinstance(user_id, str):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token subject"
        )
    try:
        response = execute_with_retry(
            lambda: (
                get_supabase()
                .table("profiles")
                .select("id,role")
                .eq("id", user_id)
                .maybe_single()
                .execute()
            ),
            "profile lookup",
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to verify user profile",
        ) from exc
    profile = response.data
    if not profile or profile.get("role") not in {"admin", "investor"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User profile is not authorized",
        )
    return AuthenticatedUser(id=user_id, role=profile["role"])


def require_admin(
    user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> AuthenticatedUser:
    if user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Admin role required"
        )
    return user


def require_investor(
    user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> AuthenticatedUser:
    if user.role != "investor":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Investor role required"
        )
    return user
