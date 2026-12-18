"""Pure math functions for DVDMS consumption rate, days of cover, shortages, and FEFO sorting."""

from __future__ import annotations

import math
from typing import Iterable, List, Sequence, TypeVar

TBatch = TypeVar("TBatch")


def compute_daily_burn_rate(daily_dispensed: Sequence[float]) -> float:
    """Compute average daily burn rate b_i over valid dispensing days."""
    valid = [float(q) for q in daily_dispensed if q >= 0]
    if not valid:
        return 0.0
    return round(sum(valid) / len(valid), 2)


def compute_days_of_cover(free_usable_units: float, daily_burn_rate: float) -> float:
    """Compute days of cover C_i = F_i / b_i."""
    if free_usable_units <= 0:
        return 0.0
    if daily_burn_rate <= 0:
        return 999.0
    return round(float(free_usable_units) / float(daily_burn_rate), 2)


def compute_shortage_gap(
    daily_burn_rate: float,
    horizon_days: float,
    usable_units: int,
) -> int:
    """Compute projected shortage before next routine supply: N_r = max(0, ceil(b_r * h_r) - U_r)."""
    projected_demand = math.ceil(max(0.0, float(daily_burn_rate)) * max(0.0, float(horizon_days)))
    return max(0, projected_demand - max(0, int(usable_units)))


def compute_donor_surplus(
    free_usable_units: int,
    protected_reserve_units: int,
) -> int:
    """Compute transferable surplus above protected reserve H_d: S_d = max(0, F_d* - H_d)."""
    return max(0, int(free_usable_units) - max(0, int(protected_reserve_units)))


def sort_batches_fefo(batches: Iterable[TBatch]) -> List[TBatch]:
    """Sort batches strictly First-Expired, First-Out (FEFO)."""
    return sorted(batches, key=lambda b: getattr(b, "expiry_date"))


def classify_stock_status(
    coverage_days: float,
    qc_status: str = "RELEASED",
    is_expired: bool = False,
) -> str:
    """Classify batch status: EXPIRED, QUARANTINE, CRITICAL (<5d), LOW (5-14d), NORMAL (>14d)."""
    if is_expired or qc_status.upper() == "EXPIRED":
        return "EXPIRED"
    if qc_status.upper() != "RELEASED":
        return "QUARANTINE"
    if coverage_days < 5.0:
        return "CRITICAL"
    if coverage_days <= 14.0:
        return "LOW"
    return "NORMAL"
