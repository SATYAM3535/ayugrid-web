import {
  Criticality,
  DistrictTwin,
  daysBetweenIsoDates,
  getFacilityReserveThresholdDays,
  getParentFacilityId,
} from '../data/districtTwin';

export interface OptimizerFacilityInput {
  facilityId: string;
  name: string;
  type: string;
  hasColdChain: boolean;
  roadRestricted: boolean;
  distanceFromWarehouseKm: number;
  reserveThresholdDays: number;
}

export interface OptimizerMedicineInput {
  medicineId: string;
  name: string;
  strength: string;
  dosageForm: string;
  unit: string;
  criticality: Criticality;
  requiresColdChain: boolean;
}

export interface OptimizerBatchInput {
  batchNumber: string;
  facilityId: string;
  medicineId: string;
  quantity: number;
  reservedQuantity: number;
  expiryDate: string;
  dailyConsumption: number;
  source: string;
}

export interface OptimizationRequestPayload {
  simDate: string;
  district: string;
  enforceRouteRestrictions: boolean;
  targetCoverageDays: number;
  facilities: OptimizerFacilityInput[];
  medicines: OptimizerMedicineInput[];
  batches: OptimizerBatchInput[];
}

export interface TransferPlanItem {
  transferId: string;
  fromFacilityId: string;
  fromFacilityName: string;
  toFacilityId: string;
  toFacilityName: string;
  medicineId: string;
  medicineName: string;
  strength: string;
  dosageForm: string;
  unit: string;
  criticality: Criticality;
  batchNumber: string;
  expiryDate: string;
  daysToExpiry: number;
  isNearExpiryRescue: boolean;
  quantity: number;
  distanceKm: number;
  coldChainRequired: boolean;
}

export interface UnmetDemandItem {
  facilityId: string;
  facilityName: string;
  medicineId: string;
  medicineName: string;
  unit: string;
  criticality: Criticality;
  currentUsable: number;
  targetUnits: number;
  initialNeed: number;
  allocatedUnits: number;
  remainingUnmet: number;
  reason: string;
}

export interface OptimizationSummary {
  totalDemandUnits: number;
  totalTransferredUnits: number;
  totalRemainingUnmetUnits: number;
  transferCount: number;
  nearExpiryUnitsRescued: number;
  expiredBatchesExcluded: number;
  excludedExpiredUnits: number;
  totalTransportDistanceKm: number;
}

export interface OptimizationResult {
  solverEngine: string;
  status: string;
  simDate: string;
  district: string;
  enforceRouteRestrictions: boolean;
  targetCoverageDays: number;
  transfers: TransferPlanItem[];
  unmetDemands: UnmetDemandItem[];
  summary: OptimizationSummary;
}

const CRITICALITY_RANK: Record<Criticality, number> = {
  'Essential-LifeSaving': 0,
  'Essential-Standard': 1,
  Supportive: 2,
};

export function estimateTransportDistanceKm(
  origin: OptimizerFacilityInput,
  dest: OptimizerFacilityInput,
): number {
  if (origin.facilityId === dest.facilityId) return 0;
  if (origin.facilityId === 'WH-01' || dest.facilityId === 'WH-01') {
    return Number(
      Math.abs(
        origin.distanceFromWarehouseKm - dest.distanceFromWarehouseKm,
      ).toFixed(1),
    );
  }
  const pOrigin = getParentFacilityId(origin.facilityId);
  const pDest = getParentFacilityId(dest.facilityId);
  if (pOrigin === pDest) {
    return Number(
      (
        12 +
        Math.abs(origin.distanceFromWarehouseKm - dest.distanceFromWarehouseKm)
      ).toFixed(1),
    );
  }
  return Number(
    (origin.distanceFromWarehouseKm + dest.distanceFromWarehouseKm).toFixed(1),
  );
}

