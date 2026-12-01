import os
from types import SimpleNamespace

os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")
os.environ.setdefault("SUPABASE_ANON_KEY", "anon-test")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "service-test")
os.environ.setdefault("SUPABASE_JWT_SECRET", "test-secret")
os.environ.setdefault("FRONTEND_URL", "http://localhost:3000")

from fastapi.testclient import TestClient

from app.api.v1 import public
from app.main import app


class PublicQuery:
    def __init__(self, table: str, database: "PublicDatabase") -> None:
        self.table = table
        self.database = database
        self.filters: dict[str, object] = {}
        self.selected_fields: set[str] = set()
        self.inserted: dict | None = None
        self.count_mode: object = None
        self.start = 0
        self.end = 0
        self.single = False
        self.contains_filters: dict[str, list[str]] = {}
        self.search_filter = ""

    def select(self, fields: str, **options: object) -> "PublicQuery":
        self.selected_fields = set(fields.split(","))
        self.count_mode = options.get("count")
        return self

    def eq(self, field: str, value: str) -> "PublicQuery":
        self.filters[field] = value
        return self

    def in_(self, field: str, values: list[str]) -> "PublicQuery":
        self.filters[field] = values
        return self

    def order(self, field: str, desc: bool = False) -> "PublicQuery":
        assert field in {"code", "measured_at", "published_at"}
        self.database.growth_queries_are_descending = (
            self.table != "growth_records" or desc
        )
        return self

    def contains(self, field: str, values: list[str]) -> "PublicQuery":
        self.contains_filters[field] = values
        return self

    def or_(self, query: str) -> "PublicQuery":
        self.search_filter = query
        return self

    def maybe_single(self) -> "PublicQuery":
        self.single = True
        return self

    def range(self, start: int, end: int) -> "PublicQuery":
        self.start = start
        self.end = end
        return self

    def insert(self, row: dict) -> "PublicQuery":
        self.inserted = row
        return self

    def execute(self) -> SimpleNamespace | None:
        if self.table == "blog_posts":
            self.database.blog_queries.append(
                {
                    "filters": self.filters.copy(),
                    "contains": self.contains_filters.copy(),
                    "search": self.search_filter,
                }
            )
            posts = [
                {
                    field: value
                    for field, value in post.items()
                    if not self.selected_fields or field in self.selected_fields
                }
                for post in self.database.blog_posts
                if self._matches(post)
            ]
            if self.start or self.end:
                posts = posts[self.start : self.end + 1]
            if self.single:
                return SimpleNamespace(
                    data=posts[0] if posts else None, count=len(posts)
                )
            return SimpleNamespace(
                data=posts,
                count=len(
                    [post for post in self.database.blog_posts if self._matches(post)]
                ),
            )
        if self.count_mode == "exact":
            return SimpleNamespace(data=None, count=self.database.stats[self.table])
        if self.table == "trees" and "public_token" in self.filters:
            return None
        if self.table == "plots" and "public_token" in self.filters:
            return SimpleNamespace(data=self.database.plot)
        if self.table == "trees":
            return SimpleNamespace(data=self.database.trees)
        if self.table == "growth_records":
            return SimpleNamespace(
                data=self.database.growth_records[self.start : self.start + 500]
            )
        if self.table == "qr_scans":
            self.database.scan = self.inserted
            self.database.scans.append(self.inserted or {})
            return SimpleNamespace(data=[])
        if self.table == "contact_messages":
            self.database.contacts.append(self.inserted or {})
            return SimpleNamespace(data=[self.inserted])
        raise AssertionError(f"Unexpected table query: {self.table}")

    def _matches(self, post: dict) -> bool:
        matches_filters = all(
            post.get(field) == value for field, value in self.filters.items()
        ) and all(
            all(value in post.get(field, []) for value in values)
            for field, values in self.contains_filters.items()
        )
        if not matches_filters or not self.search_filter:
            return matches_filters
        term = self.search_filter.partition(".ilike.%")[2].split("%", 1)[0].lower()
        return any(
            term in str(post.get(field, "")).lower() for field in ("title", "excerpt")
        )


