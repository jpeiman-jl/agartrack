from fastapi import APIRouter

from app.api.v1 import (
    admin_blog,
    auth,
    dashboard,
    growth,
    insights,
    investors,
    photos,
    plots,
    public,
    qr,
    settings,
    trees,
)

router = APIRouter()
router.include_router(admin_blog.router, prefix="/admin/blog", tags=["admin-blog"])
router.include_router(auth.router, prefix="/auth", tags=["auth"])
router.include_router(dashboard.router, prefix="/dashboard", tags=["dashboard"])
router.include_router(investors.router, prefix="/investors", tags=["investors"])
router.include_router(plots.router, prefix="/plots", tags=["plots"])
router.include_router(trees.router, prefix="/trees", tags=["trees"])
router.include_router(growth.router, prefix="/growth", tags=["growth"])
router.include_router(photos.router, prefix="/photos", tags=["photos"])
router.include_router(qr.router, prefix="/qr", tags=["qr"])
router.include_router(public.router, prefix="/public", tags=["public"])
router.include_router(insights.router, prefix="/insights", tags=["insights"])
router.include_router(settings.router, prefix="/settings", tags=["settings"])
