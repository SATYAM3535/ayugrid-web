"""LGD-aligned geography master covering all 28 Indian States + 8 Union Territories & Districts."""

from __future__ import annotations

from sqlalchemy import Float, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class GeoStateDistrict(Base):
    """State/UT and District administrative master tagged with LGD provenance."""

    __tablename__ = "geo_states_districts"
    __table_args__ = (
        UniqueConstraint("state_ut_name", "district_name", name="uq_geo_state_district"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    lgd_code: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    state_code: Mapped[str] = mapped_column(String(8), index=True, nullable=False)
    state_ut_name: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    entity_type: Mapped[str] = mapped_column(String(16), nullable=False)  # STATE / UT
    district_name: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lng: Mapped[float] = mapped_column(Float, nullable=False)
    provenance: Mapped[str] = mapped_column(
        String(32), default="LGD_PUBLIC_DIRECTORY", nullable=False
    )
