from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import jwt
from cryptography.hazmat.primitives.asymmetric import ec

from app.core import security


class ProfileQuery:
    def select(self, fields: str) -> "ProfileQuery":
        assert fields == "id,role"
        return self

    def eq(self, field: str, value: str) -> "ProfileQuery":
        assert field == "id"
        assert value == "profile-id"
        return self

    def maybe_single(self) -> "ProfileQuery":
        return self

    def execute(self) -> SimpleNamespace:
        return SimpleNamespace(data={"id": "profile-id", "role": "admin"})


class SupabaseStub:
    def table(self, table: str) -> ProfileQuery:
        assert table == "profiles"
        return ProfileQuery()


class JwksStub:
    def __init__(self, public_key: ec.EllipticCurvePublicKey) -> None:
        self.public_key = public_key

    def get_signing_key_from_jwt(self, token: str) -> SimpleNamespace:
        assert token
        return SimpleNamespace(key=self.public_key)


def test_current_user_accepts_supabase_es256_access_token(monkeypatch) -> None:
    supabase_url = "https://example.supabase.co"
    private_key = ec.generate_private_key(ec.SECP256R1())
    token = jwt.encode(
        {
            "sub": "profile-id",
            "aud": "authenticated",
            "iss": f"{supabase_url}/auth/v1",
            "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
        },
        private_key,
        algorithm="ES256",
        headers={"kid": "test-key"},
    )
    monkeypatch.setattr(
        security,
        "get_settings",
        lambda: SimpleNamespace(
            supabase_url=supabase_url, supabase_jwt_secret="unused"
        ),
    )
    monkeypatch.setattr(
        security, "_jwks_client", lambda _: JwksStub(private_key.public_key())
    )
    monkeypatch.setattr(security, "get_supabase", lambda: SupabaseStub())

    user = security.get_current_user(f"Bearer {token}")

    assert user.id == "profile-id"
    assert user.role == "admin"
