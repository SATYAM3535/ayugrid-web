"""Benchmark test: 2-donor / 2-request contention (Joint OR-Tools 80 vs Sequential 40)."""

from datetime import datetime, timedelta, timezone

from app.services.redistribution_solver import (
    SolverDemandRequest,
    SolverDonorLot,
    SolverEdge,
    solve_joint_ortools,
    solve_sequential_baseline,
)


def test_joint_ortools_beats_sequential_under_contention():
    due = datetime.now(timezone.utc) + timedelta(hours=12)
    donors = [
        SolverDonorLot(lot_key="D1", donor_facility_id=1, batch_id=1, drug_id=1, available_surplus=40),
        SolverDonorLot(lot_key="D2", donor_facility_id=2, batch_id=2, drug_id=1, available_surplus=40),
    ]
    requests = [
        SolverDemandRequest(request_key="R2", recipient_facility_id=4, drug_id=1, needed_units=40, need_by_datetime=due),
        SolverDemandRequest(request_key="R1", recipient_facility_id=3, drug_id=1, needed_units=40, need_by_datetime=due),
    ]
    edges = [
        SolverEdge(lot_key="D1", request_key="R2", distance_km=5.0),
        SolverEdge(lot_key="D2", request_key="R2", distance_km=20.0),
        SolverEdge(lot_key="D1", request_key="R1", distance_km=10.0),
    ]

    seq = solve_sequential_baseline(donors, requests, edges)
    joint = solve_joint_ortools(donors, requests, edges)

    assert seq.total_allocated_units == 40
    assert seq.total_unmet_units == 40
    assert joint.total_allocated_units == 80
    assert joint.total_unmet_units == 0
    assert joint.allocations[("D1", "R1")] == 40
    assert joint.allocations[("D2", "R2")] == 40
