"""Explicit transfer eligibility checks returning exact DVDMS hold_reason_code values."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timezone
from typing import Optional

from app.services.stock_math import compute_donor_surplus

HOLD_EXPIRED_BATCH = "EXPIRED_BATCH"
HOLD_QC_QUARANTINE = "QC_QUARANTINE"
HOLD_STALE_STOCK_COUNT = "STALE_STOCK_COUNT"
HOLD_COLD_CHAIN_MISMATCH = "COLD_CHAIN_MISMATCH"
HOLD_INSUFFICIENT_DONOR_RESERVE = "INSUFFICIENT_DONOR_RESERVE"
HOLD_LATE_ARRIVAL = "LATE_ARRIVAL"


@dataclass(frozen=True)
class EligibilityDecision:
    eligible: bool
    max_transferable_units: int
    hold_reason_code: Optional[str] = None
    hold_reason_message: Optional[str] = None


def _to_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def check_transfer_eligibility(
    *,
    expiry_date: date,
    qc_status: str,
    usable_units: int,
    reserved_units: int,
    protected_reserve_units: int,
    observed_at: datetime,
    storage_type: str,
    recipient_cold_chain_capable: bool,
    arrival_datetime: datetime,
    need_by_datetime: datetime,
    as_of_datetime: Optional[datetime] = None,
    max_observation_age_hours: float = 72.0,
) -> EligibilityDecision:
    """Evaluate expiry, QC clearance, staleness, cold-chain, donor reserve, and ETA gates."""
    now_utc = _to_utc(as_of_datetime or datetime.now(timezone.utc))
    as_of_date = now_utc.date()

    if expiry_date <= as_of_date or qc_status.upper() == "EXPIRED":
        return EligibilityDecision(
            eligible=False,
            max_transferable_units=0,
            hold_reason_code=HOLD_EXPIRED_BATCH,
            hold_reason_message=f"Batch expired on {expiry_date.isoformat()}",
        )

    if qc_status.upper() != "RELEASED":
        return EligibilityDecision(
            eligible=False,
            max_transferable_units=0,
            hold_reason_code=HOLD_QC_QUARANTINE,
            hold_reason_message=f"Batch QC status is {qc_status} (lab clearance required before issue)",
        )

    age_hours = (now_utc - _to_utc(observed_at)).total_seconds() / 3600.0
    if age_hours > max_observation_age_hours:
        return EligibilityDecision(
            eligible=False,
            max_transferable_units=0,
            hold_reason_code=HOLD_STALE_STOCK_COUNT,
            hold_reason_message=(
                f"Stock count is {age_hours:.1f}h old (older than {max_observation_age_hours:.0f}h freshness limit)"
            ),
        )

    if storage_type.upper() in ("2_TO_8C", "COLD") and not recipient_cold_chain_capable:
        return EligibilityDecision(
            eligible=False,
            max_transferable_units=0,
            hold_reason_code=HOLD_COLD_CHAIN_MISMATCH,
            hold_reason_message="Receiving facility lacks required 2–8°C cold-chain storage",
        )

    free_usable = max(0, int(usable_units) - int(reserved_units))
    surplus = compute_donor_surplus(free_usable, protected_reserve_units)
    if surplus <= 0:
        return EligibilityDecision(
            eligible=False,
            max_transferable_units=0,
            hold_reason_code=HOLD_INSUFFICIENT_DONOR_RESERVE,
            hold_reason_message=(
                f"Donor must retain its {protected_reserve_units}-unit safety reserve "
                f"(only {free_usable} unreserved units on hand)"
            ),
        )

    arr_utc = _to_utc(arrival_datetime)
    need_utc = _to_utc(need_by_datetime)
    if arr_utc > need_utc:
        return EligibilityDecision(
            eligible=False,
            max_transferable_units=0,
            hold_reason_code=HOLD_LATE_ARRIVAL,
            hold_reason_message=(
                f"Estimated road arrival {arr_utc.strftime('%Y-%m-%d %H:%M UTC')} misses "
                f"need-by deadline {need_utc.strftime('%Y-%m-%d %H:%M UTC')}"
            ),
        )

    return EligibilityDecision(eligible=True, max_transferable_units=surplus)
