import os

os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")
os.environ.setdefault("SUPABASE_ANON_KEY", "anon-test")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "service-test")
os.environ.setdefault("SUPABASE_JWT_SECRET", "test-secret")
os.environ.setdefault("FRONTEND_URL", "http://localhost:3000")

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_openapi_is_available() -> None:
    response = client.get("/openapi.json")
    assert response.status_code == 200
    assert "/api/v1/public/{token}" in response.json()["paths"]


def test_invalid_public_token_has_consistent_validation_error() -> None:
    response = client.get("/api/v1/public/not-a-uuid")
    assert response.status_code == 422
    assert response.json()["detail"] == "Request validation failed"
    assert response.json()["errors"]


def test_growth_endpoint_rejects_unauthenticated_request() -> None:
    response = client.post(
        "/api/v1/growth",
        headers={"Authorization": "Bearer invalid"},
        json={
            "tree_id": "b1000000-0000-4000-8000-000000000001",
            "measured_at": "2025-01-01",
            "height_cm": 0,
            "diameter_cm": 1,
            "health_status": "good",
        },
    )
    assert response.status_code == 401
