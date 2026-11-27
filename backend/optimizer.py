"""Deterministic constrained medicine redistribution optimizer using Google OR-Tools."""

from __future__ import annotations

import math
from datetime import date
from typing import Dict, List, Literal, Optional, Tuple

from ortools.linear_solver import pywraplp
from pydantic import BaseModel, Field


Criticality = Literal["Essential-LifeSaving", "Essential-Standard", "Supportive"]


class FacilityInput(BaseModel):
    facilityId: str
    name: str
    type: str
    hasColdChain: bool
    roadRestricted: bool
    distanceFromWarehouseKm: float
    reserveThresholdDays: float = 5.0


class MedicineInput(BaseModel):
    medicineId: str
    name: str
    strength: str
    dosageForm: str
    unit: str
    criticality: Criticality
    requiresColdChain: bool


class BatchInput(BaseModel):
    batchNumber: str
    facilityId: str
    medicineId: str
    quantity: int
    reservedQuantity: int
    expiryDate: str
    dailyConsumption: float
    source: str


class OptimizationRequest(BaseModel):
    simDate: str
    district: str
    enforceRouteRestrictions: bool = True
    targetCoverageDays: float = Field(default=7.0, ge=1.0, le=30.0)
    facilities: List[FacilityInput]
    medicines: List[MedicineInput]
    batches: List[BatchInput]


class TransferPlanItem(BaseModel):
    transferId: str
    fromFacilityId: str
    fromFacilityName: str
    toFacilityId: str
    toFacilityName: str
    medicineId: str
    medicineName: str
    strength: str
    dosageForm: str
    unit: str
    criticality: Criticality
    batchNumber: str
    expiryDate: str
    daysToExpiry: int
    isNearExpiryRescue: bool
    quantity: int
    distanceKm: float
    coldChainRequired: bool


class UnmetDemandItem(BaseModel):
    facilityId: str
    facilityName: str
    medicineId: str
    medicineName: str
    unit: str
    criticality: Criticality
    currentUsable: int
    targetUnits: int
    initialNeed: int
    allocatedUnits: int
    remainingUnmet: int
    reason: str


class OptimizationSummary(BaseModel):
    totalDemandUnits: int
    totalTransferredUnits: int
    totalRemainingUnmetUnits: int
    transferCount: int
    nearExpiryUnitsRescued: int
    expiredBatchesExcluded: int
    excludedExpiredUnits: int
    totalTransportDistanceKm: float


class OptimizationResponse(BaseModel):
    solverEngine: str
    status: str
    simDate: str
    district: str
    enforceRouteRestrictions: bool
    targetCoverageDays: float
    transfers: List[TransferPlanItem]
    unmetDemands: List[UnmetDemandItem]
    summary: OptimizationSummary


CRITICALITY_WEIGHT: Dict[Criticality, float] = {
    "Essential-LifeSaving": 100_000.0,
    "Essential-Standard": 10_000.0,
    "Supportive": 1_000.0,
}


def _parse_iso_date(value: str) -> date:
    return date.fromisoformat(value)


def _days_between(from_iso: str, to_iso: str) -> int:
    return (_parse_iso_date(to_iso) - _parse_iso_date(from_iso)).days


def _parent_hub(facility_id: str) -> str:
    if facility_id in ("PHC-01", "PHC-02", "PHC-03"):
        return "CHC-01"
    if facility_id in ("PHC-04", "PHC-05", "PHC-06"):
        return "CHC-02"
    if facility_id in ("PHC-07", "PHC-08", "PHC-09", "PHC-10"):
        return "CHC-03"
    return "WH-01"


def estimate_transport_distance_km(
    origin: FacilityInput, dest: FacilityInput
) -> float:
    if origin.facilityId == dest.facilityId:
        return 0.0
    if origin.facilityId == "WH-01" or dest.facilityId == "WH-01":
        return float(
            round(
                abs(origin.distanceFromWarehouseKm - dest.distanceFromWarehouseKm), 1
            )
        )
    if _parent_hub(origin.facilityId) == _parent_hub(dest.facilityId):
        return float(
            round(
                12.0
                + abs(origin.distanceFromWarehouseKm - dest.distanceFromWarehouseKm),
                1,
            )
        )
    return float(
        round(origin.distanceFromWarehouseKm + dest.distanceFromWarehouseKm, 1)
    )


