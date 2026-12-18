"""Transportation operations endpoints: dispatch, in-transit challan tracking, and receipt."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.cmo_ops import serialize_voucher
from app.database import get_db
from app.models import TransferVoucher
from app.services.directory_loader import ensure_district_facilities_and_stock
from app.services.realtime_events import event_broker
from app.services.voucher_workflow import dispatch_voucher, receive_voucher

router = APIRouter(prefix="/api/transport", tags=["transport"])


class DispatchPayload(BaseModel):
    carrier_name: str = "Cold-Chain Van KA-36-G-0114"
    event_id: str
    actor_id: str = "USR-WHC-02"
    actor_role: str = "Warehouse Controller (DDW)"


class ReceivePayload(BaseModel):
    received_units: int = Field(..., ge=0)
    event_id: str
    actor_id: str = "USR-PHC-04"
    actor_role: str = "PHC / Facility Pharmacist"
    decision_reason: str = "Physical receipt confirmed"


@router.get("/routes")
def list_transport_routes(
    state: str = Query(default="Karnataka"),
    district: str = Query(default="Raichur"),
    db: Session = Depends(get_db),
) -> dict:
    """List transfer vouchers with road polylines and cold-chain verification."""
    clean_district = district.split(",")[0].strip()
    facilities = ensure_district_facilities_and_stock(db, state=state, district=clean_district)
    fac_ids = [f.id for f in facilities]
    vouchers = (
        db.query(TransferVoucher)
        .filter(TransferVoucher.donor_facility_id.in_(fac_ids))
        .order_by(TransferVoucher.created_at.desc())
        .all()
    )
    return {
        "state": state,
        "district": clean_district,
        "routes": [serialize_voucher(db, v) for v in vouchers],
    }


@router.post("/routes/{voucher_id}/dispatch")
def transport_dispatch(
    voucher_id: int,
    payload: DispatchPayload,
    db: Session = Depends(get_db),
) -> dict:
    try:
        v = dispatch_voucher(
            db,
            voucher_id,
            carrier_info=payload.carrier_name,
            event_id=payload.event_id,
            actor_id=payload.actor_id,
            actor_role=payload.actor_role,
        )
        res = serialize_voucher(db, v)
        event_broker.publish("DISPATCH_VOUCHER", "DISTRICT", f"Dispatched {v.voucher_no} (Challan {v.challan_no})")
        return res
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/routes/{voucher_id}/receive")
def transport_receive(
    voucher_id: int,
    payload: ReceivePayload,
    db: Session = Depends(get_db),
) -> dict:
    try:
        v = receive_voucher(
            db,
            voucher_id,
            received_units=payload.received_units,
            event_id=payload.event_id,
            actor_id=payload.actor_id,
            actor_role=payload.actor_role,
            decision_reason=payload.decision_reason,
        )
        res = serialize_voucher(db, v)
        event_broker.publish("RECEIVE_VOUCHER", "DISTRICT", f"Received {v.received_units}/{v.approved_units} units on {v.voucher_no}")
        return res
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
