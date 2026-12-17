from datetime import datetime
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import current_admin, get_db, require_admin_role
from app.core.config import settings
from app.core.ratelimit import rate_limit
from app.core.security import ADMIN_COOKIE, DUMMY_HASH, make_token, verify_password
from app.models import AdminUser, Dispute, EvidenceFile, Identifier, ModerationLog, Report
from app.schemas import DisputeAction, LoginIn, MergeIn, ReportAction
from app.services import storage
from app.services.moderation import log, merge_identifiers, recompute

router = APIRouter()


class AdminReportOut(BaseModel):
    id: int
    identifier_type: str
    identifier_value: str
    category_km: str
    category_en: str
    description: str
    amount_lost: Decimal | None
    status: str
    confirmed: bool
    reporter: str  # first 8 chars of the hash, enough to spot repeat reporters
    evidence_ids: list[int]
    created_at: datetime


class AdminDisputeOut(BaseModel):
    id: int
    identifier_id: int
    identifier_type: str
    identifier_value: str
    message: str
    contact: str
    status: str
    resolution: str | None
    created_at: datetime


# ---------- session ----------
@router.post("/login", dependencies=[Depends(rate_limit("login", 5, 60))])
def login(body: LoginIn, response: Response, db: Session = Depends(get_db)) -> dict[str, str]:
    admin = db.scalar(select(AdminUser).where(AdminUser.email == body.email.lower()))
    password_ok = verify_password(admin.password_hash if admin else DUMMY_HASH, body.password)
    if admin is None or not password_ok:
        raise HTTPException(401, "invalid_credentials")
    ttl = settings.admin_session_hours * 3600
    response.set_cookie(
        ADMIN_COOKIE,
        make_token(admin.id, "admin", ttl),
        max_age=ttl,
        httponly=True,
        secure=settings.is_prod,
        samesite="strict",
        path="/",
    )
    return {"email": admin.email, "role": admin.role}


@router.post("/logout")
def logout(response: Response) -> dict[str, bool]:
    response.delete_cookie(ADMIN_COOKIE, path="/")
    return {"ok": True}


@router.get("/me")
def me(admin: AdminUser = Depends(current_admin)) -> dict[str, str]:
    return {"email": admin.email, "role": admin.role}


# ---------- reports ----------
@router.get("/reports", response_model=list[AdminReportOut])
def list_reports(
    status: Literal["pending", "approved", "rejected"] = "pending",
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    _: AdminUser = Depends(current_admin),
):
    order = Report.created_at.asc() if status == "pending" else Report.created_at.desc()
    rows = db.execute(
        select(Report, Identifier).join(Identifier, Identifier.id == Report.identifier_id)
        .where(Report.status == status).order_by(order).limit(limit).offset(offset)
    ).all()
    return [
        AdminReportOut(
            id=r.id, identifier_type=i.type, identifier_value=i.normalized_value,
            category_km=r.category.name_km, category_en=r.category.name_en,
            description=r.description, amount_lost=r.amount_lost, status=r.status, confirmed=r.confirmed,
            reporter=r.reporter_hash[:8], evidence_ids=[e.id for e in r.evidence], created_at=r.created_at,
        )
        for r, i in rows
    ]


@router.patch("/reports/{report_id}")
def review_report(report_id: int, body: ReportAction, db: Session = Depends(get_db), admin: AdminUser = Depends(current_admin)):
    report = db.get(Report, report_id, with_for_update=True)
    if report is None:
        raise HTTPException(404, "not_found")
    if report.status != "pending":
        raise HTTPException(409, "already_reviewed")
    if body.action == "reject" and not body.reason:
        raise HTTPException(422, "reason_required")
    if body.action == "approve" and body.confirm and not report.evidence:
        raise HTTPException(422, "evidence_required")

    report.status = "approved" if body.action == "approve" else "rejected"
    report.confirmed = body.action == "approve" and body.confirm
    report.reviewed_by = admin.id
    recompute(db, db.get(Identifier, report.identifier_id))
    log(db, admin, f"report_{report.status}" + ("_confirmed" if report.confirmed else ""), "report", report.id, body.reason)
    db.commit()
    return {"ok": True}


