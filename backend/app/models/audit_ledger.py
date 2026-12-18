"""Append-only AuditLedger ORM model tracking before/after stock balances."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class AuditLedger(Base):
    """Append-only governance & stock balance transaction log."""

    __tablename__ = "ledger_audit_trail"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    audit_no: Mapped[str] = mapped_column(String(48), unique=True, index=True, nullable=False)
    actor_id: Mapped[str] = mapped_column(String(64), nullable=False)
    actor_role: Mapped[str] = mapped_column(String(64), nullable=False)
    facility_scope: Mapped[str] = mapped_column(String(64), default="DISTRICT", nullable=False)
    action: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    voucher_no: Mapped[str] = mapped_column(String(64), default="", nullable=False)
    entity_type: Mapped[str] = mapped_column(String(48), nullable=False)
    entity_id: Mapped[str] = mapped_column(String(64), nullable=False)
    before_qty: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    after_qty: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    summary: Mapped[str] = mapped_column(String(500), nullable=False)
    payload_json: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
