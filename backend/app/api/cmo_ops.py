"""CMO operations endpoints: district shortage radar, OR-Tools solver, and voucher approvals."""

from __future__ import annotations

from datetime import date, timedelta
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import BatchLedger, DrugMaster, FacilityMaster, TransferVoucher
from app.services.directory_loader import ensure_district_facilities_and_stock
from app.services.realtime_events import event_broker
from app.services.redistribution_solver import run_district_redistribution
from app.services.stock_math import classify_stock_status, compute_days_of_cover
from app.services.transport_router import get_road_route
from app.services.voucher_workflow import approve_voucher, reject_voucher

router = APIRouter(prefix="/api/cmo", tags=["cmo"])

_BENCHMARK_CACHE: dict[tuple, dict] = {}


class OptimizeRequest(BaseModel):
    state: str = "Karnataka"
    district: str = "Raichur"
    horizon_days: float = 7.0
    actor_id: str = "USR-CMHO-01"
    actor_role: str = "District Approving Officer (CMHO / CMO)"


class ApprovePayload(BaseModel):
    approved_units: int | None = None
    event_id: str
    actor_id: str = "USR-CMHO-01"
    actor_role: str = "District Approving Officer (CMHO / CMO)"
    decision_reason: str = "Approved by CMO"


class RejectPayload(BaseModel):
    event_id: str
    actor_id: str = "USR-CMHO-01"
    actor_role: str = "District Approving Officer (CMHO / CMO)"
    decision_reason: str = "Rejected by CMO"


def serialize_voucher(
    db: Session,
    v: TransferVoucher,
    fac_by_id: dict[int, FacilityMaster] | None = None,
    drug_by_id: dict[int, DrugMaster] | None = None,
    batch_by_id: dict[int, BatchLedger] | None = None,
) -> dict:
    donor = fac_by_id.get(v.donor_facility_id) if fac_by_id is not None else db.query(FacilityMaster).filter(FacilityMaster.id == v.donor_facility_id).first()
    rec = fac_by_id.get(v.recipient_facility_id) if fac_by_id is not None else db.query(FacilityMaster).filter(FacilityMaster.id == v.recipient_facility_id).first()
    batch = batch_by_id.get(v.batch_id) if batch_by_id is not None else db.query(BatchLedger).filter(BatchLedger.id == v.batch_id).first()
    drug = (
        drug_by_id.get(batch.drug_id)
        if (batch is not None and drug_by_id is not None)
        else (db.query(DrugMaster).filter(DrugMaster.id == batch.drug_id).first() if batch else None)
    )
    road = get_road_route(donor.lat, donor.lng, rec.lat, rec.lng) if donor and rec else None
    coords = road.coordinates if road else []

    return {
        "id": v.id,
        "transfer_code": v.voucher_no,
        "event_id": v.event_id,
        "donor_code": donor.facility_code if donor else "",
        "donor_name": donor.facility_name if donor else "",
        "donor_lat": donor.lat if donor else 0.0,
        "donor_lng": donor.lng if donor else 0.0,
        "recipient_code": rec.facility_code if rec else "",
        "recipient_name": rec.facility_name if rec else "",
        "recipient_lat": rec.lat if rec else 0.0,
        "recipient_lng": rec.lng if rec else 0.0,
        "batch_no": batch.batch_no if batch else "",
        "edl_code": drug.edl_code if drug else "",
        "medicine_name": f"{drug.generic_name} {drug.strength}" if drug else "",
        "storage_type": drug.storage_type if drug else "AMBIENT",
        "offered_units": v.offered_units,
        "approved_units": v.approved_units,
        "received_units": v.received_units,
        "discrepancy_units": v.discrepancy_units,
        "transport_mode": v.transport_mode,
        "cold_chain_verified": v.cold_chain_verified,
        "distance_km": v.distance_km,
        "eta_minutes": v.eta_minutes,
        "challan_no": v.challan_no,
        "carrier_name": v.carrier_info,
        "status": v.status,
        "hold_reason_code": v.hold_reason_code,
        "hold_reason": v.hold_reason,
        "decision_reason": v.decision_reason,
        "route_coordinates": coords,
        "route_source": road.route_source if road else "unavailable",
    }


