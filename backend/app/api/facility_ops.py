"""Facility operations endpoints: stock ledger, PO receipt, DDC FEFO dispense, QC, condemnation, indents, DVDMS CSV & MedGemma."""

from __future__ import annotations

import uuid
from datetime import date, datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import BatchLedger, DrugMaster, FacilityMaster, ShortageIndent, TransferVoucher
from app.services.audit_service import write_audit_ledger
from app.services.directory_loader import ensure_district_facilities_and_stock, ensure_geo_and_drug_masters
from app.services.dvdms_importer import import_dvdms_stock_file
from app.services.medgemma_verifier import verify_register_entry
from app.services.realtime_events import event_broker
from app.services.stock_math import classify_stock_status, compute_days_of_cover, sort_batches_fefo
from app.services.transport_router import get_road_route
from app.services.voucher_workflow import approve_voucher, dispatch_voucher

router = APIRouter(prefix="/api/facility", tags=["facility"])


class FacilityLoginRequest(BaseModel):
    state: str = "Karnataka"
    district: str = "Raichur"
    facility_code: str = "ALL"
    role_code: str = "USR-CMHO-01"
    officer_name: Optional[str] = None


class StockAdjustPayload(BaseModel):
    state: str = "Karnataka"
    district: str = "Raichur"
    facility_code: str
    edl_code: str
    batch_no: str
    delta_units: int
    actor_id: str = "USR-PHC-04"
    actor_role: str = "PHC / Facility Pharmacist"
    reason: str = "OPD dispensing"


class PoReceiptRequest(BaseModel):
    state: str = "Karnataka"
    district: str = "Raichur"
    facility_code: str = "WH-01"
    po_no: str
    supplier_name: str
    edl_code: str
    batch_no: str
    mfg_date: date
    expiry_date: date
    units: int = Field(..., gt=0)
    daily_burn_rate: float = Field(default=30.0, ge=0.0)
    qc_status: str = "QUARANTINE"  # QUARANTINE (Sample Lifted) or RELEASED
    qc_lab_ref: str = "QC-SAMPLE-2026"
    actor_id: str = "USR-WHC-02"
    actor_role: str = "Warehouse Controller (DDW)"


class DdcDispenseRequest(BaseModel):
    state: str = "Karnataka"
    district: str = "Raichur"
    facility_code: str
    edl_code: str
    quantity: int = Field(..., gt=0)
    opd_token: str = "OPD-2026-001"
    actor_id: str = "USR-PHC-04"
    actor_role: str = "PHC / Facility Pharmacist"


class QcUpdateRequest(BaseModel):
    batch_id: int
    qc_status: str  # RELEASED / QUARANTINE
    qc_lab_ref: str = "QC-LAB-2026"
    actor_id: str = "USR-WHC-02"
    actor_role: str = "Warehouse Controller (DDW)"


class CondemnBatchRequest(BaseModel):
    batch_id: int
    reason: str = "Expired / QC Failed Stock Condemnation"
    actor_id: str = "USR-CMHO-01"
    actor_role: str = "District Approving Officer (CMHO / CMO)"


class IndentCreateRequest(BaseModel):
    state: str = "Karnataka"
    district: str = "Raichur"
    facility_code: str
    edl_code: str
    requested_units: int = Field(..., gt=0)
    priority: str = "URGENT"
    remarks: str = ""
    requested_by: str = "USR-PHC-04"


class IssueIndentRequest(BaseModel):
    donor_facility_code: str = "WH-01"
    actor_id: str = "USR-WHC-02"
    actor_role: str = "Warehouse Controller (DDW)"


class MedGemmaCheckRequest(BaseModel):
    raw_medicine_name: str = Field(..., min_length=1, max_length=100)


class MedGemmaCommitRequest(BaseModel):
    state: str = "Karnataka"
    district: str = "Raichur"
    facility_code: str
    edl_code: str
    batch_no: str
    expiry_date: date
    usable_units: int = Field(..., ge=0)
    daily_burn_rate: float = Field(default=10.0, ge=0.0)
    verification_source: str = "catalog_fallback"
    actor_id: str = "USR-PHC-04"
    actor_role: str = "PHC / Facility Pharmacist"


ROLE_DEFS = {
    "USR-CMHO-01": ("District Approving Officer (CMHO / CMO)", "Dr. Aravind Deshmukh"),
    "USR-WHC-02": ("Warehouse Controller (DDW)", "Raghavendra Kulkarni"),
    "USR-PHC-04": ("PHC / Facility Pharmacist", "Kavita Sharma"),
}