export function buildOptimizationPayload(
  twin: DistrictTwin,
  enforceRouteRestrictions: boolean,
  targetCoverageDays: number,
): OptimizationRequestPayload {
  return {
    simDate: twin.simDate,
    district: twin.district,
    enforceRouteRestrictions,
    targetCoverageDays,
    facilities: twin.facilities.map((f) => ({
      facilityId: f.facilityId,
      name: f.name,
      type: f.type,
      hasColdChain: f.hasColdChain,
      roadRestricted: f.roadRestricted,
      distanceFromWarehouseKm: f.distanceFromWarehouseKm,
      reserveThresholdDays: getFacilityReserveThresholdDays(f.type),
    })),
    medicines: twin.medicines.map((m) => ({
      medicineId: m.medicineId,
      name: m.name,
      strength: m.strength,
      dosageForm: m.dosageForm,
      unit: m.unit,
      criticality: m.criticality,
      requiresColdChain: m.requiresColdChain,
    })),
    batches: twin.batches.map((b) => ({
      batchNumber: b.batchNumber,
      facilityId: b.facilityId,
      medicineId: b.medicineId,
      quantity: b.quantity,
      reservedQuantity: b.reservedQuantity,
      expiryDate: b.expiryDate,
      dailyConsumption: b.dailyConsumption,
      source: b.source,
    })),
  };
}

/**
 * Deterministic constrained redistribution fallback solver mirroring backend/optimizer.py.
 */