@router.get("/overview")
def get_cmo_overview(
    state: str = Query(default="Karnataka"),
    district: str = Query(default="Raichur"),
    db: Session = Depends(get_db),
) -> dict:
    """Return district shortage alerts, near-expiry alerts, and redistribution vouchers."""
    clean_district = district.split(",")[0].strip()
    facilities = ensure_district_facilities_and_stock(db, state=state, district=clean_district)
    fac_by_id = {f.id: f for f in facilities}
    drug_by_id = {d.id: d for d in db.query(DrugMaster).all()}
    batches = db.query(BatchLedger).filter(BatchLedger.facility_id.in_(list(fac_by_id.keys()))).all()

    today = date.today()
    cutoff = today + timedelta(days=90)
    shortage_alerts: List[dict] = []
    near_expiry_alerts: List[dict] = []

    for b in batches:
        fac = fac_by_id[b.facility_id]
        drug = drug_by_id[b.drug_id]
        is_expired = b.expiry_date <= today
        cov = compute_days_of_cover(b.free_usable_units, b.daily_burn_rate)
        status = classify_stock_status(cov, b.qc_status, is_expired)
        if status in ("CRITICAL", "LOW") and b.daily_burn_rate > 0:
            shortage_alerts.append(
                {
                    "facility_code": fac.facility_code,
                    "facility_name": fac.facility_name,
                    "edl_code": drug.edl_code,
                    "medicine_name": f"{drug.generic_name} {drug.strength}",
                    "usable_units": b.usable_units,
                    "daily_burn_rate": b.daily_burn_rate,
                    "coverage_days": cov,
                    "status": status,
                }
            )
        if (b.expiry_date <= cutoff or b.qc_status != "RELEASED") and b.qc_status != "CONDEMNED" and b.usable_units > 0:
            near_expiry_alerts.append(
                {
                    "facility_code": fac.facility_code,
                    "edl_code": drug.edl_code,
                    "medicine_name": f"{drug.generic_name} {drug.strength}",
                    "batch_no": b.batch_no,
                    "expiry_date": b.expiry_date.isoformat(),
                    "qc_status": b.qc_status,
                    "usable_units": b.usable_units,
                    "is_expired": is_expired,
                }
            )

    batch_by_id = {b.id: b for b in batches}
    vouchers = (
        db.query(TransferVoucher)
        .filter(TransferVoucher.donor_facility_id.in_(list(fac_by_id.keys())))
        .order_by(TransferVoucher.created_at.desc())
        .all()
    )
    # Cache non-mutating dry-run benchmark by live batch state fingerprint for fast idle polling
    cache_key = (
        state,
        clean_district,
        tuple((b.id, b.usable_units, b.reserved_units, b.qc_status, round(b.daily_burn_rate, 2)) for b in batches),
    )
    bench = _BENCHMARK_CACHE.get(cache_key)
    if bench is None:
        dry = run_district_redistribution(
            db,
            state=state,
            district=clean_district,
            horizon_days=7.0,
            persist_orders=False,
        )
        bench = dry["benchmark"]
        if len(_BENCHMARK_CACHE) > 64:
            _BENCHMARK_CACHE.clear()
        _BENCHMARK_CACHE[cache_key] = bench
    return {
        "state": state,
        "district": clean_district,
        "shortage_alerts": shortage_alerts,
        "near_expiry_alerts": near_expiry_alerts,
        "benchmark": bench,
        "transfers": [
            serialize_voucher(db, v, fac_by_id=fac_by_id, drug_by_id=drug_by_id, batch_by_id=batch_by_id)
            for v in vouchers
        ],
    }


@router.post("/optimize")
def run_cmo_optimizer(payload: OptimizeRequest, db: Session = Depends(get_db)) -> dict:
    """Run two-stage OR-Tools solver + sequential baseline comparison."""
    active = db.query(TransferVoucher).join(
        FacilityMaster, TransferVoucher.donor_facility_id == FacilityMaster.id
    ).filter(
        FacilityMaster.state_ut_name == payload.state,
        FacilityMaster.district_name == payload.district.split(",")[0].strip(),
        TransferVoucher.status.in_(["APPROVED", "DISPATCHED", "PARTIAL_RECEIVED"]),
    ).first()
    if active:
        raise HTTPException(409, "Finish active deliveries before replacing the district plan.")
    res = run_district_redistribution(
        db,
        state=payload.state,
        district=payload.district,
        horizon_days=payload.horizon_days,
        persist_orders=True,
        actor_id=payload.actor_id,
        actor_role=payload.actor_role,
    )
    event_broker.publish("OPTIMIZE", payload.district.split(",")[0].strip(), f"Generated {res['eligible_count']} redistribution vouchers")
    overview = get_cmo_overview(state=payload.state, district=payload.district, db=db)
    return {**res, "transfers": overview["transfers"]}


@router.post("/transfers/{voucher_id}/approve")
def cmo_approve_voucher(voucher_id: int, payload: ApprovePayload, db: Session = Depends(get_db)) -> dict:
    try:
        v = approve_voucher(
            db,
            voucher_id,
            approved_units=payload.approved_units,
            event_id=payload.event_id,
            actor_id=payload.actor_id,
            actor_role=payload.actor_role,
            decision_reason=payload.decision_reason,
        )
        res = serialize_voucher(db, v)
        event_broker.publish("APPROVE_VOUCHER", res.get("donor_code", "DISTRICT"), f"Approved {v.voucher_no}")
        return res
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/transfers/{voucher_id}/reject")
def cmo_reject_voucher(voucher_id: int, payload: RejectPayload, db: Session = Depends(get_db)) -> dict:
    try:
        v = reject_voucher(
            db,
            voucher_id,
            event_id=payload.event_id,
            actor_id=payload.actor_id,
            actor_role=payload.actor_role,
            decision_reason=payload.decision_reason,
        )
        res = serialize_voucher(db, v)
        event_broker.publish("REJECT_VOUCHER", res.get("donor_code", "DISTRICT"), f"Rejected {v.voucher_no}")
        return res
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
