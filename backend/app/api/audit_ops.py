"""Audit ledger query and JSON/CSV export endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.services.audit_service import export_audit_csv_text, list_audit_records

router = APIRouter(prefix="/api/audit", tags=["audit"])


@router.get("/logs")
def get_audit_logs(
    action: str = Query(default="ALL"),
    actor_id: str = Query(default="ALL"),
    district: str = Query(default="ALL"),
    limit: int = Query(default=200, ge=1, le=500),
    db: Session = Depends(get_db),
) -> dict:
    """Return chronological append-only audit ledger with optional district & action filters."""
    records = list_audit_records(db, action=action, actor_id=actor_id, limit=limit)
    clean_dist = district.split(",")[0].strip().lower()
    if district != "ALL" and clean_dist:
        records = [
            r
            for r in records
            if (clean_dist in r.facility_scope.lower())
            or (clean_dist in r.entity_id.lower())
            or (clean_dist in r.summary.lower())
            or (clean_dist in r.payload_json.lower())
        ]
    return {
        "total": len(records),
        "logs": [
            {
                "id": r.id,
                "audit_code": r.audit_no,
                "created_at": r.timestamp.isoformat(),
                "actor_id": r.actor_id,
                "actor_role": r.actor_role,
                "facility_scope": r.facility_scope,
                "action": r.action,
                "voucher_no": r.voucher_no,
                "entity_type": r.entity_type,
                "entity_id": r.entity_id,
                "before_qty": r.before_qty,
                "after_qty": r.after_qty,
                "summary": r.summary,
                "payload_json": r.payload_json,
            }
            for r in records
        ],
    }


@router.get("/export.csv", response_class=PlainTextResponse)
def export_audit_csv(db: Session = Depends(get_db)) -> PlainTextResponse:
    """Export audit ledger as CSV."""
    records = list_audit_records(db, limit=500)
    return PlainTextResponse(
        content=export_audit_csv_text(records),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="ayugrid_audit_ledger.csv"'},
    )
