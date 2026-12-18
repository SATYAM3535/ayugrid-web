"""Tests for dvdms_importer CSV validation, provenance tagging, and duplicate blocking."""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models import BatchLedger
from app.services.directory_loader import ensure_district_facilities_and_stock
from app.services.dvdms_importer import import_dvdms_stock_file


def _make_seeded_session():
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False}, future=True)
    Base.metadata.create_all(bind=engine)
    db = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)()
    ensure_district_facilities_and_stock(db, state="Karnataka", district="Raichur")
    return db


def test_dvdms_importer_accepts_valid_and_rejects_expired_with_clear_errors():
    db = _make_seeded_session()
    csv_text = "\n".join(
        [
            "facility_code,edl_code,batch_no,expiry_date,usable_units,reserved_units,protected_reserve_units,daily_burn_rate",
            "WH-01,EDL-001,NEW-VALID-01,2027-08-15,900,0,200,40",
            "PHC-01,MED-02,NEW-LEGACY-02,2027-09-20,300,0,50,15",
            "PHC-03,EDL-001,BAD-EXP-03,2026-10-01,100,0,20,10",
            "UNKNOWN-99,EDL-001,BAD-FAC-04,2027-05-01,50,0,10,5",
        ]
    ).encode("utf-8")

    report = import_dvdms_stock_file(
        db,
        filename="dvdms_snapshot.csv",
        content=csv_text,
        state="Karnataka",
        district="Raichur",
        actor_id="USR-CMHO-01",
        actor_role="District Approving Officer",
    )

    assert report["duplicate_upload"] is False
    assert report["total_rows"] == 4
    assert report["accepted_rows"] == 2
    assert report["rejected_rows"] == 2
    assert "Batch expired on 2026-10-01" in report["errors"][0]["reason"]
    assert "Unknown facility 'UNKNOWN-99'" in report["errors"][1]["reason"]

    b1 = db.query(BatchLedger).filter(BatchLedger.batch_no == "NEW-VALID-01").first()
    assert b1 is not None and b1.usable_units == 900
    assert b1.provenance == "DVDMS_EXPORT_IMPORT"

    dup_report = import_dvdms_stock_file(
        db,
        filename="dvdms_snapshot.csv",
        content=csv_text,
        state="Karnataka",
        district="Raichur",
        actor_id="USR-CMHO-01",
        actor_role="District Approving Officer",
    )
    assert dup_report["duplicate_upload"] is True
