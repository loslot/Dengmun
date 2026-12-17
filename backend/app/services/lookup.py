from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Dispute, Identifier, Report, ScamCategory
from app.schemas import CategoryCount, DisputeNote, SearchResult
from app.services.normalize import Parsed


def find_identifier(db: Session, type_: str, value: str) -> Identifier | None:
    return db.scalar(select(Identifier).where(Identifier.type == type_, Identifier.normalized_value == value))


def get_or_create_identifier(db: Session, p: Parsed) -> Identifier:
    row = find_identifier(db, p.type, p.value)
    if row:
        return row
    try:
        with db.begin_nested():  # savepoint: a concurrent insert must not break the request
            row = Identifier(type=p.type, normalized_value=p.value)
            db.add(row)
    except IntegrityError:
        row = find_identifier(db, p.type, p.value)
    return row  # type: ignore[return-value]


def lookup(db: Session, type_: str, value: str) -> SearchResult:
    row = find_identifier(db, type_, value)
    if row is None or row.report_count == 0:
        return SearchResult(
            type=type_, normalized_value=value, found=False, status="none", report_count=0, categories=[]
        )

    approved = (Report.identifier_id == row.id) & (Report.status == "approved")
    cats = db.execute(
        select(ScamCategory, func.count(Report.id))
        .join(Report, Report.category_id == ScamCategory.id)
        .where(approved)
        .group_by(ScamCategory.id)
        .order_by(func.count(Report.id).desc())
    ).all()
    first = db.scalar(select(func.min(Report.created_at)).where(approved))
    latest = db.scalar(select(Dispute).where(Dispute.identifier_id == row.id).order_by(Dispute.id.desc()).limit(1))

    note = None
    if latest is not None and latest.status == "open":
        note = DisputeNote(status="open", note=None)
    elif latest is not None and latest.resolution:
        note = DisputeNote(status=latest.status, note=latest.resolution)

    return SearchResult(
        type=row.type,
        normalized_value=row.normalized_value,
        found=True,
        status=row.status,
        report_count=row.report_count,
        categories=[CategoryCount(id=c.id, name_km=c.name_km, name_en=c.name_en, count=n) for c, n in cats],
        first_reported_at=first,
        last_reported_at=row.last_reported_at,
        dispute=note,
    )