@router.post("/login")
def login_facility_user(payload: FacilityLoginRequest, db: Session = Depends(get_db)) -> dict:
    """Real-time facility & role sign-in persisted to audit ledger."""
    role_title, default_name = ROLE_DEFS.get(
        payload.role_code, ("PHC / Facility Pharmacist", "Field Officer")
    )
    clean_district = payload.district.split(",")[0].strip()
    facilities = ensure_district_facilities_and_stock(db, state=payload.state, district=clean_district)
    fac_name = "All District Facilities"
    if payload.facility_code != "ALL":
        matched = next((f for f in facilities if f.facility_code == payload.facility_code), None)
        if not matched:
            raise HTTPException(
                status_code=404,
                detail=f"Facility '{payload.facility_code}' not found in {clean_district}, {payload.state}",
            )
        fac_name = matched.facility_name

    officer_name = (payload.officer_name or "").strip() or default_name
    session_id = f"SESS-{uuid.uuid4().hex[:10].upper()}"
    write_audit_ledger(
        db,
        actor_id=payload.role_code,
        actor_role=role_title,
        facility_scope=f"{clean_district} | {payload.facility_code}",
        action="FACILITY_LOGIN",
        entity_type="FacilityMaster",
        entity_id=payload.facility_code,
        summary=f"{officer_name} signed in as {role_title} ({payload.facility_code} · {fac_name})",
        payload={"session_id": session_id, "state": payload.state, "district": clean_district},
    )
    db.commit()
    event_broker.publish("FACILITY_LOGIN", clean_district, f"{officer_name} signed in at {payload.facility_code}")
    return {
        "session_id": session_id,
        "state": payload.state,
        "district": clean_district,
        "facility_code": payload.facility_code,
        "facility_name": fac_name,
        "role_code": payload.role_code,
        "role_title": role_title,
        "officer_name": officer_name,
        "signed_in_at": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/stock")
def get_district_stock(
    state: str = Query(default="Karnataka"),
    district: str = Query(default="Raichur"),
    facility_code: str = Query(default="ALL"),
    db: Session = Depends(get_db),
) -> dict:
    """Return FEFO-sorted batch stock ledger directly from SQLite/PostgreSQL."""
    clean_district = district.split(",")[0].strip()
    facilities = ensure_district_facilities_and_stock(db, state=state, district=clean_district)
    fac_by_id = {f.id: f for f in facilities}
    drugs = db.query(DrugMaster).order_by(DrugMaster.edl_code.asc()).all()
    drug_by_id = {d.id: d for d in drugs}

    target_ids = (
        [f.id for f in facilities if f.facility_code == facility_code]
        if facility_code != "ALL"
        else list(fac_by_id.keys())
    )
    batches = sort_batches_fefo(
        db.query(BatchLedger).filter(BatchLedger.facility_id.in_(target_ids)).all()
        if target_ids
        else []
    )

    today = date.today()
    rows = []
    total_usable = 0
    total_reserved = 0
    critical_count = 0
    low_count = 0
    held_exp_count = 0

    for b in batches:
        fac = fac_by_id[b.facility_id]
        drug = drug_by_id[b.drug_id]
        if b.qc_status == "CONDEMNED":
            continue
        is_expired = b.expiry_date <= today
        # Expired or Quarantined batches contribute 0 days of usable clinical cover
        cov_days = (
            0.0
            if (is_expired or b.qc_status != "RELEASED")
            else compute_days_of_cover(b.free_usable_units, b.daily_burn_rate)
        )
        status = classify_stock_status(cov_days, b.qc_status, is_expired)
        if not is_expired and b.qc_status == "RELEASED":
            total_usable += b.usable_units
        total_reserved += b.reserved_units
        if status == "CRITICAL":
            critical_count += 1
        elif status == "LOW":
            low_count += 1
        elif status in ("QUARANTINE", "EXPIRED"):
            held_exp_count += 1

        rows.append(
            {
                "id": b.id,
                "facility_id": fac.id,
                "facility_code": fac.facility_code,
                "facility_name": fac.facility_name,
                "facility_type": fac.facility_tier,
                "block": fac.block_name,
                "edl_code": drug.edl_code,
                "medicine_name": f"{drug.generic_name} {drug.strength}",
                "storage_type": drug.storage_type,
                "batch_no": b.batch_no,
                "mfg_date": b.mfg_date.isoformat() if b.mfg_date else None,
                "expiry_date": b.expiry_date.isoformat(),
                "days_to_expiry": (b.expiry_date - today).days,
                "release_status": b.qc_status,
                "qc_status": b.qc_status,
                "qc_lab_ref": b.qc_lab_ref,
                "usable_units": b.usable_units,
                "reserved_units": b.reserved_units,
                "free_usable_units": b.free_usable_units,
                "protected_reserve_units": b.protected_reserve_units,
                "daily_burn_rate": b.daily_burn_rate,
                "coverage_days": cov_days,
                "status": status,
                "provenance": b.provenance,
            }
        )

    return {
        "state": state,
        "district": clean_district,
        "total_batches": len(rows),
        "total_usable_units": total_usable,
        "total_reserved_units": total_reserved,
        "critical_batches": critical_count,
        "low_batches": low_count,
        "held_or_expired_batches": held_exp_count,
        "medicines": [
            {
                "edl_code": d.edl_code,
                "name": f"{d.generic_name} {d.strength}",
                "storage_type": d.storage_type,
                "issue_unit": d.issue_unit,
            }
            for d in drugs
        ],
        "batches": rows,
    }


@router.post("/po-receipt")
def receive_supplier_po(payload: PoReceiptRequest, db: Session = Depends(get_db)) -> dict:
    """DVDMS Supplier Challan & PO Inward Receipt at DDW/DH with QC status tagging."""
    if payload.expiry_date <= date.today():
        raise HTTPException(status_code=400, detail="Cannot receive expired batch against Purchase Order")

    clean_district = payload.district.split(",")[0].strip()
    fac = (
        db.query(FacilityMaster)
        .filter(
            FacilityMaster.state_ut_name == payload.state,
            FacilityMaster.district_name == clean_district,
            FacilityMaster.facility_code == payload.facility_code,
        )
        .first()
    )
    if not fac:
        raise HTTPException(status_code=404, detail=f"Facility {payload.facility_code} not found")
    drug = db.query(DrugMaster).filter(DrugMaster.edl_code == payload.edl_code).first()
    if not drug:
        raise HTTPException(status_code=404, detail=f"Drug {payload.edl_code} not found")

    qc = payload.qc_status.strip().upper()
    if qc not in ("RELEASED", "QUARANTINE"):
        qc = "QUARANTINE"

    existing = (
        db.query(BatchLedger)
        .filter(
            BatchLedger.facility_id == fac.id,
            BatchLedger.drug_id == drug.id,
            BatchLedger.batch_no == payload.batch_no,
        )
        .first()
    )
    before_qty = existing.usable_units if existing else 0
    now_utc = datetime.now(timezone.utc)
    if existing:
        existing.usable_units += payload.units
        existing.mfg_date = payload.mfg_date
        existing.expiry_date = payload.expiry_date
        existing.qc_status = qc
        existing.qc_lab_ref = payload.qc_lab_ref
        existing.observed_at = now_utc
        existing.provenance = "DVDMS_EXPORT_IMPORT"
        after_qty = existing.usable_units
    else:
        db.add(
            BatchLedger(
                facility_id=fac.id,
                drug_id=drug.id,
                batch_no=payload.batch_no,
                mfg_date=payload.mfg_date,
                expiry_date=payload.expiry_date,
                qc_status=qc,
                qc_lab_ref=payload.qc_lab_ref,
                usable_units=payload.units,
                reserved_units=0,
                protected_reserve_units=int(payload.daily_burn_rate * 2),
                daily_burn_rate=payload.daily_burn_rate,
                observed_at=now_utc,
                provenance="DVDMS_EXPORT_IMPORT",
            )
        )
        after_qty = payload.units

    write_audit_ledger(
        db,
        actor_id=payload.actor_id,
        actor_role=payload.actor_role,
        facility_scope=f"{clean_district} | {fac.facility_code}",
        action="SUPPLIER_PO_RECEIPT",
        voucher_no=payload.po_no,
        entity_type="BatchLedger",
        entity_id=f"{fac.facility_code}:{payload.batch_no}",
        before_qty=before_qty,
        after_qty=after_qty,
        summary=f"Received {payload.units} units against {payload.po_no} from {payload.supplier_name} ({qc})",
        payload={"district": clean_district, "supplier": payload.supplier_name},
    )
    db.commit()
    event_broker.publish("SUPPLIER_PO_RECEIPT", clean_district, f"PO {payload.po_no} received {payload.units} units at {fac.facility_code}")
    return {"status": "ok", "po_no": payload.po_no, "batch_no": payload.batch_no, "qc_status": qc}


@router.post("/ddc-dispense")
def ddc_fefo_dispense(payload: DdcDispenseRequest, db: Session = Depends(get_db)) -> dict:
    """Last-mile Drug Distribution Counter (DDC) dispensing using strict FEFO batch deduction."""
    clean_district = payload.district.split(",")[0].strip()
    fac = (
        db.query(FacilityMaster)
        .filter(
            FacilityMaster.state_ut_name == payload.state,
            FacilityMaster.district_name == clean_district,
            FacilityMaster.facility_code == payload.facility_code,
        )
        .first()
    )
    if not fac:
        raise HTTPException(status_code=404, detail=f"Facility {payload.facility_code} not found")
    drug = db.query(DrugMaster).filter(DrugMaster.edl_code == payload.edl_code).first()
    if not drug:
        raise HTTPException(status_code=404, detail=f"Drug {payload.edl_code} not found")

    today = date.today()
    candidates = sort_batches_fefo(
        db.query(BatchLedger)
        .filter(
            BatchLedger.facility_id == fac.id,
            BatchLedger.drug_id == drug.id,
            BatchLedger.qc_status == "RELEASED",
            BatchLedger.expiry_date > today,
        )
        .all()
    )
    total_avail = sum(b.free_usable_units for b in candidates)
    if payload.quantity > total_avail:
        raise HTTPException(
            status_code=400,
            detail=f"Insufficient released non-expired stock at {fac.facility_code}: requested {payload.quantity}, available {total_avail}",
        )

    rem = payload.quantity
    deducted: List[str] = []
    before_total = sum(b.usable_units for b in candidates)
    for b in candidates:
        if rem <= 0:
            break
        free = b.free_usable_units
        if free <= 0:
            continue
        take = min(free, rem)
        b.usable_units -= take
        b.observed_at = datetime.now(timezone.utc)
        rem -= take
        deducted.append(f"{b.batch_no}:{take}")

    after_total = before_total - payload.quantity
    ddc_voucher = f"DDC-{uuid.uuid4().hex[:8].upper()}"
    write_audit_ledger(
        db,
        actor_id=payload.actor_id,
        actor_role=payload.actor_role,
        facility_scope=f"{clean_district} | {fac.facility_code}",
        action="DDC_FEFO_DISPENSE",
        voucher_no=ddc_voucher,
        entity_type="BatchLedger",
        entity_id=f"{fac.facility_code}:{drug.edl_code}",
        before_qty=before_total,
        after_qty=after_total,
        summary=f"DDC Token {payload.opd_token}: dispensed {payload.quantity} {drug.edl_code} FEFO ({', '.join(deducted)})",
        payload={"district": clean_district, "opd_token": payload.opd_token},
    )
    db.commit()
    event_broker.publish("DDC_FEFO_DISPENSE", clean_district, f"{fac.facility_code} dispensed {payload.quantity} {drug.edl_code} ({payload.opd_token})")
    return {"status": "ok", "ddc_voucher": ddc_voucher, "batches_used": deducted}


@router.post("/stock/adjust")
def adjust_stock(payload: StockAdjustPayload, db: Session = Depends(get_db)) -> dict:
    """Record dispensing (-units) or physical verification adjustment on a specific batch."""
    clean_district = payload.district.split(",")[0].strip()
    fac = (
        db.query(FacilityMaster)
        .filter(
            FacilityMaster.state_ut_name == payload.state,
            FacilityMaster.district_name == clean_district,
            FacilityMaster.facility_code == payload.facility_code,
        )
        .first()
    )
    if not fac:
        raise HTTPException(status_code=404, detail=f"Facility {payload.facility_code} not found")
    drug = db.query(DrugMaster).filter(DrugMaster.edl_code == payload.edl_code).first()
    if not drug:
        raise HTTPException(status_code=404, detail=f"Drug {payload.edl_code} not found")
    batch = (
        db.query(BatchLedger)
        .filter(
            BatchLedger.facility_id == fac.id,
            BatchLedger.drug_id == drug.id,
            BatchLedger.batch_no == payload.batch_no,
        )
        .first()
    )
    if not batch:
        raise HTTPException(status_code=404, detail=f"Batch {payload.batch_no} not found")
    if batch.expiry_date <= date.today() or batch.qc_status != "RELEASED":
        raise HTTPException(status_code=400, detail="Cannot adjust stock on an expired or quarantined batch")

    before_qty = batch.usable_units
    next_usable = before_qty + payload.delta_units
    if next_usable < batch.reserved_units:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot reduce usable units below reserved ({batch.reserved_units})",
        )

    batch.usable_units = next_usable
    batch.observed_at = datetime.now(timezone.utc)
    write_audit_ledger(
        db,
        actor_id=payload.actor_id,
        actor_role=payload.actor_role,
        facility_scope=f"{clean_district} | {fac.facility_code}",
        action="DISPENSE_OR_ADJUST",
        entity_type="BatchLedger",
        entity_id=f"{fac.facility_code}:{batch.batch_no}",
        before_qty=before_qty,
        after_qty=next_usable,
        summary=f"{fac.facility_code} {drug.edl_code} ({batch.batch_no}): {before_qty} -> {next_usable} ({payload.reason})",
        payload={"district": clean_district},
    )
    db.commit()
    event_broker.publish("STOCK_ADJUST", clean_district, f"{fac.facility_code} {batch.batch_no} adjusted to {next_usable}")
    return {"status": "ok", "usable_units": batch.usable_units}


