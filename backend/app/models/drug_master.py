"""NLEM / EDL Drug Master codification table."""

from __future__ import annotations

from sqlalchemy import Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class DrugMaster(Base):
    """Essential Drug List (EDL) master record with storage and unit standards."""

    __tablename__ = "drug_master_edl"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    edl_code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    legacy_code: Mapped[str] = mapped_column(String(32), index=True, default="", nullable=False)
    generic_name: Mapped[str] = mapped_column(String(160), nullable=False)
    strength: Mapped[str] = mapped_column(String(64), nullable=False)
    dosage_form: Mapped[str] = mapped_column(String(64), nullable=False)
    therapeutic_category: Mapped[str] = mapped_column(String(64), default="Essential", nullable=False)
    issue_unit: Mapped[str] = mapped_column(String(32), nullable=False)
    storage_type: Mapped[str] = mapped_column(
        String(16), default="AMBIENT", nullable=False
    )  # AMBIENT / 2_TO_8C
    provenance: Mapped[str] = mapped_column(
        String(32), default="NLEM_EDL_MASTER", nullable=False
    )
