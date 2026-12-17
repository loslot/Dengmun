"""Business rules for what becomes public, kept in one place so they are easy to change."""
from sqlalchemy import exists, func, select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import AdminUser, Dispute, EvidenceFile, Identifier, ModerationLog, Report


def recompute(db: Session, identifier: Identifier) -> None:
    """Re-derive count, last date and status badge from approved reports and open disputes."""
    approved = (Report.identifier_id == identifier.id) & (Report.status == "approved")
    count, last, reporters = db.execute(
        select(func.count(Report.id), func.max(Report.created_at), func.count(func.distinct(Report.reporter_hash))).where(approved)
    ).one()
    confirmed_with_evidence = db.scalar(
        select(
            exists().where(approved, Report.confirmed.is_(True), Report.id.in_(select(EvidenceFile.report_id)))
        )
    )
    open_dispute = db.scalar(select(exists().where(Dispute.identifier_id == identifier.id, Dispute.status == "open")))

    identifier.report_count = count
    identifier.last_reported_at = last
    if count == 0:
        identifier.status = "clear"
    elif open_dispute:
        identifier.status = "disputed"
    elif reporters >= settings.verify_min_reporters or confirmed_with_evidence:
        identifier.status = "verified"
    else:
        identifier.status = "reported"


def log(db: Session, admin: AdminUser, action: str, target_type: str, target_id: int, reason: str | None = None) -> None:
    db.add(ModerationLog(admin_user_id=admin.id, action=action, target_type=target_type, target_id=target_id, reason=reason))


def merge_identifiers(db: Session, source: Identifier, target: Identifier) -> None:
    """Move every report and dispute from `source` to `target`, then remove `source`."""
    if source.id == target.id:
        raise ValueError("same_identifier")
    db.execute(update(Report).where(Report.identifier_id == source.id).values(identifier_id=target.id))
    db.execute(update(Dispute).where(Dispute.identifier_id == source.id).values(identifier_id=target.id))
    db.flush()
    db.delete(source)
    db.flush()
    recompute(db, target)
