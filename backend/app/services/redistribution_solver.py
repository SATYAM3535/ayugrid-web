"""Google OR-Tools CBC joint redistribution solver and sequential baseline comparator."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional, Tuple

from ortools.linear_solver import pywraplp
from sqlalchemy.orm import Session

from app.models import BatchLedger, DrugMaster, FacilityMaster, ShortageIndent, TransferVoucher
from app.services.audit_service import write_audit_ledger
from app.services.directory_loader import ensure_district_facilities_and_stock
from app.services.eligibility_rules import check_transfer_eligibility
from app.services.stock_math import compute_shortage_gap, sort_batches_fefo
from app.services.transport_router import get_road_route


@dataclass(frozen=True)
class SolverDonorLot:
    lot_key: str
    donor_facility_id: int
    batch_id: int
    drug_id: int
    available_surplus: int


@dataclass(frozen=True)
class SolverDemandRequest:
    request_key: str
    recipient_facility_id: int
    drug_id: int
    needed_units: int
    need_by_datetime: datetime
    indent_id: Optional[int] = None
    priority_weight: float = 1.0


@dataclass(frozen=True)
class SolverEdge:
    lot_key: str
    request_key: str
    distance_km: float


@dataclass(frozen=True)
class SolveResult:
    allocations: Dict[Tuple[str, str], int]
    total_allocated_units: int
    total_unmet_units: int
    total_unit_distance: float


def solve_joint_ortools(
    donors: List[SolverDonorLot],
    requests: List[SolverDemandRequest],
    edges: List[SolverEdge],
) -> SolveResult:
    """Two-stage CBC MILP: (1) min weighted unmet demand, (2) min unit-distance."""
    if not donors or not requests or not edges:
        return SolveResult({}, 0, sum(r.needed_units for r in requests), 0.0)

    donor_map = {d.lot_key: d for d in donors}
    req_map = {r.request_key: r for r in requests}

    def _build_model():
        solver = pywraplp.Solver.CreateSolver("CBC")
        if solver is None:
            raise RuntimeError("OR-Tools CBC solver unavailable")
        x: Dict[Tuple[str, str], pywraplp.Variable] = {}
        for e in edges:
            cap = min(donor_map[e.lot_key].available_surplus, req_map[e.request_key].needed_units)
            x[(e.lot_key, e.request_key)] = solver.IntVar(0, cap, f"x_{e.lot_key}_{e.request_key}")
        u: Dict[str, pywraplp.Variable] = {
            r.request_key: solver.IntVar(0, r.needed_units, f"u_{r.request_key}")
            for r in requests
        }
        for d in donors:
            out = [x[(e.lot_key, e.request_key)] for e in edges if e.lot_key == d.lot_key]
            if out:
                solver.Add(sum(out) <= d.available_surplus)
        for r in requests:
            inc = [x[(e.lot_key, e.request_key)] for e in edges if e.request_key == r.request_key]
            solver.Add(sum(inc) + u[r.request_key] == r.needed_units)
        return solver, x, u

    solver1, _, u1 = _build_model()
    solver1.Minimize(sum(r.priority_weight * u1[r.request_key] for r in requests))
    if solver1.Solve() not in (pywraplp.Solver.OPTIMAL, pywraplp.Solver.FEASIBLE):
        return SolveResult({}, 0, sum(r.needed_units for r in requests), 0.0)
    best_unmet = solver1.Objective().Value()

    solver2, x2, u2 = _build_model()
    solver2.Add(sum(r.priority_weight * u2[r.request_key] for r in requests) <= best_unmet + 1e-4)
    solver2.Minimize(sum(e.distance_km * x2[(e.lot_key, e.request_key)] for e in edges))
    if solver2.Solve() not in (pywraplp.Solver.OPTIMAL, pywraplp.Solver.FEASIBLE):
        return SolveResult({}, 0, sum(r.needed_units for r in requests), 0.0)

    allocations: Dict[Tuple[str, str], int] = {}
    total_alloc = 0
    total_dist = 0.0
    for e in edges:
        qty = int(round(x2[(e.lot_key, e.request_key)].solution_value()))
        if qty > 0:
            allocations[(e.lot_key, e.request_key)] = qty
            total_alloc += qty
            total_dist += qty * e.distance_km

    total_unmet = sum(int(round(u2[r.request_key].solution_value())) for r in requests)
    return SolveResult(allocations, total_alloc, total_unmet, round(total_dist, 2))


def solve_sequential_baseline(
    donors: List[SolverDonorLot],
    requests: List[SolverDemandRequest],
    edges: List[SolverEdge],
) -> SolveResult:
    """Greedy sequential allocation: processes requests FIFO picking nearest donor first."""
    rem = {d.lot_key: d.available_surplus for d in donors}
    by_req: Dict[str, List[SolverEdge]] = {r.request_key: [] for r in requests}
    for e in edges:
        if e.request_key in by_req:
            by_req[e.request_key].append(e)

    allocations: Dict[Tuple[str, str], int] = {}
    total_alloc = 0
    total_unmet = 0
    total_dist = 0.0

    for r in requests:
        need = r.needed_units
        for e in sorted(by_req.get(r.request_key, []), key=lambda item: item.distance_km):
            if need <= 0:
                break
            avail = rem.get(e.lot_key, 0)
            if avail <= 0:
                continue
            take = min(avail, need)
            rem[e.lot_key] -= take
            need -= take
            allocations[(e.lot_key, e.request_key)] = take
            total_alloc += take
            total_dist += take * e.distance_km
        total_unmet += need

    return SolveResult(allocations, total_alloc, total_unmet, round(total_dist, 2))


def run_district_redistribution(
    db: Session,
    *,
    state: str,
    district: str,
    horizon_days: float = 7.0,
    persist_orders: bool = True,
    actor_id: str = "USR-CMHO-01",
    actor_role: str = "District Approving Officer",
) -> dict:
    """Run FEFO screening, eligibility hold gates, OR-Tools CBC optimization & sequential comparator."""
    clean_district = district.split(",")[0].strip()
    facilities = ensure_district_facilities_and_stock(db, state=state, district=clean_district)
    fac_by_id = {f.id: f for f in facilities}
    drugs = {d.id: d for d in db.query(DrugMaster).all()}
    batches = sort_batches_fefo(
        db.query(BatchLedger).filter(BatchLedger.facility_id.in_(list(fac_by_id.keys()))).all()
    )

    now_utc = datetime.now(timezone.utc)
    today = now_utc.date()

    fac_drug_usable: Dict[Tuple[int, int], int] = {}
    fac_drug_burn: Dict[Tuple[int, int], float] = {}
    for b in batches:
        key = (b.facility_id, b.drug_id)
        if b.qc_status == "RELEASED" and b.expiry_date > today:
            fac_drug_usable[key] = fac_drug_usable.get(key, 0) + b.free_usable_units
        fac_drug_burn[key] = max(fac_drug_burn.get(key, 0.0), b.daily_burn_rate)

    solver_requests: List[SolverDemandRequest] = []
    shortage_pairs = set()

    open_indents = (
        db.query(ShortageIndent)
        .filter(
            ShortageIndent.facility_id.in_(list(fac_by_id.keys())),
            ShortageIndent.status == "OPEN",
        )
        .all()
    )
    for ind in open_indents:
        shortage_pairs.add((ind.facility_id, ind.drug_id))
        weight = 2.0 if ind.priority == "EMERGENCY" else 1.5 if ind.priority == "URGENT" else 1.1
        solver_requests.append(
            SolverDemandRequest(
                request_key=f"IND-{ind.id}",
                recipient_facility_id=ind.facility_id,
                drug_id=ind.drug_id,
                needed_units=ind.shortage_units,
                need_by_datetime=ind.need_by_date,
                indent_id=ind.id,
                priority_weight=weight,
            )
        )

    for (fac_id, drug_id), burn in fac_drug_burn.items():
        if burn <= 0 or (fac_id, drug_id) in shortage_pairs:
            continue
        usable = fac_drug_usable.get((fac_id, drug_id), 0)
        gap = compute_shortage_gap(burn, horizon_days, usable)
        if gap > 0:
            shortage_pairs.add((fac_id, drug_id))
            solver_requests.append(
                SolverDemandRequest(
                    request_key=f"GAP-{fac_id}-{drug_id}",
                    recipient_facility_id=fac_id,
                    drug_id=drug_id,
                    needed_units=gap,
                    need_by_datetime=now_utc + timedelta(hours=24),
                    priority_weight=1.5 if usable < burn * 3 else 1.0,
                )
            )

    solver_donors: List[SolverDonorLot] = []
    added_lots = set()
    edges: List[SolverEdge] = []
    held_items: List[dict] = []
    edge_meta: Dict[Tuple[str, str], dict] = {}

    for req in solver_requests:
        rec_fac = fac_by_id[req.recipient_facility_id]
        drug = drugs[req.drug_id]
        for batch in batches:
            if batch.drug_id != req.drug_id or batch.facility_id == req.recipient_facility_id:
                continue
            # Never draw stock from a facility that itself has an active shortage or low cover (<10d) for this drug
            if (batch.facility_id, batch.drug_id) in shortage_pairs:
                continue
            donor_fac = fac_by_id[batch.facility_id]
            donor_cov = (
                fac_drug_usable.get((batch.facility_id, batch.drug_id), 0)
                / max(0.01, fac_drug_burn.get((batch.facility_id, batch.drug_id), 0.0))
                if fac_drug_burn.get((batch.facility_id, batch.drug_id), 0.0) > 0
                else 999.0
            )
            if donor_cov < 10.0 and donor_fac.facility_tier != "DDW":
                continue
            route = get_road_route(donor_fac.lat, donor_fac.lng, rec_fac.lat, rec_fac.lng)
            arrival_dt = now_utc + timedelta(minutes=route.eta_minutes)

            decision = check_transfer_eligibility(
                expiry_date=batch.expiry_date,
                qc_status=batch.qc_status,
                usable_units=batch.usable_units,
                reserved_units=batch.reserved_units,
                protected_reserve_units=batch.protected_reserve_units,
                observed_at=batch.observed_at,
                storage_type=drug.storage_type,
                recipient_cold_chain_capable=rec_fac.cold_chain_capable,
                arrival_datetime=arrival_dt,
                need_by_datetime=req.need_by_datetime,
                as_of_datetime=now_utc,
            )
            lot_key = f"LOT-{batch.id}"
            if not decision.eligible:
                if batch.usable_units > 0 or batch.qc_status != "RELEASED":
                    held_items.append(
                        {
                            "donor_fac": donor_fac,
                            "rec_fac": rec_fac,
                            "batch": batch,
                            "drug": drug,
                            "req": req,
                            "route": route,
                            "arrival_dt": arrival_dt,
                            "code": decision.hold_reason_code,
                            "msg": decision.hold_reason_message,
                        }
                    )
                continue

            if lot_key not in added_lots:
                added_lots.add(lot_key)
                solver_donors.append(
                    SolverDonorLot(
                        lot_key=lot_key,
                        donor_facility_id=donor_fac.id,
                        batch_id=batch.id,
                        drug_id=batch.drug_id,
                        available_surplus=decision.max_transferable_units,
                    )
                )
            edges.append(SolverEdge(lot_key=lot_key, request_key=req.request_key, distance_km=route.distance_km))
            edge_meta[(lot_key, req.request_key)] = {
                "donor_fac": donor_fac,
                "rec_fac": rec_fac,
                "batch": batch,
                "drug": drug,
                "req": req,
                "route": route,
                "arrival_dt": arrival_dt,
            }

    joint = solve_joint_ortools(solver_donors, solver_requests, edges)
    seq = solve_sequential_baseline(solver_donors, solver_requests, edges)

    if persist_orders:
        db.query(TransferVoucher).filter(
            TransferVoucher.donor_facility_id.in_(list(fac_by_id.keys())),
            TransferVoucher.status.in_(["PENDING", "HELD"]),
        ).delete(synchronize_session=False)

        for (lot_key, req_key), qty in joint.allocations.items():
            meta = edge_meta[(lot_key, req_key)]
            drug = meta["drug"]
            route = meta["route"]
            db.add(
                TransferVoucher(
                    voucher_no=f"VCH-{uuid.uuid4().hex[:8].upper()}",
                    event_id=f"PLAN-{uuid.uuid4().hex[:12]}",
                    indent_id=meta["req"].indent_id,
                    donor_facility_id=meta["donor_fac"].id,
                    recipient_facility_id=meta["rec_fac"].id,
                    batch_id=meta["batch"].id,
                    offered_units=qty,
                    transport_mode="COLD_CHAIN_VAN" if drug.storage_type == "2_TO_8C" else "AMBIENT_VAN",
                    cold_chain_verified=(drug.storage_type != "2_TO_8C" or meta["rec_fac"].cold_chain_capable),
                    distance_km=route.distance_km,
                    eta_minutes=route.eta_minutes,
                    need_by_datetime=meta["req"].need_by_datetime,
                    arrival_datetime=meta["arrival_dt"],
                    status="PENDING",
                    decision_reason="Proposed by OR-Tools two-stage solver",
                )
            )

        for h in held_items:
            drug = h["drug"]
            route = h["route"]
            db.add(
                TransferVoucher(
                    voucher_no=f"HLD-{uuid.uuid4().hex[:8].upper()}",
                    event_id=f"HOLD-{uuid.uuid4().hex[:12]}",
                    indent_id=h["req"].indent_id,
                    donor_facility_id=h["donor_fac"].id,
                    recipient_facility_id=h["rec_fac"].id,
                    batch_id=h["batch"].id,
                    offered_units=0,
                    transport_mode="COLD_CHAIN_VAN" if drug.storage_type == "2_TO_8C" else "AMBIENT_VAN",
                    cold_chain_verified=(drug.storage_type != "2_TO_8C" or h["rec_fac"].cold_chain_capable),
                    distance_km=route.distance_km,
                    eta_minutes=route.eta_minutes,
                    need_by_datetime=h["req"].need_by_datetime,
                    arrival_datetime=h["arrival_dt"],
                    hold_reason_code=h["code"],
                    hold_reason=f"[{h['code']}] {h['msg']}",
                    status="HELD",
                    decision_reason="Excluded by DVDMS eligibility rule gate",
                )
            )

        write_audit_ledger(
            db,
            actor_id=actor_id,
            actor_role=actor_role,
            facility_scope=f"{clean_district}, {state}",
            action="OPTIMIZE_REDISTRIBUTION",
            entity_type="District",
            entity_id=f"{clean_district}, {state}",
            summary=f"OR-Tools planned {joint.total_allocated_units} units across {len(joint.allocations)} vouchers ({len(held_items)} held).",
        )
        db.commit()

    return {
        "state": state,
        "district": clean_district,
        "eligible_count": len(joint.allocations),
        "held_count": len(held_items),
        "benchmark": {
            "joint_allocated_units": joint.total_allocated_units,
            "joint_unmet_units": joint.total_unmet_units,
            "joint_unit_distance": joint.total_unit_distance,
            "sequential_allocated_units": seq.total_allocated_units,
            "sequential_unmet_units": seq.total_unmet_units,
            "sequential_unit_distance": seq.total_unit_distance,
            "improvement_units": joint.total_allocated_units - seq.total_allocated_units,
            "solver_engine": "OR-Tools CBC",
        },
    }
