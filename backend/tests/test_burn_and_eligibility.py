"""Unit tests for DVDMS stock_math formulas and eligibility_rules hold gates."""

from datetime import date, datetime, timedelta, timezone

from app.services.eligibility_rules import (
    HOLD_COLD_CHAIN_MISMATCH,
    HOLD_EXPIRED_BATCH,
    HOLD_INSUFFICIENT_DONOR_RESERVE,
    HOLD_LATE_ARRIVAL,
    HOLD_QC_QUARANTINE,
    HOLD_STALE_STOCK_COUNT,
    check_transfer_eligibility,
)
from app.services.stock_math import (
    classify_stock_status,
    compute_daily_burn_rate,
    compute_days_of_cover,
    compute_donor_surplus,
    compute_shortage_gap,
)


def test_stock_math_formulas():
    assert compute_daily_burn_rate([20, 30, 40]) == 30.0
    assert compute_days_of_cover(200, 40) == 5.0
    assert compute_days_of_cover(100, 0) == 999.0
    assert compute_shortage_gap(daily_burn_rate=15.0, horizon_days=3.0, usable_units=10) == 35
    assert compute_donor_surplus(free_usable_units=500, protected_reserve_units=200) == 300
    assert compute_donor_surplus(free_usable_units=150, protected_reserve_units=200) == 0
    assert classify_stock_status(3.2) == "CRITICAL"
    assert classify_stock_status(8.0) == "LOW"
    assert classify_stock_status(20.0) == "NORMAL"
    assert classify_stock_status(20.0, qc_status="QUARANTINE") == "QUARANTINE"


def test_eligibility_rules_hold_codes():
    now = datetime(2026, 12, 14, 10, 0, tzinfo=timezone.utc)
    base = dict(
        expiry_date=date(2027, 6, 1),
        qc_status="RELEASED",
        usable_units=500,
        reserved_units=0,
        protected_reserve_units=200,
        observed_at=now - timedelta(hours=2),
        storage_type="AMBIENT",
        recipient_cold_chain_capable=True,
        arrival_datetime=now + timedelta(hours=2),
        need_by_datetime=now + timedelta(hours=6),
        as_of_datetime=now,
    )

    ok = check_transfer_eligibility(**base)
    assert ok.eligible is True
    assert ok.max_transferable_units == 300

    res_hold = check_transfer_eligibility(**{**base, "usable_units": 200})
    assert res_hold.hold_reason_code == HOLD_INSUFFICIENT_DONOR_RESERVE

    exp_hold = check_transfer_eligibility(**{**base, "expiry_date": date(2026, 12, 14)})
    assert exp_hold.hold_reason_code == HOLD_EXPIRED_BATCH

    qc_hold = check_transfer_eligibility(**{**base, "qc_status": "QUARANTINE"})
    assert qc_hold.hold_reason_code == HOLD_QC_QUARANTINE

    late_hold = check_transfer_eligibility(**{**base, "arrival_datetime": now + timedelta(hours=8)})
    assert late_hold.hold_reason_code == HOLD_LATE_ARRIVAL

    stale_hold = check_transfer_eligibility(**{**base, "observed_at": now - timedelta(hours=96)})
    assert stale_hold.hold_reason_code == HOLD_STALE_STOCK_COUNT

    cold_hold = check_transfer_eligibility(
        **{**base, "storage_type": "2_TO_8C", "recipient_cold_chain_capable": False}
    )
    assert cold_hold.hold_reason_code == HOLD_COLD_CHAIN_MISMATCH
