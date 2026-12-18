"""Stock-conserving voucher state transitions with idempotent event_id protection."""

from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.models import BatchLedger, FacilityMaster, ShortageIndent, TransferVoucher
from app.services.audit_service import find_idempotent_audit, write_audit_ledger
from app.services.stock_math import compute_donor_surplus


def approve_voucher(
    db: Session,
    voucher_id: int,
    *,
    approved_units: Optional[int],
    event_id: str,
    actor_id: str,
    actor_role: str,
    decision_reason: str,
) -> TransferVoucher:
    """Approve a PENDING voucher and reserve units on donor batch (idempotent on event_id)."""
    voucher = db.query(TransferVoucher).filter(TransferVoucher.id == voucher_id).first()
    if not voucher:
        raise LookupError(f"Voucher {voucher_id} not found")

    if find_idempotent_audit(db, "APPROVE_VOUCHER", event_id) is not None:
        return voucher

    if voucher.status != "PENDING":
        raise ValueError(f"Cannot approve voucher in status '{voucher.status}'")

    batch = db.query(BatchLedger).filter(BatchLedger.id == voucher.batch_id).first()
    if not batch:
        raise LookupError("Donor batch not found")
    if batch.qc_status != "RELEASED" or batch.expiry_date <= date.today():
        raise ValueError("Donor batch is expired or no longer released")

    qty = approved_units if approved_units is not None else voucher.offered_units
    if qty > voucher.offered_units:
        raise ValueError("Approval exceeds proposed allocation")
    if qty <= 0:
        raise ValueError("Approved units must be greater than zero")

    surplus = compute_donor_surplus(batch.free_usable_units, batch.protected_reserve_units)
    if qty > surplus:
        raise ValueError(
            f"Cannot approve {qty} units: only {surplus} spare units available above safety reserve ({batch.protected_reserve_units})"
        )

    before_reserved = batch.reserved_units
    batch.reserved_units += qty
    voucher.approved_units = qty
    voucher.status = "APPROVED"
    voucher.event_id = event_id
    voucher.decision_reason = decision_reason

    donor_fac = db.query(FacilityMaster).filter(FacilityMaster.id == voucher.donor_facility_id).first()
    dist_scope = donor_fac.district_name if donor_fac else "DISTRICT"
    write_audit_ledger(
        db,
        actor_id=actor_id,
        actor_role=actor_role,
        facility_scope=f"{dist_scope} | {donor_fac.facility_code if donor_fac else ''}",
        action="APPROVE_VOUCHER",
        voucher_no=voucher.voucher_no,
        entity_type="BatchLedger",
        entity_id=batch.batch_no,
        before_qty=before_reserved,
        after_qty=batch.reserved_units,
        summary=f"Approved & reserved {qty} units on {voucher.voucher_no}",
        payload={"event_id": event_id, "approved_units": qty},
    )
    db.commit()
    db.refresh(voucher)
    return voucher


def dispatch_voucher(
    db: Session,
    voucher_id: int,
    *,
    carrier_info: str,
    event_id: str,
    actor_id: str,
    actor_role: str,
) -> TransferVoucher:
    """Dispatch an APPROVED voucher, generate Challan No., and deduct donor stock."""
    voucher = db.query(TransferVoucher).filter(TransferVoucher.id == voucher_id).first()
    if not voucher:
        raise LookupError(f"Voucher {voucher_id} not found")

    if find_idempotent_audit(db, "DISPATCH_VOUCHER", event_id) is not None:
        return voucher

    if voucher.status != "APPROVED":
        raise ValueError(f"Cannot dispatch voucher in status '{voucher.status}'")

    batch = db.query(BatchLedger).filter(BatchLedger.id == voucher.batch_id).first()
    if not batch:
        raise LookupError("Donor batch not found")
    if batch.qc_status != "RELEASED" or batch.expiry_date <= date.today():
        raise ValueError("Donor batch is expired or no longer released")

    if batch.usable_units < voucher.approved_units or batch.reserved_units < voucher.approved_units:
        raise ValueError("Donor stock/reservation insufficient for dispatch")

    before_usable = batch.usable_units
    batch.usable_units -= voucher.approved_units
    batch.reserved_units -= voucher.approved_units
    voucher.dispatched_units = voucher.approved_units
    voucher.carrier_info = carrier_info
    voucher.challan_no = f"CHLN-{datetime.now(timezone.utc).year}-{voucher.id:05d}"
    voucher.status = "DISPATCHED"

    donor_fac = db.query(FacilityMaster).filter(FacilityMaster.id == voucher.donor_facility_id).first()
    dist_scope = donor_fac.district_name if donor_fac else "DISTRICT"
    write_audit_ledger(
        db,
        actor_id=actor_id,
        actor_role=actor_role,
        facility_scope=f"{dist_scope} | {donor_fac.facility_code if donor_fac else ''}",
        action="DISPATCH_VOUCHER",
        voucher_no=voucher.voucher_no,
        entity_type="BatchLedger",
        entity_id=batch.batch_no,
        before_qty=before_usable,
        after_qty=batch.usable_units,
        summary=f"Dispatched {voucher.dispatched_units} units (Challan {voucher.challan_no}) via {carrier_info}",
        payload={"event_id": event_id, "challan_no": voucher.challan_no},
    )
    db.commit()
    db.refresh(voucher)
    return voucher