export function solveRedistributionFallback(
  request: OptimizationRequestPayload,
): OptimizationResult {
  const facilityMap = new Map(request.facilities.map((f) => [f.facilityId, f]));
  const medicineMap = new Map(request.medicines.map((m) => [m.medicineId, m]));

  let expiredBatchesExcluded = 0;
  let excludedExpiredUnits = 0;

  interface ValidBatchEntry {
    batch: OptimizerBatchInput;
    remainingUsable: number;
    daysToExpiry: number;
  }

  const pairBatches = new Map<string, ValidBatchEntry[]>();
  const pairDailyBurn = new Map<string, number>();

  for (const batch of request.batches) {
    if (!facilityMap.has(batch.facilityId) || !medicineMap.has(batch.medicineId)) {
      continue;
    }
    const key = `${batch.facilityId}::${batch.medicineId}`;
    pairDailyBurn.set(key, batch.dailyConsumption);

    const daysLeft = daysBetweenIsoDates(request.simDate, batch.expiryDate);
    if (daysLeft <= 0) {
      expiredBatchesExcluded += 1;
      excludedExpiredUnits += Math.max(0, batch.quantity);
      continue;
    }

    const usableInBatch = Math.max(0, batch.quantity - batch.reservedQuantity);
    const list = pairBatches.get(key) ?? [];
    list.push({
      batch,
      remainingUsable: usableInBatch,
      daysToExpiry: daysLeft,
    });
    pairBatches.set(key, list);
  }

  const usableByPair = new Map<string, number>();
  const spareableByPair = new Map<string, number>();

  interface NeedEntry {
    facility: OptimizerFacilityInput;
    medicine: OptimizerMedicineInput;
    currentUsable: number;
    targetUnits: number;
    initialNeed: number;
    remainingNeed: number;
    allocatedUnits: number;
  }

  const needs: NeedEntry[] = [];

  for (const fac of request.facilities) {
    for (const med of request.medicines) {
      const key = `${fac.facilityId}::${med.medicineId}`;
      const daily = pairDailyBurn.get(key) ?? 0;
      const validList = pairBatches.get(key) ?? [];
      const usable = validList.reduce((s, item) => s + item.remainingUsable, 0);
      usableByPair.set(key, usable);

      if (daily <= 0 && validList.length === 0) continue;

      const protectedReserve = Math.ceil(daily * fac.reserveThresholdDays);
      spareableByPair.set(key, Math.max(0, usable - protectedReserve));

      const targetUnits = Math.ceil(daily * request.targetCoverageDays);
      const initialNeed = Math.max(0, targetUnits - usable);
      if (initialNeed > 0) {
        needs.push({
          facility: fac,
          medicine: med,
          currentUsable: usable,
          targetUnits,
          initialNeed,
          remainingNeed: initialNeed,
          allocatedUnits: 0,
        });
      }
    }
  }

  // Prioritize Essential-LifeSaving > Essential-Standard > Supportive, then largest deficit
  needs.sort((a, b) => {
    const rankDiff =
      CRITICALITY_RANK[a.medicine.criticality] -
      CRITICALITY_RANK[b.medicine.criticality];
    if (rankDiff !== 0) return rankDiff;
    if (b.initialNeed !== a.initialNeed) return b.initialNeed - a.initialNeed;
    return a.facility.facilityId.localeCompare(b.facility.facilityId);
  });

  const transfers: TransferPlanItem[] = [];
  let nearExpiryUnitsRescued = 0;
  let totalTransportDistanceKm = 0;

  for (const needItem of needs) {
    const { facility: destFac, medicine: med } = needItem;

    if (med.requiresColdChain && !destFac.hasColdChain) continue;
    if (request.enforceRouteRestrictions && destFac.roadRestricted) continue;

    // Collect eligible donor batches strictly matching spec
    interface DonorCandidate {
      donorFac: OptimizerFacilityInput;
      donorKey: string;
      entry: ValidBatchEntry;
      distanceKm: number;
      isNearExpiry: boolean;
    }

    const candidates: DonorCandidate[] = [];
    for (const donorFac of request.facilities) {
      if (donorFac.facilityId === destFac.facilityId) continue;
      if (request.enforceRouteRestrictions && donorFac.roadRestricted) continue;

      const donorKey = `${donorFac.facilityId}::${med.medicineId}`;
      const spare = spareableByPair.get(donorKey) ?? 0;
      if (spare <= 0) continue;

      const distKm = estimateTransportDistanceKm(donorFac, destFac);
      const entries = pairBatches.get(donorKey) ?? [];
      for (const entry of entries) {
        if (entry.remainingUsable <= 0) continue;
        const donorMed = medicineMap.get(entry.batch.medicineId);
        if (
          !donorMed ||
          donorMed.medicineId !== med.medicineId ||
          donorMed.strength !== med.strength ||
          donorMed.dosageForm !== med.dosageForm ||
          donorMed.unit !== med.unit
        ) {
          continue;
        }
        candidates.push({
          donorFac,
          donorKey,
          entry,
          distanceKm: distKm,
          isNearExpiry: entry.daysToExpiry < 35,
        });
      }
    }

    // Prioritize FEFO near-expiry rescue first, then shorter distance, then earlier expiry
    candidates.sort((a, b) => {
      if (a.isNearExpiry !== b.isNearExpiry) return a.isNearExpiry ? -1 : 1;
      if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
      if (a.entry.daysToExpiry !== b.entry.daysToExpiry) {
        return a.entry.daysToExpiry - b.entry.daysToExpiry;
      }
      return a.entry.batch.batchNumber.localeCompare(b.entry.batch.batchNumber);
    });

    for (const cand of candidates) {
      if (needItem.remainingNeed <= 0) break;
      const spareLeft = spareableByPair.get(cand.donorKey) ?? 0;
      if (spareLeft <= 0 || cand.entry.remainingUsable <= 0) continue;

      const take = Math.min(
        needItem.remainingNeed,
        spareLeft,
        cand.entry.remainingUsable,
      );
      if (take <= 0) continue;

      needItem.remainingNeed -= take;
      needItem.allocatedUnits += take;
      cand.entry.remainingUsable -= take;
      spareableByPair.set(cand.donorKey, spareLeft - take);

      if (cand.isNearExpiry) nearExpiryUnitsRescued += take;
      totalTransportDistanceKm += cand.distanceKm;

      transfers.push({
        transferId: `TRF-${String(transfers.length + 1).padStart(3, '0')}`,
        fromFacilityId: cand.donorFac.facilityId,
        fromFacilityName: cand.donorFac.name,
        toFacilityId: destFac.facilityId,
        toFacilityName: destFac.name,
        medicineId: med.medicineId,
        medicineName: med.name,
        strength: med.strength,
        dosageForm: med.dosageForm,
        unit: med.unit,
        criticality: med.criticality,
        batchNumber: cand.entry.batch.batchNumber,
        expiryDate: cand.entry.batch.expiryDate,
        daysToExpiry: cand.entry.daysToExpiry,
        isNearExpiryRescue: cand.isNearExpiry,
        quantity: take,
        distanceKm: cand.distanceKm,
        coldChainRequired: med.requiresColdChain,
      });
    }
  }

  transfers.sort((a, b) => {
    const critDiff =
      CRITICALITY_RANK[a.criticality] - CRITICALITY_RANK[b.criticality];
    if (critDiff !== 0) return critDiff;
    if (a.daysToExpiry !== b.daysToExpiry) return a.daysToExpiry - b.daysToExpiry;
    if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
    return a.toFacilityId.localeCompare(b.toFacilityId);
  });
  transfers.forEach((t, idx) => {
    t.transferId = `TRF-${String(idx + 1).padStart(3, '0')}`;
  });

  const unmetDemands: UnmetDemandItem[] = needs
    .filter((n) => n.remainingNeed > 0)
    .map((n) => {
      let reason = 'Insufficient protected spareable supply across eligible donors';
      if (n.medicine.requiresColdChain && !n.facility.hasColdChain) {
        reason = 'Blocked: destination lacks cold-chain storage';
      } else if (request.enforceRouteRestrictions && n.facility.roadRestricted) {
        reason = 'Blocked: seasonal road restriction active';
      }
      return {
        facilityId: n.facility.facilityId,
        facilityName: n.facility.name,
        medicineId: n.medicine.medicineId,
        medicineName: n.medicine.name,
        unit: n.medicine.unit,
        criticality: n.medicine.criticality,
        currentUsable: n.currentUsable,
        targetUnits: n.targetUnits,
        initialNeed: n.initialNeed,
        allocatedUnits: n.allocatedUnits,
        remainingUnmet: n.remainingNeed,
        reason,
      };
    });

  const totalDemandUnits = needs.reduce((s, n) => s + n.initialNeed, 0);
  const totalTransferredUnits = transfers.reduce((s, t) => s + t.quantity, 0);
  const totalRemainingUnmetUnits = unmetDemands.reduce(
    (s, u) => s + u.remainingUnmet,
    0,
  );

  return {
    solverEngine: 'Local Deterministic Fallback (Browser)',
    status: 'OPTIMAL',
    simDate: request.simDate,
    district: request.district,
    enforceRouteRestrictions: request.enforceRouteRestrictions,
    targetCoverageDays: request.targetCoverageDays,
    transfers,
    unmetDemands,
    summary: {
      totalDemandUnits,
      totalTransferredUnits,
      totalRemainingUnmetUnits,
      transferCount: transfers.length,
      nearExpiryUnitsRescued,
      expiredBatchesExcluded,
      excludedExpiredUnits,
      totalTransportDistanceKm: Number(totalTransportDistanceKm.toFixed(1)),
    },
  };
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(
  /\/$/,
  '',
);

export async function runRedistributionOptimization(
  twin: DistrictTwin,
  enforceRouteRestrictions: boolean,
  targetCoverageDays: number,
): Promise<OptimizationResult> {
  const payload = buildOptimizationPayload(
    twin,
    enforceRouteRestrictions,
    targetCoverageDays,
  );

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 3000);
    const response = await fetch(`${API_BASE_URL}/api/optimize-redistribution`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    window.clearTimeout(timeoutId);

    if (response.ok) {
      return (await response.json()) as OptimizationResult;
    }
  } catch {
    // Backend unavailable or timed out — use deterministic local solver
  }

  return solveRedistributionFallback(payload);
}
