from fastapi import APIRouter, Depends

from app.api.deps import require_same_origin
from app.api.v1 import admin, public

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(public.router, dependencies=[Depends(require_same_origin)])
api_router.include_router(admin.router, prefix="/admin", tags=["admin"], dependencies=[Depends(require_same_origin)])