def receive_voucher(
    db: Session,
    voucher_id: int,
    *,
    received_units: int,
    event_id: str,
    actor_id: str,
    actor_role: str,
    decision_reason: str,
) -> TransferVoucher:
    """Acknowledge receipt at destination facility with partial-receipt reconciliation."""
    voucher = db.query(TransferVoucher).filter(TransferVoucher.id == voucher_id).first()
    if not voucher:
        raise LookupError(f"Voucher {voucher_id} not found")

    if find_idempotent_audit(db, "RECEIVE_VOUCHER", event_id) is not None:
        return voucher

    if voucher.status not in ("DISPATCHED", "PARTIAL_RECEIVED"):
        raise ValueError(f"Cannot receive voucher in status '{voucher.status}'")

    outstanding = voucher.dispatched_units - voucher.received_units
    if not 0 < received_units <= outstanding:
        raise ValueError(f"Receive between 1 and {outstanding} outstanding units")

    donor_batch = db.query(BatchLedger).filter(BatchLedger.id == voucher.batch_id).first()
    if not donor_batch:
        raise LookupError("Source batch not found")

    rec_batch = (
        db.query(BatchLedger)
        .filter(
            BatchLedger.facility_id == voucher.recipient_facility_id,
            BatchLedger.drug_id == donor_batch.drug_id,
            BatchLedger.batch_no == donor_batch.batch_no,
        )
        .first()
    )
    before_qty = rec_batch.usable_units if rec_batch else 0
    if donor_batch.expiry_date <= date.today() or donor_batch.qc_status != "RELEASED":
        raise ValueError("Hold delivery for quality review")
    if rec_batch and (rec_batch.qc_status != "RELEASED" or rec_batch.expiry_date != donor_batch.expiry_date):
        raise ValueError("Destination batch requires review")
    if rec_batch:
        rec_batch.usable_units += received_units
        rec_batch.observed_at = datetime.now(timezone.utc)
        rec_batch.provenance = "DISTRICT_TRANSFER"
        after_qty = rec_batch.usable_units
    else:
        # Inherit destination facility's existing daily burn rate for this drug so coverage calculates accurately
        existing_same_drug = (
            db.query(BatchLedger)
            .filter(
                BatchLedger.facility_id == voucher.recipient_facility_id,
                BatchLedger.drug_id == donor_batch.drug_id,
                BatchLedger.daily_burn_rate > 0,
            )
            .first()
        )
        inherited_burn = existing_same_drug.daily_burn_rate if existing_same_drug else 0.0
        db.add(
            BatchLedger(
                facility_id=voucher.recipient_facility_id,
                drug_id=donor_batch.drug_id,
                batch_no=donor_batch.batch_no,
                mfg_date=donor_batch.mfg_date,
                expiry_date=donor_batch.expiry_date,
                qc_status="RELEASED",
                qc_lab_ref=donor_batch.qc_lab_ref,
                usable_units=received_units,
                reserved_units=0,
                protected_reserve_units=int(inherited_burn * 2),
                daily_burn_rate=inherited_burn,
                observed_at=datetime.now(timezone.utc),
                provenance="DISTRICT_TRANSFER",
            )
        )
        after_qty = received_units

    voucher.received_units += received_units
    discrepancy = voucher.dispatched_units - voucher.received_units
    voucher.discrepancy_units = discrepancy
    voucher.status = "RECEIVED" if discrepancy == 0 else "PARTIAL_RECEIVED"
    voucher.decision_reason = decision_reason

    if voucher.indent_id and discrepancy == 0:
        indent = db.query(ShortageIndent).filter(ShortageIndent.id == voucher.indent_id).first()
        if indent and indent.status in ("OPEN", "PLANNED"):
            indent.status = "FULFILLED"

    rec_fac = db.query(FacilityMaster).filter(FacilityMaster.id == voucher.recipient_facility_id).first()
    dist_scope = rec_fac.district_name if rec_fac else "DISTRICT"
    write_audit_ledger(
        db,
        actor_id=actor_id,
        actor_role=actor_role,
        facility_scope=f"{dist_scope} | {rec_fac.facility_code if rec_fac else ''}",
        action="RECEIVE_VOUCHER",
        voucher_no=voucher.voucher_no,
        entity_type="BatchLedger",
        entity_id=donor_batch.batch_no,
        before_qty=before_qty,
        after_qty=after_qty,
        summary=f"Received {received_units}/{voucher.approved_units} units on {voucher.voucher_no} (discrepancy: {discrepancy})",
        payload={"event_id": event_id, "received_units": received_units, "discrepancy": discrepancy},
    )
    db.commit()
    db.refresh(voucher)
    return voucher


def reject_voucher(
    db: Session,
    voucher_id: int,
    *,
    event_id: str,
    actor_id: str,
    actor_role: str,
    decision_reason: str,
) -> TransferVoucher:
    """Reject a PENDING or HELD transfer voucher."""
    voucher = db.query(TransferVoucher).filter(TransferVoucher.id == voucher_id).first()
    if not voucher:
        raise LookupError(f"Voucher {voucher_id} not found")

    if find_idempotent_audit(db, "REJECT_VOUCHER", event_id) is not None:
        return voucher

    if voucher.status not in ("PENDING", "HELD"):
        raise ValueError(f"Cannot reject voucher in status '{voucher.status}'")

    voucher.status = "REJECTED"
    voucher.decision_reason = decision_reason
    write_audit_ledger(
        db,
        actor_id=actor_id,
        actor_role=actor_role,
        facility_scope="DISTRICT",
        action="REJECT_VOUCHER",
        voucher_no=voucher.voucher_no,
        entity_type="TransferVoucher",
        entity_id=voucher.voucher_no,
        summary=f"Rejected {voucher.voucher_no}: {decision_reason}",
        payload={"event_id": event_id},
    )
    db.commit()
    db.refresh(voucher)
    return voucher