@router.get("/evidence/{file_id}")
def evidence(file_id: int, db: Session = Depends(get_db), _: AdminUser = Depends(current_admin)):
    row = db.get(EvidenceFile, file_id)
    if row is None:
        raise HTTPException(404, "not_found")
    return FileResponse(
        storage.path_for(row.storage_key),
        media_type=row.mime_type,
        headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"},
    )


# ---------- disputes ----------
@router.get("/disputes", response_model=list[AdminDisputeOut])
def list_disputes(
    status: Literal["open", "upheld", "dismissed"] = "open",
    db: Session = Depends(get_db),
    _: AdminUser = Depends(current_admin),
):
    rows = db.execute(
        select(Dispute, Identifier).join(Identifier, Identifier.id == Dispute.identifier_id)
        .where(Dispute.status == status).order_by(Dispute.created_at.asc()).limit(200)
    ).all()
    return [
        AdminDisputeOut(
            id=d.id, identifier_id=i.id, identifier_type=i.type, identifier_value=i.normalized_value,
            message=d.message, contact=d.contact, status=d.status, resolution=d.resolution, created_at=d.created_at,
        )
        for d, i in rows
    ]


@router.patch("/disputes/{dispute_id}")
def resolve_dispute(dispute_id: int, body: DisputeAction, db: Session = Depends(get_db), admin: AdminUser = Depends(current_admin)):
    dispute = db.get(Dispute, dispute_id, with_for_update=True)
    if dispute is None:
        raise HTTPException(404, "not_found")
    if dispute.status != "open":
        raise HTTPException(409, "already_resolved")
    dispute.status, dispute.resolution, dispute.resolved_by = body.status, body.resolution, admin.id
    db.flush()
    recompute(db, db.get(Identifier, dispute.identifier_id))
    log(db, admin, f"dispute_{body.status}", "dispute", dispute.id, body.resolution)
    db.commit()
    return {"ok": True}


# ---------- identifiers (duplicate merge) ----------
@router.get("/identifiers")
def search_identifiers(q: str = Query(min_length=2, max_length=100), db: Session = Depends(get_db), _: AdminUser = Depends(current_admin)):
    escaped = q.lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    rows = db.scalars(
        select(Identifier).where(Identifier.normalized_value.ilike(f"%{escaped}%", escape="\\")).limit(20)
    ).all()
    return [
        {"id": i.id, "type": i.type, "value": i.normalized_value, "report_count": i.report_count, "status": i.status}
        for i in rows
    ]


@router.post("/identifiers/merge")
def merge(body: MergeIn, db: Session = Depends(get_db), admin: AdminUser = Depends(require_admin_role)):
    source, target = db.get(Identifier, body.source_id), db.get(Identifier, body.target_id)
    if source is None or target is None:
        raise HTTPException(404, "not_found")
    try:
        merge_identifiers(db, source, target)
    except ValueError:
        raise HTTPException(422, "validation_error") from None
    log(db, admin, "identifier_merged", "identifier", target.id, f"merged #{body.source_id} into #{body.target_id}")
    db.commit()
    return {"ok": True}


# ---------- audit log ----------
@router.get("/moderation-log")
def moderation_log(limit: int = Query(100, ge=1, le=500), db: Session = Depends(get_db), _: AdminUser = Depends(current_admin)):
    rows = db.execute(
        select(ModerationLog, AdminUser.email).join(AdminUser, AdminUser.id == ModerationLog.admin_user_id)
        .order_by(ModerationLog.id.desc()).limit(limit)
    ).all()
    return [
        {"id": m.id, "admin": email, "action": m.action, "target_type": m.target_type,
         "target_id": m.target_id, "reason": m.reason, "created_at": m.created_at}
        for m, email in rows
    ]
