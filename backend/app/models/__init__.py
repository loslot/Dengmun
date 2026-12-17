from __future__ import annotations

from datetime import datetime
from decimal import Decimal

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, Numeric, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


def _created_at() -> Mapped[datetime]:
    return mapped_column(DateTime(timezone=True), server_default=func.now())


class Identifier(Base):
    """One row per normalized phone / account / url / handle. The centre of the design."""

    __tablename__ = "identifiers"
    __table_args__ = (
        UniqueConstraint("type", "normalized_value", name="uq_identifier"),
        Index(
            "ix_identifiers_value_trgm",
            "normalized_value",
            postgresql_using="gin",
            postgresql_ops={"normalized_value": "gin_trgm_ops"},
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    type: Mapped[str] = mapped_column(String(16))  # phone | account | url | handle
    normalized_value: Mapped[str] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(16), default="clear")  # clear|reported|verified|disputed
    report_count: Mapped[int] = mapped_column(Integer, default=0)
    last_reported_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ScamCategory(Base):
    __tablename__ = "scam_categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name_km: Mapped[str] = mapped_column(String(120))
    name_en: Mapped[str] = mapped_column(String(120))


class AdminUser(Base):
    __tablename__ = "admin_users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(16), default="moderator")  # moderator | admin


class Report(Base):
    __tablename__ = "reports"
    __table_args__ = (Index("ix_reports_identifier_status", "identifier_id", "status"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    identifier_id: Mapped[int] = mapped_column(ForeignKey("identifiers.id"))
    category_id: Mapped[int] = mapped_column(ForeignKey("scam_categories.id"))
    description: Mapped[str] = mapped_column(Text)
    amount_lost: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    status: Mapped[str] = mapped_column(String(16), default="pending")  # pending|approved|rejected
    confirmed: Mapped[bool] = mapped_column(Boolean, default=False)  # moderator confirmed with evidence
    reporter_hash: Mapped[str] = mapped_column(String(64))
    reviewed_by: Mapped[int | None] = mapped_column(ForeignKey("admin_users.id"))
    created_at: Mapped[datetime] = _created_at()

    category: Mapped[ScamCategory] = relationship(lazy="selectin")
    evidence: Mapped[list[EvidenceFile]] = relationship(lazy="selectin")


class EvidenceFile(Base):
    __tablename__ = "evidence_files"

    id: Mapped[int] = mapped_column(primary_key=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("reports.id"))
    storage_key: Mapped[str] = mapped_column(String(80))
    mime_type: Mapped[str] = mapped_column(String(32))


class Dispute(Base):
    __tablename__ = "disputes"

    id: Mapped[int] = mapped_column(primary_key=True)
    identifier_id: Mapped[int] = mapped_column(ForeignKey("identifiers.id"))
    message: Mapped[str] = mapped_column(Text)
    contact: Mapped[str] = mapped_column(String(200))
    status: Mapped[str] = mapped_column(String(16), default="open")  # open | upheld | dismissed
    resolution: Mapped[str | None] = mapped_column(Text)  # outcome shown on the public page
    resolved_by: Mapped[int | None] = mapped_column(ForeignKey("admin_users.id"))
    created_at: Mapped[datetime] = _created_at()


class ModerationLog(Base):
    """Append-only audit trail. The API has no update or delete for this table."""

    __tablename__ = "moderation_log"

    id: Mapped[int] = mapped_column(primary_key=True)
    admin_user_id: Mapped[int] = mapped_column(ForeignKey("admin_users.id"))
    action: Mapped[str] = mapped_column(String(40))
    target_type: Mapped[str] = mapped_column(String(24))
    target_id: Mapped[int] = mapped_column(Integer)
    reason: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = _created_at()
