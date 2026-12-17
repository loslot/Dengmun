from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.core.captcha import verify_captcha
from app.core.config import settings
from app.core.http import client_ip
from app.core.ratelimit import rate_limit
from app.core.security import make_token, read_token, reporter_hash
from app.models import Dispute, EvidenceFile, Report, ScamCategory
from app.schemas import CategoryOut, DisputeIn, ReportCreated, ReportIn, SearchResponse, SearchResult
from app.services import storage
from app.services.lookup import find_identifier, get_or_create_identifier, lookup
from app.services.moderation import recompute
from app.services.normalize import InvalidIdentifier, Parsed, normalize

router = APIRouter(tags=["public"])
TYPES = {"phone", "account", "url", "handle"}


def _parse(q: str) -> Parsed:
    try:
        return normalize(q)
    except InvalidIdentifier:
        raise HTTPException(422, "invalid_identifier") from None


@router.get("/search", response_model=SearchResponse, dependencies=[Depends(rate_limit("search", 60, 60))])
def search(q: str, db: Session = Depends(get_db)) -> SearchResponse:
    p = _parse(q)
    return SearchResponse(result=lookup(db, p.type, p.value))


@router.get(
    "/identifiers/{type_}/{value:path}",
    response_model=SearchResult,
    dependencies=[Depends(rate_limit("lookup", 120, 60))],
)
def identifier(type_: str, value: str, db: Session = Depends(get_db)) -> SearchResult:
    if type_ not in TYPES:
        raise HTTPException(404, "not_found")
    return lookup(db, type_, value)


@router.get("/categories", response_model=list[CategoryOut])
def categories(db: Session = Depends(get_db)):
    return db.scalars(select(ScamCategory).order_by(ScamCategory.id)).all()


@router.post(
    "/reports",
    status_code=201,
    response_model=ReportCreated,
    dependencies=[Depends(rate_limit("report", 5, 3600))],
)
def create_report(body: ReportIn, request: Request, db: Session = Depends(get_db)) -> ReportCreated:
    ip = client_ip(request)
    verify_captcha(body.captcha_token, ip)
    parsed = _parse(body.q)
    if db.get(ScamCategory, body.category_id) is None:
        raise HTTPException(422, "validation_error")

    rhash = reporter_hash(ip, request.headers.get("user-agent", ""))
    ident = get_or_create_identifier(db, parsed)
    already = db.scalar(
        select(Report.id).where(Report.identifier_id == ident.id, Report.reporter_hash == rhash, Report.status != "rejected")
    )
    if already:  # one reporter cannot pad the "Verified" rule
        raise HTTPException(409, "duplicate_report")

    report = Report(
        identifier_id=ident.id,
        category_id=body.category_id,
        description=body.description,
        amount_lost=body.amount_lost,
        reporter_hash=rhash,
    )
    db.add(report)
    db.commit()
    return ReportCreated(id=report.id, upload_token=make_token(report.id, "evidence", 1800))


@router.post("/reports/{report_id}/evidence", status_code=201, dependencies=[Depends(rate_limit("evidence", 20, 3600))])
def upload_evidence(
    report_id: int,
    upload_token: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> dict[str, bool]:
    if read_token(upload_token, "evidence") != str(report_id):
        raise HTTPException(403, "forbidden")
    report = db.get(Report, report_id)
    if report is None or report.status != "pending":
        raise HTTPException(404, "not_found")
    existing = db.scalar(select(func.count(EvidenceFile.id)).where(EvidenceFile.report_id == report_id))
    if existing >= settings.max_files_per_report:
        raise HTTPException(409, "too_many_files")

    limit = settings.max_upload_mb * 1024 * 1024
    data = file.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, "file_too_large")
    mime = storage.sniff_image(data)
    if mime is None:
        raise HTTPException(415, "file_type")

    db.add(EvidenceFile(report_id=report_id, storage_key=storage.save(data, mime), mime_type=mime))
    db.commit()
    return {"ok": True}


@router.post("/disputes", status_code=201, dependencies=[Depends(rate_limit("dispute", 3, 3600))])
def create_dispute(body: DisputeIn, request: Request, db: Session = Depends(get_db)) -> dict[str, bool]:
    verify_captcha(body.captcha_token, client_ip(request))
    parsed = _parse(body.q)
    ident = find_identifier(db, parsed.type, parsed.value)
    if ident is None or ident.report_count == 0:
        raise HTTPException(404, "not_found")
    db.add(Dispute(identifier_id=ident.id, message=body.message, contact=body.contact))
    db.flush()
    recompute(db, ident)  # badge becomes "disputed" while a moderator reviews
    db.commit()
    return {"ok": True}
