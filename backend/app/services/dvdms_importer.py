"""Real DVDMS / e-Aushadhi CSV and XLSX stock snapshot importer."""

from __future__ import annotations

import csv
import hashlib
import io
from datetime import date, datetime, timezone
from typing import Dict, List, Optional

import openpyxl
from sqlalchemy.orm import Session

from app.models import BatchLedger, DrugMaster, FacilityMaster
from app.services.audit_service import find_idempotent_audit, write_audit_ledger
from app.services.directory_loader import ensure_geo_and_drug_masters

DVDMS_ALIASES: Dict[str, str] = {
    "facility_code": "facility_code",
    "facility_id": "facility_code",
    "facilityid": "facility_code",
    "store_name": "facility_code",
    "edl_code": "edl_code",
    "drug_code": "edl_code",
    "drug_name": "edl_code",
    "generic_name": "edl_code",
    "medicine_id": "edl_code",
    "batch_no": "batch_no",
    "batch_number": "batch_no",
    "batch": "batch_no",
    "mfg_date": "mfg_date",
    "expiry_date": "expiry_date",
    "exp_date": "expiry_date",
    "qc_status": "qc_status",
    "release_status": "qc_status",
    "qc_lab_ref": "qc_lab_ref",
    "usable_units": "usable_units",
    "available_qty": "usable_units",
    "closing_balance": "usable_units",
    "quantity": "usable_units",
    "reserved_units": "reserved_units",
    "protected_reserve_units": "protected_reserve_units",
    "reorder_level": "protected_reserve_units",
    "daily_burn_rate": "daily_burn_rate",
    "daily_consumption": "daily_burn_rate",
}


def _norm(raw: str) -> str:
    return "".join(ch for ch in raw.strip().lower() if ch.isalnum() or ch == "_")


def _parse_date(raw: object) -> date:
    if isinstance(raw, datetime):
        return raw.date()
    if isinstance(raw, date):
        return raw
    text = str(raw or "").strip()
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%Y/%m/%d"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    raise ValueError(f"Invalid expiry date '{text}' (expected YYYY-MM-DD)")


def _parse_optional_date(raw: object) -> Optional[date]:
    if not raw or str(raw).strip() == "":
        return None
    return _parse_date(raw)


def _read_rows(filename: str, content: bytes) -> List[Dict[str, object]]:
    if filename.lower().endswith(".xlsx"):
        wb = openpyxl.load_workbook(io.BytesIO(content), data_only=True)
        raw = list(wb.active.iter_rows(values_only=True))
        if not raw:
            return []
        headers = [DVDMS_ALIASES.get(_norm(str(c or "")), _norm(str(c or ""))) for c in raw[0]]
        return [
            {headers[i]: r[i] if i < len(r) else "" for i in range(len(headers))}
            for r in raw[1:]
            if any(c is not None and str(c).strip() != "" for c in r)
        ]

    raw = list(csv.reader(io.StringIO(content.decode("utf-8-sig"))))
    if not raw:
        return []
    headers = [DVDMS_ALIASES.get(_norm(c), _norm(c)) for c in raw[0]]
    return [
        {headers[i]: r[i] if i < len(r) else "" for i in range(len(headers))}
        for r in raw[1:]
        if any(c.strip() for c in r)
    ]


