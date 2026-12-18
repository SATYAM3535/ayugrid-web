"""Geography & LGD public health facility directory endpoints."""

from __future__ import annotations

from datetime import date
from typing import List

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import BatchLedger
from app.services.directory_loader import (
    ensure_district_facilities_and_stock,
    get_india_directory_summary,
    import_facility_registry,
)
from app.services.stock_math import classify_stock_status, compute_days_of_cover

router = APIRouter(prefix="/api/geography", tags=["geography"])


@router.get("/directory")
def get_all_india_directory() -> dict:
    """Return LGD-tagged 28 States, 8 Union Territories, districts, and facility tiers."""
    return get_india_directory_summary()


@router.get("/facilities")
def list_district_facilities(
    state: str = Query(default="Karnataka"),
    district: str = Query(default="Raichur"),
    db: Session = Depends(get_db),
) -> dict:
    """List hierarchical facilities (DDW -> DH/SDH/CHC/PHC/HWC) with live coverage."""
    facilities = ensure_district_facilities_and_stock(db, state=state, district=district)
    fac_ids = [f.id for f in facilities]
    batches = db.query(BatchLedger).filter(BatchLedger.facility_id.in_(fac_ids)).all() if fac_ids else []

    today = date.today()
    by_fac: dict[int, list[BatchLedger]] = {}
    for b in batches:
        by_fac.setdefault(b.facility_id, []).append(b)

    out: List[dict] = []
    for f in facilities:
        f_batches = by_fac.get(f.id, [])
        active = [b for b in f_batches if b.qc_status == "RELEASED" and b.expiry_date > today]
        covs = [compute_days_of_cover(b.free_usable_units, b.daily_burn_rate) for b in active if b.daily_burn_rate > 0]
        cov_days = min(covs) if covs else (999.0 if active else 0.0)
        cov_status = classify_stock_status(cov_days) if active else "CRITICAL"
        out.append(
            {
                "id": f.id,
                "code": f.facility_code,
                "name": f.facility_name,
                "facility_type": f.facility_tier,
                "parent_warehouse_id": f.parent_warehouse_id,
                "state": f.state_ut_name,
                "district": f.district_name,
                "block": f.block_name,
                "lat": f.lat,
                "lng": f.lng,
                "cold_chain_capable": f.cold_chain_capable,
                "storage_capacity": f.storage_capacity,
                "provenance": f.provenance,
                "coverage_days": cov_days,
                "coverage_status": cov_status,
                "total_usable_units": sum(b.usable_units for b in active),
                "total_reserved_units": sum(b.reserved_units for b in active),
            }
        )

    return {"state": state, "district": district.split(",")[0].strip(), "total": len(out), "facilities": out}


@router.get("/facilities/sample-csv", response_class=PlainTextResponse)
def download_sample_facilities_csv() -> PlainTextResponse:
    """Download a guaranteed-valid sample facility directory CSV."""
    sample = "\n".join(
        [
            "facility_code,facility_name,facility_tier,state,district,block,lat,lng,cold_chain_capable,storage_capacity",
            "PHC-05,PHC Muddebihal Demo,PHC,Karnataka,Raichur,Sirwar,16.1850,77.0420,true,5000",
            "HWC-02,HWC Gabbur Sub-Centre,HWC,Karnataka,Raichur,Devadurga,16.3100,77.1100,false,1500",
        ]
    )
    return PlainTextResponse(
        content=sample,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="ayugrid_sample_facilities.csv"'},
    )


@router.post("/facilities/import")
async def upload_facilities_registry(
    file: UploadFile = File(...),
    state: str = Form(default="Karnataka"),
    district: str = Form(default="Raichur"),
    actor_id: str = Form(default="USR-CMHO-01"),
    actor_role: str = Form(default="District Approving Officer"),
    db: Session = Depends(get_db),
) -> dict:
    """Import CSV/XLSX/JSON facility list tagged GOV_PORTAL_IMPORT."""
    content = await file.read()
    return import_facility_registry(
        db,
        filename=file.filename or "facilities.csv",
        content=content,
        default_state=state,
        default_district=district,
        actor_id=actor_id,
        actor_role=actor_role,
    )
