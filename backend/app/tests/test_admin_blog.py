from types import SimpleNamespace
from urllib.request import Request

from app.api.v1 import admin_blog


def test_revalidate_frontend_authenticates_with_configured_secret(monkeypatch) -> None:
    settings = SimpleNamespace(
        blog_revalidate_url="http://frontend:3000/api/revalidate",
        blog_revalidate_secret="test-revalidation-secret",
    )
    captured: list[Request] = []

    class Response:
        status = 200

        def __enter__(self) -> "Response":
            return self

        def __exit__(self, *args: object) -> None:
            return None

    def fake_urlopen(request: Request, timeout: int) -> Response:
        captured.append(request)
        assert timeout == 3
        return Response()

    monkeypatch.setattr(admin_blog, "get_settings", lambda: settings)
    monkeypatch.setattr(admin_blog, "urlopen", fake_urlopen)

    assert admin_blog._revalidate_frontend("field-notes") is True
    request = captured[0]
    assert request.get_header("Authorization") == "Bearer test-revalidation-secret"


def test_revalidate_frontend_is_skipped_when_not_configured(monkeypatch) -> None:
    settings = SimpleNamespace(blog_revalidate_url="", blog_revalidate_secret="")
    monkeypatch.setattr(admin_blog, "get_settings", lambda: settings)

    assert admin_blog._revalidate_frontend() is False
