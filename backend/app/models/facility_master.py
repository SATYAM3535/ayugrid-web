"""Hierarchical public health facility master (DDW -> DH / SDH / CHC / PHC / HWC)."""

from __future__ import annotations

from typing import Optional

from sqlalchemy import Boolean, Float, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class FacilityMaster(Base):
    """Public health facility linked to its parent District Drug Warehouse (DDW)."""

    __tablename__ = "health_facilities"
    __table_args__ = (
        UniqueConstraint("state_ut_name", "district_name", "facility_code", name="uq_fac_state_dist_code"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    facility_code: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    facility_name: Mapped[str] = mapped_column(String(180), nullable=False)
    facility_tier: Mapped[str] = mapped_column(
        String(16), index=True, nullable=False
    )  # DDW / DH / SDH / CHC / PHC / HWC
    parent_warehouse_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("health_facilities.id"), nullable=True
    )
    state_ut_name: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    district_name: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    block_name: Mapped[str] = mapped_column(String(120), nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lng: Mapped[float] = mapped_column(Float, nullable=False)
    cold_chain_capable: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    storage_capacity: Mapped[int] = mapped_column(Integer, default=10000, nullable=False)
    provenance: Mapped[str] = mapped_column(
        String(32), default="PUBLIC_FACILITY_LIST", nullable=False
    )  # PUBLIC_FACILITY_LIST / GOV_PORTAL_IMPORT
