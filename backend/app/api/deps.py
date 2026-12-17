from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import ADMIN_COOKIE, read_token
from app.db.session import get_db
from app.models import AdminUser

__all__ = ["get_db", "current_admin", "require_admin_role", "require_same_origin"]


def require_same_origin(request: Request) -> None:
    """CSRF defence for cookie auth, on top of SameSite=Strict: browsers always send Origin on writes."""
    if request.method in {"POST", "PATCH", "PUT", "DELETE"}:
        origin = request.headers.get("origin")
        if origin and origin not in settings.origins:
            raise HTTPException(403, "bad_origin")


def current_admin(request: Request, db: Session = Depends(get_db)) -> AdminUser:
    sub = read_token(request.cookies.get(ADMIN_COOKIE, ""), "admin")
    admin = db.get(AdminUser, int(sub)) if sub and sub.isdigit() else None
    if admin is None:
        raise HTTPException(401, "unauthorized")
    return admin


def require_admin_role(admin: AdminUser = Depends(current_admin)) -> AdminUser:
    if admin.role != "admin":
        raise HTTPException(403, "forbidden")
    return admin
