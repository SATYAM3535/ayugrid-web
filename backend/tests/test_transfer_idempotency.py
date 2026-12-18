"""Tests for voucher_workflow stock conservation, idempotency, and audit before/after balances."""

from datetime import date, datetime, timedelta, timezone

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models import AuditLedger, BatchLedger, DrugMaster, FacilityMaster, TransferVoucher
from app.services.voucher_workflow import approve_voucher, dispatch_voucher, receive_voucher


def _make_session():
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False}, future=True)
    Base.metadata.create_all(bind=engine)
    return sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)()


def test_voucher_idempotency_conserves_stock_and_records_before_after():
    db = _make_session()
    donor = FacilityMaster(
        facility_code="WH-01",
        facility_name="Donor DDW",
        facility_tier="DDW",
        state_ut_name="Karnataka",
        district_name="Raichur",
        block_name="Raichur HQ",
        lat=16.2,
        lng=77.3,
        cold_chain_capable=True,
        storage_capacity=10000,
    )
    recipient = FacilityMaster(
        facility_code="PHC-01",
        facility_name="PHC Devadurga",
        facility_tier="PHC",
        state_ut_name="Karnataka",
        district_name="Raichur",
        block_name="Devadurga",
        lat=16.4,
        lng=77.0,
        cold_chain_capable=True,
        storage_capacity=2000,
    )
    drug = DrugMaster(
        edl_code="EDL-001",
        legacy_code="MED-01",
        generic_name="Paracetamol",
        strength="500mg",
        dosage_form="Tablet",
        issue_unit="Tab",
        storage_type="AMBIENT",
    )
    db.add_all([donor, recipient, drug])
    db.flush()

    batch = BatchLedger(
        facility_id=donor.id,
        drug_id=drug.id,
        batch_no="B-101",
        expiry_date=date(2027, 6, 1),
        qc_status="RELEASED",
        usable_units=500,
        reserved_units=0,
        protected_reserve_units=100,
        daily_burn_rate=10.0,
        observed_at=datetime.now(timezone.utc),
        provenance="DVDMS_EXPORT_IMPORT",
    )
    db.add(batch)
    db.flush()

    now = datetime.now(timezone.utc)
    voucher = TransferVoucher(
        voucher_no="VCH-TEST-1",
        event_id="PLAN-1",
        donor_facility_id=donor.id,
        recipient_facility_id=recipient.id,
        batch_id=batch.id,
        offered_units=150,
        distance_km=25.0,
        eta_minutes=40,
        need_by_datetime=now + timedelta(hours=6),
        arrival_datetime=now + timedelta(minutes=40),
        status="PENDING",
    )
    db.add(voucher)
    db.commit()

    approve_voucher(
        db,
        voucher.id,
        approved_units=150,
        event_id="EVT-APP-1",
        actor_id="USR-CMHO-01",
        actor_role="District Approving Officer",
        decision_reason="Approved",
    )
    approve_voucher(
        db,
        voucher.id,
        approved_units=150,
        event_id="EVT-APP-1",
        actor_id="USR-CMHO-01",
        actor_role="District Approving Officer",
        decision_reason="Duplicate",
    )
    db.refresh(batch)
    assert batch.reserved_units == 150

    dispatch_voucher(
        db,
        voucher.id,
        carrier_info="Van-01",
        event_id="EVT-DISP-1",
        actor_id="USR-WHC-02",
        actor_role="Warehouse Controller",
    )
    db.refresh(batch)
    assert batch.usable_units == 350
    assert batch.reserved_units == 0
    assert voucher.challan_no.startswith("CHLN-")

    receive_voucher(
        db,
        voucher.id,
        received_units=140,
        event_id="EVT-REC-1",
        actor_id="USR-PHC-04",
        actor_role="PHC Pharmacist",
        decision_reason="10 short",
    )
    receive_voucher(
        db,
        voucher.id,
        received_units=140,
        event_id="EVT-REC-1",
        actor_id="USR-PHC-04",
        actor_role="PHC Pharmacist",
        decision_reason="Duplicate",
    )

    rec_batch = (
        db.query(BatchLedger)
        .filter(BatchLedger.facility_id == recipient.id, BatchLedger.batch_no == "B-101")
        .first()
    )
    db.refresh(voucher)
    assert rec_batch is not None and rec_batch.usable_units == 140
    assert voucher.status == "PARTIAL_RECEIVED"
    assert voucher.discrepancy_units == 10

    rec_audit = db.query(AuditLedger).filter(AuditLedger.action == "RECEIVE_VOUCHER").first()
    assert rec_audit is not None
    assert rec_audit.before_qty == 0 and rec_audit.after_qty == 140

    import pytest
    def receipt(units, event):
        receive_voucher(db, voucher.id, received_units=units, event_id=event,
                        actor_id="USR-PHC-04", actor_role="PHC Pharmacist", decision_reason="Counted")
    with pytest.raises(ValueError):
        receipt(11, "too-many")
    receipt(10, "balance")
    receipt(10, "balance")
    db.refresh(voucher)
    assert (voucher.status, voucher.received_units, voucher.discrepancy_units) == ("RECEIVED", 150, 0)
    assert rec_batch.usable_units + batch.usable_units == 500