@router.post("/stock/qc")
def update_batch_qc_status(payload: QcUpdateRequest, db: Session = Depends(get_db)) -> dict:
    """DVDMS Quality Control desk: set batch to RELEASED or QUARANTINE."""
    batch = db.query(BatchLedger).filter(BatchLedger.id == payload.batch_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    if batch.expiry_date <= date.today():
        raise HTTPException(status_code=400, detail="Expired batches cannot be released; use Condemn / Write-Off instead")

    next_status = payload.qc_status.strip().upper()
    if next_status not in ("RELEASED", "QUARANTINE"):
        raise HTTPException(status_code=400, detail="Invalid QC status (use RELEASED or QUARANTINE)")

    fac = db.query(FacilityMaster).filter(FacilityMaster.id == batch.facility_id).first()
    district_name = fac.district_name if fac else "DISTRICT"
    batch.qc_status = next_status
    batch.qc_lab_ref = payload.qc_lab_ref
    write_audit_ledger(
        db,
        actor_id=payload.actor_id,
        actor_role=payload.actor_role,
        facility_scope=f"{district_name} | {fac.facility_code if fac else ''}",
        action="QC_STATUS_UPDATE",
        entity_type="BatchLedger",
        entity_id=batch.batch_no,
        summary=f"Set QC status of batch {batch.batch_no} to {next_status} (Ref: {payload.qc_lab_ref})",
        payload={"district": district_name},
    )
    db.commit()
    event_broker.publish("QC_STATUS_UPDATE", district_name, f"Batch {batch.batch_no} -> {next_status}")
    return {"status": "ok", "batch_no": batch.batch_no, "qc_status": batch.qc_status}


@router.post("/stock/condemn")
def condemn_batch_stock(payload: CondemnBatchRequest, db: Session = Depends(get_db)) -> dict:
    """DVDMS Condemnation desk: formally write off EXPIRED or QUARANTINED stock."""
    batch = db.query(BatchLedger).filter(BatchLedger.id == payload.batch_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")
    if batch.reserved_units:
        raise HTTPException(409, "Resolve the reservation before writing off this batch")
    if batch.expiry_date > date.today() and batch.qc_status == "RELEASED":
        raise HTTPException(status_code=400, detail="Only EXPIRED or QUARANTINED batches can be condemned")

    fac = db.query(FacilityMaster).filter(FacilityMaster.id == batch.facility_id).first()
    district_name = fac.district_name if fac else "DISTRICT"
    before_qty = batch.usable_units
    cndm_voucher = f"CNDM-{uuid.uuid4().hex[:8].upper()}"
    batch.usable_units = 0
    batch.reserved_units = 0
    batch.qc_status = "CONDEMNED"
    write_audit_ledger(
        db,
        actor_id=payload.actor_id,
        actor_role=payload.actor_role,
        facility_scope=f"{district_name} | {fac.facility_code if fac else ''}",
        action="CONDEMN_BATCH",
        voucher_no=cndm_voucher,
        entity_type="BatchLedger",
        entity_id=batch.batch_no,
        before_qty=before_qty,
        after_qty=0,
        summary=f"Condemned {before_qty} units of {batch.batch_no} ({payload.reason})",
        payload={"district": district_name},
    )
    db.commit()
    event_broker.publish("CONDEMN_BATCH", district_name, f"Condemned batch {batch.batch_no} ({cndm_voucher})")
    return {"status": "ok", "condemn_voucher": cndm_voucher}


@router.get("/indents")
def list_facility_indents(
    state: str = Query(default="Karnataka"),
    district: str = Query(default="Raichur"),
    db: Session = Depends(get_db),
) -> dict:
    """List online shortage indents submitted by facilities."""
    clean_district = district.split(",")[0].strip()
    facilities = ensure_district_facilities_and_stock(db, state=state, district=clean_district)
    fac_by_id = {f.id: f for f in facilities}
    drug_by_id = {d.id: d for d in db.query(DrugMaster).all()}
    indents = (
        db.query(ShortageIndent)
        .filter(ShortageIndent.facility_id.in_(list(fac_by_id.keys())))
        .order_by(ShortageIndent.created_at.desc())
        .all()
    )
    return {
        "indents": [
            {
                "id": i.id,
                "indent_code": i.indent_no,
                "facility_code": fac_by_id[i.facility_id].facility_code,
                "facility_name": fac_by_id[i.facility_id].facility_name,
                "edl_code": drug_by_id[i.drug_id].edl_code,
                "medicine_name": f"{drug_by_id[i.drug_id].generic_name} {drug_by_id[i.drug_id].strength}",
                "requested_units": i.shortage_units,
                "priority": i.priority,
                "remarks": i.remarks,
                "status": i.status,
                "requested_by": i.requested_by,
                "created_at": i.created_at.isoformat(),
            }
            for i in indents
        ]
    }


@router.post("/indents")
def submit_facility_indent(payload: IndentCreateRequest, db: Session = Depends(get_db)) -> dict:
    """Submit a DVDMS online shortage indent from a facility."""
    clean_district = payload.district.split(",")[0].strip()
    fac = (
        db.query(FacilityMaster)
        .filter(
            FacilityMaster.state_ut_name == payload.state,
            FacilityMaster.district_name == clean_district,
            FacilityMaster.facility_code == payload.facility_code,
        )
        .first()
    )
    if not fac:
        raise HTTPException(status_code=404, detail=f"Facility {payload.facility_code} not found")
    drug = db.query(DrugMaster).filter(DrugMaster.edl_code == payload.edl_code).first()
    if not drug:
        raise HTTPException(status_code=404, detail=f"Drug {payload.edl_code} not found")

    now_utc = datetime.now(timezone.utc)
    indent_no = f"IND-{uuid.uuid4().hex[:8].upper()}"
    db.add(
        ShortageIndent(
            indent_no=indent_no,
            facility_id=fac.id,
            drug_id=drug.id,
            shortage_units=payload.requested_units,
            need_by_date=now_utc + timedelta(hours=24),
            next_routine_supply_date=now_utc + timedelta(days=10),
            priority=payload.priority.upper(),
            remarks=payload.remarks,
            status="OPEN",
            requested_by=payload.requested_by,
        )
    )
    write_audit_ledger(
        db,
        actor_id=payload.requested_by,
        actor_role="Facility Indent Officer",
        facility_scope=f"{clean_district} | {fac.facility_code}",
        action="SUBMIT_INDENT",
        voucher_no=indent_no,
        entity_type="ShortageIndent",
        entity_id=indent_no,
        after_qty=payload.requested_units,
        summary=f"{fac.facility_code} submitted {payload.priority} indent for {payload.requested_units} units of {drug.edl_code}",
        payload={"district": clean_district},
    )
    db.commit()
    event_broker.publish("SUBMIT_INDENT", clean_district, f"{fac.facility_code} submitted indent {indent_no}")
    return {"status": "ok", "indent_code": indent_no}


@router.post("/indents/{indent_id}/issue")
def issue_warehouse_against_indent(
    indent_id: int,
    payload: IssueIndentRequest,
    db: Session = Depends(get_db),
) -> dict:
    """Warehouse Desk: Directly issue & dispatch FEFO stock from DDW against an OPEN indent."""
    indent = db.query(ShortageIndent).filter(ShortageIndent.id == indent_id).first()
    if not indent:
        raise HTTPException(status_code=404, detail="Indent not found")
    if indent.status != "OPEN":
        raise HTTPException(status_code=400, detail=f"Indent is already in status '{indent.status}'")

    rec_fac = db.query(FacilityMaster).filter(FacilityMaster.id == indent.facility_id).first()
    donor_fac = (
        db.query(FacilityMaster)
        .filter(
            FacilityMaster.district_name == rec_fac.district_name,
            FacilityMaster.facility_code == payload.donor_facility_code,
        )
        .first()
    )
    drug = db.query(DrugMaster).filter(DrugMaster.id == indent.drug_id).first()
    if not donor_fac or not rec_fac or not drug:
        raise HTTPException(status_code=404, detail="Facility or drug metadata missing")
    if donor_fac.id == rec_fac.id:
        raise HTTPException(400, "Choose another donor facility")
    if drug.storage_type == "2_TO_8C" and not rec_fac.cold_chain_capable:
        raise HTTPException(status_code=400, detail="Cold-chain mismatch: destination lacks 2–8°C storage")

    today = date.today()
    batches = sort_batches_fefo(
        db.query(BatchLedger)
        .filter(
            BatchLedger.facility_id == donor_fac.id,
            BatchLedger.drug_id == drug.id,
            BatchLedger.qc_status == "RELEASED",
            BatchLedger.expiry_date > today,
        )
        .all()
    )
    chosen = next((b for b in batches if (b.free_usable_units - b.protected_reserve_units) > 0), None)
    if not chosen:
        raise HTTPException(status_code=400, detail=f"No spare released stock above reserve at {donor_fac.facility_code}")

    max_spare = chosen.free_usable_units - chosen.protected_reserve_units
    qty = min(max_spare, indent.shortage_units)
    route = get_road_route(donor_fac.lat, donor_fac.lng, rec_fac.lat, rec_fac.lng)
    now_utc = datetime.now(timezone.utc)
    vch = TransferVoucher(
        voucher_no=f"VCH-{uuid.uuid4().hex[:8].upper()}",
        event_id=f"IND-ISSUE-{indent.id}-{uuid.uuid4().hex[:6]}",
        indent_id=indent.id,
        donor_facility_id=donor_fac.id,
        recipient_facility_id=rec_fac.id,
        batch_id=chosen.id,
        offered_units=qty,
        transport_mode="COLD_CHAIN_VAN" if drug.storage_type == "2_TO_8C" else "AMBIENT_VAN",
        cold_chain_verified=True,
        distance_km=route.distance_km,
        eta_minutes=route.eta_minutes,
        need_by_datetime=indent.need_by_date,
        arrival_datetime=now_utc + timedelta(minutes=route.eta_minutes),
        status="PENDING",
        decision_reason=f"Issued against Online Indent {indent.indent_no}",
    )
    db.add(vch)
    db.flush()

    approve_voucher(
        db,
        vch.id,
        approved_units=qty,
        event_id=f"EVT-APP-{vch.id}",
        actor_id=payload.actor_id,
        actor_role=payload.actor_role,
        decision_reason=f"Warehouse issue against {indent.indent_no}",
    )
    dispatch_voucher(
        db,
        vch.id,
        carrier_info="DDW Express Supply Van",
        event_id=f"EVT-DISP-{vch.id}",
        actor_id=payload.actor_id,
        actor_role=payload.actor_role,
    )
    indent.status = "PLANNED"
    db.commit()
    event_broker.publish("ISSUE_INDENT", rec_fac.district_name, f"Issued {qty} {drug.edl_code} against {indent.indent_no}")
    return {"status": "ok", "voucher_no": vch.voucher_no, "challan_no": vch.challan_no, "issued_units": qty}


@router.post("/stock/import")
async def upload_dvdms_stock(
    file: UploadFile = File(...),
    state: str = Form(default="Karnataka"),
    district: str = Form(default="Raichur"),
    actor_id: str = Form(default="USR-CMHO-01"),
    actor_role: str = Form(default="District Approving Officer"),
    allow_duplicate: bool = Form(default=False),
    db: Session = Depends(get_db),
) -> dict:
    """Import DVDMS/e-Aushadhi CSV or XLSX export tagged DVDMS_EXPORT_IMPORT."""
    content = await file.read()
    res = import_dvdms_stock_file(
        db,
        filename=file.filename or "dvdms_stock.csv",
        content=content,
        state=state,
        district=district,
        actor_id=actor_id,
        actor_role=actor_role,
        allow_duplicate=allow_duplicate,
    )
    event_broker.publish("DVDMS_CSV_IMPORT", district.split(",")[0].strip(), res["message"])
    return res


@router.get("/stock/sample-csv", response_class=PlainTextResponse)
def download_sample_dvdms_csv() -> PlainTextResponse:
    """Download a guaranteed-valid sample DVDMS/e-Aushadhi CSV."""
    sample = "\n".join(
        [
            "facility_code,edl_code,batch_no,mfg_date,expiry_date,qc_status,usable_units,reserved_units,protected_reserve_units,daily_burn_rate",
            "WH-01,EDL-001,KA-PCM-2027A,2026-09-01,2027-08-30,RELEASED,2600,0,400,75",
            "DH-01,EDL-001,KA-PCM-DH1,2026-08-15,2027-07-15,RELEASED,950,0,200,35",
            "PHC-01,EDL-001,KA-PCM-P01,2026-07-10,2027-06-20,RELEASED,75,0,25,42",
            "WH-01,EDL-005,KA-INS-2027C,2026-10-01,2027-09-01,RELEASED,300,0,60,6",
        ]
    )
    return PlainTextResponse(
        content=sample,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="ayugrid_sample_dvdms.csv"'},
    )


@router.post("/medgemma-check")
def run_medgemma_check(payload: MedGemmaCheckRequest, db: Session = Depends(get_db)) -> dict:
    """Assistive MedGemma EDL verification before human confirmation."""
    ensure_geo_and_drug_masters(db)
    res = verify_register_entry(db, payload.raw_medicine_name)
    write_audit_ledger(
        db,
        actor_id="MEDGEMMA-ASSIST",
        actor_role="Assistive AI",
        facility_scope="DISTRICT",
        action="MEDGEMMA_CHECK",
        entity_type="DrugMaster",
        entity_id=res.standardized_edl_code or "UNMATCHED",
        summary=f"MedGemma check '{res.raw_input}' -> {res.status} ({res.verification_source})",
    )
    db.commit()
    return {
        "raw_input": res.raw_input,
        "standardized_edl_code": res.standardized_edl_code,
        "canonical_name": res.canonical_name,
        "storage_suitability": res.storage_suitability,
        "clinical_note": res.clinical_note,
        "status": res.status,
        "verification_source": res.verification_source,
        "requires_human_confirmation": res.requires_human_confirmation,
    }


@router.post("/medgemma-commit")
def commit_field_verified_stock(payload: MedGemmaCommitRequest, db: Session = Depends(get_db)) -> dict:
    """Human-confirmed commit tagged FIELD_VERIFIED_COUNT in BatchLedger."""
    payload.batch_no = payload.batch_no.strip()
    if not payload.batch_no or payload.usable_units <= 0 or payload.expiry_date <= date.today():
        raise HTTPException(status_code=422, detail="Check batch, positive quantity and future expiry.")
    clean_district = payload.district.split(",")[0].strip()
    fac = (
        db.query(FacilityMaster)
        .filter(
            FacilityMaster.state_ut_name == payload.state,
            FacilityMaster.district_name == clean_district,
            FacilityMaster.facility_code == payload.facility_code,
        )
        .first()
    )
    if not fac:
        raise HTTPException(status_code=404, detail=f"Facility {payload.facility_code} not found")
    drug = db.query(DrugMaster).filter(DrugMaster.edl_code == payload.edl_code).first()
    if not drug:
        raise HTTPException(status_code=404, detail=f"Drug {payload.edl_code} not found")

    existing = (
        db.query(BatchLedger)
        .filter(
            BatchLedger.facility_id == fac.id,
            BatchLedger.drug_id == drug.id,
            BatchLedger.batch_no == payload.batch_no,
        )
        .first()
    )
    now_utc = datetime.now(timezone.utc)
    before_qty = existing.usable_units if existing else 0
    if existing:
        if existing.expiry_date != payload.expiry_date or existing.qc_status != "RELEASED":
            raise HTTPException(status_code=409, detail="Check existing batch expiry and release status.")
        existing.usable_units += payload.usable_units
        existing.expiry_date = payload.expiry_date
        existing.observed_at = now_utc
        existing.provenance = "FIELD_VERIFIED_COUNT"
        after_qty = existing.usable_units
    else:
        db.add(
            BatchLedger(
                facility_id=fac.id,
                drug_id=drug.id,
                batch_no=payload.batch_no,
                expiry_date=payload.expiry_date,
                qc_status="RELEASED",
                usable_units=payload.usable_units,
                reserved_units=0,
                protected_reserve_units=max(0, int(payload.daily_burn_rate * 2)),
                daily_burn_rate=payload.daily_burn_rate,
                observed_at=now_utc,
                provenance="FIELD_VERIFIED_COUNT",
            )
        )
        after_qty = payload.usable_units

    write_audit_ledger(
        db,
        actor_id=payload.actor_id,
        actor_role=payload.actor_role,
        facility_scope=f"{clean_district} | {fac.facility_code}",
        action="FIELD_VERIFIED_COMMIT",
        entity_type="BatchLedger",
        entity_id=f"{fac.facility_code}:{payload.batch_no}",
        before_qty=before_qty,
        after_qty=after_qty,
        summary=f"Confirmed & saved {payload.usable_units} units of {drug.edl_code} ({payload.batch_no}) at {fac.facility_code}",
        payload={"verification_source": payload.verification_source, "district": clean_district},
    )
    db.commit()
    event_broker.publish("FIELD_VERIFIED_COMMIT", clean_district, f"Saved {payload.usable_units} units at {fac.facility_code}")
    return {"status": "ok", "facility_code": fac.facility_code, "edl_code": drug.edl_code}
