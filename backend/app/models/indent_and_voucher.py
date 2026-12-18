"""ShortageIndent and TransferVoucher ORM models for DVDMS requisitions and redistribution."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class ShortageIndent(Base):
    """Facility shortage indent / requisition submitted to parent warehouse or CMO."""

    __tablename__ = "indent_shortage_requests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    indent_no: Mapped[str] = mapped_column(String(48), unique=True, index=True, nullable=False)
    facility_id: Mapped[int] = mapped_column(ForeignKey("health_facilities.id"), index=True, nullable=False)
    drug_id: Mapped[int] = mapped_column(ForeignKey("drug_master_edl.id"), index=True, nullable=False)
    shortage_units: Mapped[int] = mapped_column(Integer, nullable=False)
    need_by_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    next_routine_supply_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    priority: Mapped[str] = mapped_column(String(16), default="URGENT", nullable=False)
    remarks: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    status: Mapped[str] = mapped_column(
        String(24), default="OPEN", index=True, nullable=False
    )  # OPEN / PLANNED / FULFILLED / CANCELLED
    requested_by: Mapped[str] = mapped_column(String(64), default="USR-PHC-04", nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    facility = relationship("FacilityMaster")
    drug = relationship("DrugMaster")


class TransferVoucher(Base):
    """Voucher-driven inter-facility transfer order with idempotent event_id tracking."""

    __tablename__ = "transfer_vouchers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    voucher_no: Mapped[str] = mapped_column(String(48), unique=True, index=True, nullable=False)
    event_id: Mapped[str] = mapped_column(String(96), unique=True, index=True, nullable=False)
    indent_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("indent_shortage_requests.id"), index=True, nullable=True
    )
    donor_facility_id: Mapped[int] = mapped_column(ForeignKey("health_facilities.id"), index=True, nullable=False)
    recipient_facility_id: Mapped[int] = mapped_column(ForeignKey("health_facilities.id"), index=True, nullable=False)
    batch_id: Mapped[int] = mapped_column(ForeignKey("batch_stock_ledger.id"), index=True, nullable=False)

    offered_units: Mapped[int] = mapped_column(Integer, nullable=False)
    approved_units: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    dispatched_units: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    received_units: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    discrepancy_units: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    transport_mode: Mapped[str] = mapped_column(String(32), default="AMBIENT_VAN", nullable=False)
    cold_chain_verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    distance_km: Mapped[float] = mapped_column(Float, nullable=False)
    eta_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    need_by_datetime: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    arrival_datetime: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    challan_no: Mapped[str] = mapped_column(String(64), default="", nullable=False)
    carrier_info: Mapped[str] = mapped_column(String(120), default="", nullable=False)

    hold_reason_code: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    hold_reason: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    decision_reason: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    status: Mapped[str] = mapped_column(
        String(24), default="PENDING", index=True, nullable=False
    )  # PENDING / HELD / APPROVED / DISPATCHED / PARTIAL_RECEIVED / RECEIVED / REJECTED

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    indent = relationship("ShortageIndent")
    donor_facility = relationship("FacilityMaster", foreign_keys=[donor_facility_id])
    recipient_facility = relationship("FacilityMaster", foreign_keys=[recipient_facility_id])
    batch = relationship("BatchLedger")
