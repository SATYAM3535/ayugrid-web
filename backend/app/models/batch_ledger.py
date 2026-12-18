"""DVDMS-aligned Batch Stock Ledger ORM model."""

from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Optional

from sqlalchemy import Date, DateTime, Float, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class BatchLedger(Base):
    """Batch-wise stock ledger at a health facility."""

    __tablename__ = "batch_stock_ledger"
    __table_args__ = (
        UniqueConstraint("facility_id", "drug_id", "batch_no", name="uq_batch_fac_drug_no"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    facility_id: Mapped[int] = mapped_column(ForeignKey("health_facilities.id"), index=True, nullable=False)
    drug_id: Mapped[int] = mapped_column(ForeignKey("drug_master_edl.id"), index=True, nullable=False)
    batch_no: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    mfg_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    expiry_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    qc_status: Mapped[str] = mapped_column(
        String(20), default="RELEASED", nullable=False
    )  # RELEASED / QUARANTINE / EXPIRED
    qc_lab_ref: Mapped[str] = mapped_column(String(64), default="QC-PASS-2026", nullable=False)
    usable_units: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    reserved_units: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    protected_reserve_units: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    daily_burn_rate: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    observed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    provenance: Mapped[str] = mapped_column(
        String(32), default="DVDMS_EXPORT_IMPORT", nullable=False
    )  # DVDMS_EXPORT_IMPORT / FIELD_VERIFIED_COUNT

    facility = relationship("FacilityMaster")
    drug = relationship("DrugMaster")

    @property
    def free_usable_units(self) -> int:
        """Unreserved usable stock F_i available for dispensing or transfer."""
        return max(0, int(self.usable_units) - int(self.reserved_units))