class PublicDatabase:
    stats = {
        "trees": 120,
        "plots": 4,
        "investors": 8,
        "growth_photos": 0,
    }
    plot = {
        "id": "plot-id",
        "name": "Demo plot",
        "location_name": "Cebu",
        "area_sqm": 1000,
        "planting_date": "2023-01-01",
    }
    trees = [
        {"id": "tree-1", "code": "DEMO-0001"},
        {"id": "tree-2", "code": "DEMO-0002"},
    ]
    growth_records = [
        {
            "tree_id": "tree-1",
            "measured_at": "2025-02-01",
            "height_cm": 150,
            "diameter_cm": 3,
            "health_status": "good",
        },
        {
            "tree_id": "tree-1",
            "measured_at": "2025-01-01",
            "height_cm": 140,
            "diameter_cm": 2.8,
            "health_status": "good",
        },
    ]
    blog_posts = [
        {
            "id": "post-1",
            "slug": "field-records",
            "title": "Field records over time",
            "excerpt": "A guide to field records.",
            "content_md": "## A clear history\n\nArticle content.",
            "cover_image_path": None,
            "tags": ["Field guide", "Technology"],
            "author_name": "AgarTrack Editorial Team",
            "status": "published",
            "published_at": "2026-01-01T00:00:00+00:00",
            "reading_time_minutes": 1,
            "seo_title": None,
            "seo_description": None,
        },
        {
            "id": "post-draft",
            "slug": "unpublished",
            "title": "Draft note",
            "excerpt": "Not public.",
            "content_md": "Draft",
            "cover_image_path": None,
            "tags": ["Draft"],
            "author_name": "Admin",
            "status": "draft",
            "published_at": None,
            "reading_time_minutes": 1,
            "seo_title": None,
            "seo_description": None,
        },
    ]

    def __init__(self) -> None:
        self.scan: dict | None = None
        self.growth_queries_are_descending = False
        self.query_count = 0
        self.scans: list[dict] = []
        self.blog_queries: list[dict] = []
        self.contacts: list[dict] = []

    def table(self, name: str) -> PublicQuery:
        if name != "qr_scans":
            self.query_count += 1
        return PublicQuery(name, self)


def test_public_plot_token_handles_missing_tree_and_batches_latest_records(
    monkeypatch,
) -> None:
    database = PublicDatabase()
    public._public_cache.clear()
    monkeypatch.setattr(public, "get_supabase", lambda: database)

    response = TestClient(app).get(
        "/api/v1/public/62a102f5-eace-43ce-b28f-d7c6aa872553",
        headers={"User-Agent": "AgarTrack test"},
    )

    assert response.status_code == 200
    result = response.json()
    assert result["type"] == "plot"
    assert result["trees"][0]["latest_record"]["measured_at"] == "2025-02-01"
    assert result["trees"][1]["latest_record"] is None
    assert database.growth_queries_are_descending
    assert database.scan == {"plot_id": "plot-id", "user_agent": "AgarTrack test"}


def test_public_record_cache_avoids_repeat_database_reads_and_logs_each_scan(
    monkeypatch,
) -> None:
    database = PublicDatabase()
    public._public_cache.clear()
    monkeypatch.setattr(public, "get_supabase", lambda: database)
    client = TestClient(app)
    path = "/api/v1/public/62a102f5-eace-43ce-b28f-d7c6aa872553"

    first = client.get(path, headers={"User-Agent": "First scan"})
    queries_after_first = database.query_count
    second = client.get(path, headers={"User-Agent": "Second scan"})

    assert first.status_code == second.status_code == 200
    assert database.query_count == queries_after_first
    assert second.json()["trees"][0]["code"] == "DEMO-0001"
    assert database.scans == [
        {"plot_id": "plot-id", "user_agent": "First scan"},
        {"plot_id": "plot-id", "user_agent": "Second scan"},
    ]


