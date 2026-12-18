"""Append-only audit trail writer and JSON/CSV exporter."""

from __future__ import annotations

import csv
import io
import json
import uuid
from typing import List, Optional

from sqlalchemy.orm import Session

from app.models import AuditLedger


def write_audit_ledger(
    db: Session,
    *,
    actor_id: str,
    actor_role: str,
    facility_scope: str = "DISTRICT",
    action: str,
    voucher_no: str = "",
    entity_type: str,
    entity_id: str,
    before_qty: Optional[int] = None,
    after_qty: Optional[int] = None,
    summary: str,
    payload: Optional[dict] = None,
) -> AuditLedger:
    """Append an immutable AuditLedger entry with optional before/after stock balances."""
    entry = AuditLedger(
        audit_no=f"AUD-{uuid.uuid4().hex[:8].upper()}",
        actor_id=actor_id,
        actor_role=actor_role,
        facility_scope=facility_scope,
        action=action,
        voucher_no=voucher_no,
        entity_type=entity_type,
        entity_id=entity_id,
        before_qty=before_qty,
        after_qty=after_qty,
        summary=summary,
        payload_json=json.dumps(payload or {}),
    )
    db.add(entry)
    return entry


def find_idempotent_audit(db: Session, action: str, event_id: str) -> Optional[AuditLedger]:
    """Return an existing AuditLedger row if event_id was already recorded for action."""
    if not event_id:
        return None
    rows = db.query(AuditLedger).filter(AuditLedger.action == action).all()
    for row in rows:
        try:
            payload = json.loads(row.payload_json or "{}")
        except ValueError:
            continue
        if payload.get("event_id") == event_id:
            return row
    return None


def list_audit_records(
    db: Session,
    *,
    action: str = "ALL",
    actor_id: str = "ALL",
    limit: int = 200,
) -> List[AuditLedger]:
    """Query audit records newest-first with optional action and actor filters."""
    query = db.query(AuditLedger)
    if action and action != "ALL":
        query = query.filter(AuditLedger.action == action)
    if actor_id and actor_id != "ALL":
        query = query.filter(AuditLedger.actor_id == actor_id)
    return query.order_by(AuditLedger.timestamp.desc(), AuditLedger.id.desc()).limit(limit).all()


def export_audit_csv_text(records: List[AuditLedger]) -> str:
    """Export audit records to CSV format."""
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "audit_no",
            "timestamp_utc",
            "actor_id",
            "actor_role",
            "facility_scope",
            "action",
            "voucher_no",
            "entity_type",
            "entity_id",
            "before_qty",
            "after_qty",
            "summary",
        ]
    )
    for r in records:
        writer.writerow(
            [
                r.audit_no,
                r.timestamp.isoformat(),
                r.actor_id,
                r.actor_role,
                r.facility_scope,
                r.action,
                r.voucher_no,
                r.entity_type,
                r.entity_id,
                "" if r.before_qty is None else r.before_qty,
                "" if r.after_qty is None else r.after_qty,
                r.summary,
            ]
        )
    return buf.getvalue()