def import_dvdms_stock_file(
    db: Session,
    *,
    filename: str,
    content: bytes,
    state: str,
    district: str,
    actor_id: str,
    actor_role: str,
    allow_duplicate: bool = False,
) -> dict:
    """Validate and upsert a DVDMS stock CSV/XLSX snapshot with row-level error reporting."""
    ensure_geo_and_drug_masters(db)
    clean_district = district.split(",")[0].strip()
    file_hash = hashlib.sha256(content).hexdigest()

    if not allow_duplicate and find_idempotent_audit(db, "DVDMS_CSV_IMPORT", file_hash) is not None:
        return {
            "filename": filename,
            "file_hash": file_hash,
            "duplicate_upload": True,
            "total_rows": 0,
            "accepted_rows": 0,
            "rejected_rows": 0,
            "errors": [],
            "message": "Duplicate upload blocked: identical DVDMS snapshot was already ingested.",
        }

    rows = _read_rows(filename, content)
    facilities = (
        db.query(FacilityMaster)
        .filter(
            FacilityMaster.state_ut_name == state,
            FacilityMaster.district_name == clean_district,
        )
        .all()
    )
    fac_lookup = {f.facility_code.upper(): f for f in facilities}
    for f in facilities:
        fac_lookup[f.facility_name.upper()] = f

    drugs = db.query(DrugMaster).all()
    drug_lookup = {d.edl_code.upper(): d for d in drugs}
    for d in drugs:
        if d.legacy_code:
            drug_lookup[d.legacy_code.upper()] = d
        drug_lookup[d.generic_name.upper()] = d

    accepted = 0
    errors = []
    today = date.today()
    now_utc = datetime.now(timezone.utc)

    for idx, row in enumerate(rows, start=2):
        fac_key = str(row.get("facility_code") or "").strip().upper()
        drug_key = str(row.get("edl_code") or "").strip().upper()
        batch_no = str(row.get("batch_no") or "").strip()

        fac = fac_lookup.get(fac_key)
        if not fac:
            errors.append({"row_number": idx, "reason": f"Row {idx} rejected: Unknown facility '{fac_key}' in {clean_district}"})
            continue

        drug = drug_lookup.get(drug_key)
        if not drug:
            errors.append({"row_number": idx, "reason": f"Row {idx} rejected: Unknown EDL/drug code '{drug_key}'"})
            continue

        if not batch_no:
            errors.append({"row_number": idx, "reason": f"Row {idx} rejected: Missing batch_no"})
            continue

        try:
            expiry = _parse_date(row.get("expiry_date"))
            mfg = _parse_optional_date(row.get("mfg_date"))
        except ValueError as exc:
            errors.append({"row_number": idx, "reason": f"Row {idx} rejected: {exc}"})
            continue

        if expiry <= today:
            errors.append({"row_number": idx, "reason": f"Row {idx} rejected: Batch expired on {expiry.isoformat()}"})
            continue

        try:
            usable = int(float(row.get("usable_units") or 0))
            reserved = int(float(row.get("reserved_units") or 0))
            protected = int(float(row.get("protected_reserve_units") or 0))
            burn = float(row.get("daily_burn_rate") or 0.0)
        except (TypeError, ValueError):
            errors.append({"row_number": idx, "reason": f"Row {idx} rejected: Non-numeric quantity or burn rate"})
            continue

        if usable < 0 or reserved < 0 or protected < 0 or burn < 0:
            errors.append({"row_number": idx, "reason": f"Row {idx} rejected: Negative values are not permitted"})
            continue

        qc_status = str(row.get("qc_status") or "RELEASED").strip().upper()
        if qc_status in ("HOLD", "BLOCKED"):
            qc_status = "QUARANTINE"
        if qc_status not in ("RELEASED", "QUARANTINE", "EXPIRED"):
            qc_status = "RELEASED"

        qc_ref = str(row.get("qc_lab_ref") or ("QC-HOLD-2026" if qc_status != "RELEASED" else "QC-PASS-2026"))

        existing = (
            db.query(BatchLedger)
            .filter(
                BatchLedger.facility_id == fac.id,
                BatchLedger.drug_id == drug.id,
                BatchLedger.batch_no == batch_no,
            )
            .first()
        )
        if existing:
            existing.mfg_date = mfg
            existing.expiry_date = expiry
            existing.qc_status = qc_status
            existing.qc_lab_ref = qc_ref
            existing.usable_units = usable
            existing.reserved_units = reserved
            existing.protected_reserve_units = protected
            existing.daily_burn_rate = burn
            existing.observed_at = now_utc
            existing.provenance = "DVDMS_EXPORT_IMPORT"
        else:
            db.add(
                BatchLedger(
                    facility_id=fac.id,
                    drug_id=drug.id,
                    batch_no=batch_no,
                    mfg_date=mfg,
                    expiry_date=expiry,
                    qc_status=qc_status,
                    qc_lab_ref=qc_ref,
                    usable_units=usable,
                    reserved_units=reserved,
                    protected_reserve_units=protected,
                    daily_burn_rate=burn,
                    observed_at=now_utc,
                    provenance="DVDMS_EXPORT_IMPORT",
                )
            )
        accepted += 1

    write_audit_ledger(
        db,
        actor_id=actor_id,
        actor_role=actor_role,
        facility_scope=f"{clean_district}, {state}",
        action="DVDMS_CSV_IMPORT",
        entity_type="BatchLedger",
        entity_id=filename,
        summary=f"Imported {filename}: {accepted} accepted, {len(errors)} rejected",
        payload={"event_id": file_hash, "filename": filename, "accepted": accepted, "rejected": len(errors)},
    )
    db.commit()

    return {
        "filename": filename,
        "file_hash": file_hash,
        "duplicate_upload": False,
        "total_rows": len(rows),
        "accepted_rows": accepted,
        "rejected_rows": len(errors),
        "errors": errors,
        "message": f"Processed {len(rows)} row(s): {accepted} accepted, {len(errors)} rejected.",
    }
