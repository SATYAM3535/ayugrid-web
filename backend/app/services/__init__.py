"""Service layer exports for DVDMS-aligned backend."""

from app.services.audit_service import export_audit_csv_text, find_idempotent_audit, list_audit_records, write_audit_ledger
from app.services.directory_loader import (
    ensure_district_facilities_and_stock,
    ensure_geo_and_drug_masters,
    get_india_directory_summary,
    import_facility_registry,
)
from app.services.dvdms_importer import import_dvdms_stock_file
from app.services.eligibility_rules import check_transfer_eligibility
from app.services.medgemma_verifier import verify_register_entry
from app.services.redistribution_solver import (
    run_district_redistribution,
    solve_joint_ortools,
    solve_sequential_baseline,
)
from app.services.stock_math import (
    classify_stock_status,
    compute_daily_burn_rate,
    compute_days_of_cover,
    compute_donor_surplus,
    compute_shortage_gap,
    sort_batches_fefo,
)
from app.services.transport_router import get_road_route, haversine_km
from app.services.voucher_workflow import approve_voucher, dispatch_voucher, receive_voucher, reject_voucher

__all__ = [
    "approve_voucher",
    "check_transfer_eligibility",
    "classify_stock_status",
    "compute_daily_burn_rate",
    "compute_days_of_cover",
    "compute_donor_surplus",
    "compute_shortage_gap",
    "dispatch_voucher",
    "ensure_district_facilities_and_stock",
    "ensure_geo_and_drug_masters",
    "export_audit_csv_text",
    "find_idempotent_audit",
    "get_india_directory_summary",
    "get_road_route",
    "haversine_km",
    "import_dvdms_stock_file",
    "import_facility_registry",
    "list_audit_records",
    "receive_voucher",
    "reject_voucher",
    "run_district_redistribution",
    "solve_joint_ortools",
    "solve_sequential_baseline",
    "sort_batches_fefo",
    "verify_register_entry",
    "write_audit_ledger",
]