def optimize_redistribution(request: OptimizationRequest) -> OptimizationResponse:
    """Solve constrained district medicine redistribution with OR-Tools CBC."""
    facility_map: Dict[str, FacilityInput] = {
        f.facilityId: f for f in request.facilities
    }
    medicine_map: Dict[str, MedicineInput] = {
        m.medicineId: m for m in request.medicines
    }

    # Pre-filter batches: strict exclusion of expired batches (expiryDate <= simDate)
    expired_batches_excluded = 0
    excluded_expired_units = 0

    pair_batches: Dict[Tuple[str, str], List[Tuple[BatchInput, int, int]]] = {}
    pair_daily_burn: Dict[Tuple[str, str], float] = {}
    batch_usable_map: Dict[Tuple[str, str], int] = {}

    for batch in request.batches:
        if batch.facilityId not in facility_map or batch.medicineId not in medicine_map:
            continue
        pair_key = (batch.facilityId, batch.medicineId)
        pair_daily_burn[pair_key] = batch.dailyConsumption
        days_left = _days_between(request.simDate, batch.expiryDate)
        if days_left <= 0:
            expired_batches_excluded += 1
            excluded_expired_units += max(0, batch.quantity)
            continue
        usable_in_batch = max(0, batch.quantity - batch.reservedQuantity)
        batch_usable_map[(batch.facilityId, batch.batchNumber)] = usable_in_batch
        pair_batches.setdefault(pair_key, []).append((batch, usable_in_batch, days_left))

    # Compute usable stock, protected donor reserve, max spareable, and recipient need
    usable_by_pair: Dict[Tuple[str, str], int] = {}
    spareable_by_pair: Dict[Tuple[str, str], int] = {}
    need_by_pair: Dict[Tuple[str, str], Tuple[int, int]] = {}  # (need, target_units)

    for fac in request.facilities:
        for med in request.medicines:
            key = (fac.facilityId, med.medicineId)
            daily = pair_daily_burn.get(key, 0.0)
            valid_list = pair_batches.get(key, [])
            usable = sum(item[1] for item in valid_list)
            usable_by_pair[key] = usable

            if daily <= 0 and not valid_list:
                continue

            protected_reserve = math.ceil(daily * fac.reserveThresholdDays)
            spareable = max(0, usable - protected_reserve)
            spareable_by_pair[key] = spareable

            target_units = math.ceil(daily * request.targetCoverageDays)
            need = max(0, target_units - usable)
            if need > 0:
                need_by_pair[key] = (need, target_units)

    solver = pywraplp.Solver.CreateSolver("CBC")
    if solver is None:
        raise RuntimeError("OR-Tools CBC solver unavailable.")

    # Decision variables: integer transfer units per (batch, dest_facility)
    var_entries: List[
        Tuple[
            pywraplp.Variable,
            BatchInput,
            int,
            FacilityInput,
            FacilityInput,
            MedicineInput,
            float,
        ]
    ] = []

    vars_by_batch: Dict[Tuple[str, str], List[pywraplp.Variable]] = {}
    vars_by_donor_med: Dict[Tuple[str, str], List[pywraplp.Variable]] = {}
    vars_by_dest_med: Dict[Tuple[str, str], List[pywraplp.Variable]] = {}

    for (dest_id, med_id), (need, _) in need_by_pair.items():
        dest_fac = facility_map[dest_id]
        med = medicine_map[med_id]

        # Cold-chain exclusion
        if med.requiresColdChain and not dest_fac.hasColdChain:
            continue
        # Destination road restriction exclusion
        if request.enforceRouteRestrictions and dest_fac.roadRestricted:
            continue

        for donor_fac in request.facilities:
            if donor_fac.facilityId == dest_id:
                continue
            if request.enforceRouteRestrictions and donor_fac.roadRestricted:
                continue

            donor_key = (donor_fac.facilityId, med_id)
            max_spare = spareable_by_pair.get(donor_key, 0)
            if max_spare <= 0:
                continue

            donor_batches = pair_batches.get(donor_key, [])
            for batch, batch_usable, days_left in donor_batches:
                if batch_usable <= 0:
                    continue
                donor_med = medicine_map[batch.medicineId]
                # Strict specification match
                if (
                    donor_med.medicineId != med.medicineId
                    or donor_med.strength != med.strength
                    or donor_med.dosageForm != med.dosageForm
                    or donor_med.unit != med.unit
                ):
                    continue

                upper = min(batch_usable, max_spare, need)
                if upper <= 0:
                    continue

                var = solver.IntVar(
                    0, upper, f"x_{donor_fac.facilityId}_{batch.batchNumber}_{dest_id}"
                )
                dist_km = estimate_transport_distance_km(donor_fac, dest_fac)
                var_entries.append(
                    (var, batch, days_left, donor_fac, dest_fac, med, dist_km)
                )
                vars_by_batch.setdefault(
                    (donor_fac.facilityId, batch.batchNumber), []
                ).append(var)
                vars_by_donor_med.setdefault(donor_key, []).append(var)
                vars_by_dest_med.setdefault((dest_id, med_id), []).append(var)

    # Batch capacity constraint
    for batch_key, v_list in vars_by_batch.items():
        batch_cap = batch_usable_map.get(batch_key, 0)
        solver.Add(sum(v_list) <= batch_cap)

    # Donor protected reserve constraint
    for donor_key, v_list in vars_by_donor_med.items():
        solver.Add(sum(v_list) <= spareable_by_pair.get(donor_key, 0))

    # Recipient demand cap constraint
    for dest_key, v_list in vars_by_dest_med.items():
        need, _ = need_by_pair[dest_key]
        solver.Add(sum(v_list) <= need)

    # Objective: Priority -> FEFO near-expiry rescue -> Shorter distance
    objective = solver.Objective()
    for var, _batch, days_left, _donor, _dest, med, dist_km in var_entries:
        crit_score = CRITICALITY_WEIGHT[med.criticality]
        near_expiry_bonus = 500.0 if days_left < 35 else 0.0
        fefo_tie_break = max(0.0, (365.0 - min(float(days_left), 365.0)) * 0.1)
        distance_penalty = dist_km * 0.5
        coeff = crit_score + near_expiry_bonus + fefo_tie_break - distance_penalty
        objective.SetCoefficient(var, coeff)
    objective.SetMaximization()

    status_code = solver.Solve()
    status_label = (
        "OPTIMAL"
        if status_code == pywraplp.Solver.OPTIMAL
        else "FEASIBLE"
        if status_code == pywraplp.Solver.FEASIBLE
        else "INFEASIBLE"
    )

    transfers: List[TransferPlanItem] = []
    allocated_by_dest: Dict[Tuple[str, str], int] = {}
    near_expiry_rescued = 0
    total_distance_km = 0.0

    for var, batch, days_left, donor_fac, dest_fac, med, dist_km in var_entries:
        qty = int(round(var.solution_value()))
        if qty <= 0:
            continue
        is_near = days_left < 35
        if is_near:
            near_expiry_rescued += qty
        total_distance_km += dist_km
        dest_key = (dest_fac.facilityId, med.medicineId)
        allocated_by_dest[dest_key] = allocated_by_dest.get(dest_key, 0) + qty

        transfers.append(
            TransferPlanItem(
                transferId=f"TRF-{len(transfers) + 1:03d}",
                fromFacilityId=donor_fac.facilityId,
                fromFacilityName=donor_fac.name,
                toFacilityId=dest_fac.facilityId,
                toFacilityName=dest_fac.name,
                medicineId=med.medicineId,
                medicineName=med.name,
                strength=med.strength,
                dosageForm=med.dosageForm,
                unit=med.unit,
                criticality=med.criticality,
                batchNumber=batch.batchNumber,
                expiryDate=batch.expiryDate,
                daysToExpiry=days_left,
                isNearExpiryRescue=is_near,
                quantity=qty,
                distanceKm=dist_km,
                coldChainRequired=med.requiresColdChain,
            )
        )

    # Sort transfers deterministically: criticality -> FEFO -> distance -> facility
    crit_rank = {
        "Essential-LifeSaving": 0,
        "Essential-Standard": 1,
        "Supportive": 2,
    }
    transfers.sort(
        key=lambda t: (
            crit_rank[t.criticality],
            t.daysToExpiry,
            t.distanceKm,
            t.toFacilityId,
            t.batchNumber,
        )
    )
    for idx, t in enumerate(transfers, start=1):
        t.transferId = f"TRF-{idx:03d}"

    unmet_demands: List[UnmetDemandItem] = []
    total_demand_units = 0
    total_transferred_units = sum(t.quantity for t in transfers)
    total_remaining_unmet = 0

    for (dest_id, med_id), (need, target_units) in sorted(need_by_pair.items()):
        dest_fac = facility_map[dest_id]
        med = medicine_map[med_id]
        usable = usable_by_pair.get((dest_id, med_id), 0)
        allocated = allocated_by_dest.get((dest_id, med_id), 0)
        remaining = max(0, need - allocated)

        total_demand_units += need
        total_remaining_unmet += remaining

        if remaining > 0:
            if med.requiresColdChain and not dest_fac.hasColdChain:
                reason = "Blocked: destination lacks cold-chain storage"
            elif request.enforceRouteRestrictions and dest_fac.roadRestricted:
                reason = "Blocked: seasonal road restriction active"
            else:
                reason = "Insufficient protected spareable supply across eligible donors"

            unmet_demands.append(
                UnmetDemandItem(
                    facilityId=dest_id,
                    facilityName=dest_fac.name,
                    medicineId=med_id,
                    medicineName=med.name,
                    unit=med.unit,
                    criticality=med.criticality,
                    currentUsable=usable,
                    targetUnits=target_units,
                    initialNeed=need,
                    allocatedUnits=allocated,
                    remainingUnmet=remaining,
                    reason=reason,
                )
            )

    unmet_demands.sort(
        key=lambda u: (crit_rank[u.criticality], -u.remainingUnmet, u.facilityId)
    )

    return OptimizationResponse(
        solverEngine="OR-Tools CBC (Python Backend)",
        status=status_label,
        simDate=request.simDate,
        district=request.district,
        enforceRouteRestrictions=request.enforceRouteRestrictions,
        targetCoverageDays=request.targetCoverageDays,
        transfers=transfers,
        unmetDemands=unmet_demands,
        summary=OptimizationSummary(
            totalDemandUnits=total_demand_units,
            totalTransferredUnits=total_transferred_units,
            totalRemainingUnmetUnits=total_remaining_unmet,
            transferCount=len(transfers),
            nearExpiryUnitsRescued=near_expiry_rescued,
            expiredBatchesExcluded=expired_batches_excluded,
            excludedExpiredUnits=excluded_expired_units,
            totalTransportDistanceKm=round(total_distance_km, 1),
        ),
    )