def test_public_stats_returns_aggregate_counts_and_uses_cache(monkeypatch) -> None:
    database = PublicDatabase()
    public._public_stats_cache = None
    monkeypatch.setattr(public, "get_supabase", lambda: database)
    client = TestClient(app)

    first = client.get("/api/v1/public/stats")
    queries_after_first = database.query_count
    second = client.get("/api/v1/public/stats")

    expected = {
        "trees_monitored": 120,
        "plots": 4,
        "investors": 8,
        "photos_recorded": 0,
    }
    assert first.status_code == second.status_code == 200
    assert first.json() == second.json() == expected
    assert set(first.json()) == set(expected)
    assert database.query_count == queries_after_first == 4
    assert first.headers["cache-control"] == "public, max-age=60, s-maxage=300"


def test_public_contact_stores_validated_message_without_honeypot(monkeypatch) -> None:
    database = PublicDatabase()
    monkeypatch.setattr(public, "get_supabase", lambda: database)

    response = TestClient(app).post(
        "/api/v1/public/contact",
        json={
            "name": "  Alex Grower  ",
            "email": " alex@example.org ",
            "message": "I would like to learn more about field updates.",
            "website": "",
        },
    )

    assert response.status_code == 202
    assert response.json() == {"status": "received"}
    assert database.contacts == [
        {
            "name": "Alex Grower",
            "email": "alex@example.org",
            "message": "I would like to learn more about field updates.",
        }
    ]


def test_public_contact_honeypot_and_invalid_email_are_not_stored(monkeypatch) -> None:
    database = PublicDatabase()
    monkeypatch.setattr(public, "get_supabase", lambda: database)
    client = TestClient(app)
    message = "Please send me information about the project."

    honeypot = client.post(
        "/api/v1/public/contact",
        json={
            "name": "Bot",
            "email": "bot@example.org",
            "message": message,
            "website": "https://spam.example",
        },
    )
    invalid_email = client.post(
        "/api/v1/public/contact",
        json={
            "name": "Alex",
            "email": "not-an-email",
            "message": message,
        },
    )

    assert honeypot.status_code == 202
    assert invalid_email.status_code == 422
    assert database.contacts == []


def test_public_blog_lists_published_posts_with_tags_and_cache_headers(
    monkeypatch,
) -> None:
    database = PublicDatabase()
    monkeypatch.setattr(public, "get_supabase", lambda: database)

    response = TestClient(app).get("/api/v1/public/blog?page=1&page_size=5")

    assert response.status_code == 200
    result = response.json()
    assert [post["slug"] for post in result["items"]] == ["field-records"]
    assert result["available_tags"] == ["Field guide", "Technology"]
    assert "content_md" not in result["items"][0]
    assert response.headers["cache-control"] == "public, max-age=60, s-maxage=300"


def test_public_blog_filters_by_tag_and_returns_only_published_article(
    monkeypatch,
) -> None:
    database = PublicDatabase()
    monkeypatch.setattr(public, "get_supabase", lambda: database)
    client = TestClient(app)

    listing = client.get("/api/v1/public/blog?tag=Technology&search=records")
    article = client.get("/api/v1/public/blog/field-records")
    missing = client.get("/api/v1/public/blog/unpublished")

    assert listing.status_code == 200
    assert [post["slug"] for post in listing.json()["items"]] == ["field-records"]
    assert article.status_code == 200
    assert article.json()["content_md"].startswith("## A clear history")
    assert missing.status_code == 404
    assert all(
        query["filters"].get("status") == "published" for query in database.blog_queries
    )


def test_admin_blog_routes_require_admin_authentication() -> None:
    response = TestClient(app).get("/api/v1/admin/blog")

    assert response.status_code == 401
