import {
  ACUTE_STOCKOUT_THRESHOLD_DAYS,
  DONOR_SURPLUS_THRESHOLD_DAYS,
  DistrictKPIs,
  DistrictName,
  DistrictTwin,
  FacilityRiskTier,
  Medicine,
  WATCH_COVERAGE_THRESHOLD_DAYS,
  simulateDistrictTwin,
} from '../data/districtTwin';

export const WMA_7_WEIGHTS = [0.05, 0.05, 0.1, 0.1, 0.15, 0.25, 0.3] as const;

export type SurgeScenarioId = 'baseline' | 'dengue' | 'malaria' | 'monsoon';

export interface SurgeScenarioMeta {
  id: SurgeScenarioId;
  label: string;
  defaultMultiplier: number;
  stressTestNote: string;
  targetMedicineIds: string[] | 'ACUTE_CARE' | 'ALL';
}

export const SURGE_SCENARIOS: SurgeScenarioMeta[] = [
  {
    id: 'baseline',
    label: 'Baseline Demand',
    defaultMultiplier: 1.0,
    stressTestNote:
      'Hypothetical stress test baseline using 7-day weighted moving average consumption (1.0x).',
    targetMedicineIds: 'ALL',
  },
  {
    id: 'dengue',
    label: 'Dengue Surge',
    defaultMultiplier: 1.8,
    stressTestNote:
      'Hypothetical stress test (not an epidemiological forecast): scales fever, IV hydration, and NS1 diagnostic demand.',
    targetMedicineIds: ['MED-02', 'MED-03', 'MED-08', 'MED-09'],
  },
  {
    id: 'malaria',
    label: 'Malaria Surge',
    defaultMultiplier: 1.7,
    stressTestNote:
      'Hypothetical stress test (not an epidemiological forecast): scales antimalarial, antipyretic, and severe-sepsis care.',
    targetMedicineIds: ['MED-01', 'MED-02', 'MED-06', 'MED-08'],
  },
  {
    id: 'monsoon',
    label: 'Seasonal Monsoon Surge',
    defaultMultiplier: 1.4,
    stressTestNote:
      'Hypothetical stress test (not an epidemiological forecast): scales Essential-LifeSaving and Essential-Standard items.',
    targetMedicineIds: 'ACUTE_CARE',
  },
];

export interface ForecastConfig {
  scenarioId: SurgeScenarioId;
  multiplier: number;
  affectedFacilityIds?: Set<string>;
}

export interface ForecastLineResult {
  facilityId: string;
  facilityName: string;
  facilityType: string;
  hasColdChain: boolean;
  roadRestricted: boolean;
  medicineId: string;
  medicineName: string;
  criticality: Medicine['criticality'];
  unit: string;
  requiresColdChain: boolean;
  usableStock: number;
  reservedStock: number;
  wma7Daily: number;
  effectiveMultiplier: number;
  surgeDailyDemand: number;
  expected7dBaseline: number;
  expected14dBaseline: number;
  expected7dSurge: number;
  expected14dSurge: number;
  coverageDaysBaseline: number;
  coverageDaysSurge: number;
  shortage7dUnits: number;
  shortage14dUnits: number;
  riskTierBaseline: FacilityRiskTier;
  riskTierSurge: FacilityRiskTier;
  history14d: number[];
  projected7dSeries: number[];
  mae: number | null;
  mapePercent: number | null;
}

export interface DistrictForecastSummary {
  simDate: string;
  dayOffset: number;
  scenario: SurgeScenarioMeta;
  multiplier: number;
  affectedFacilityCount: number;
  totalExpected7dBaseline: number;
  totalExpected14dBaseline: number;
  totalExpected7dSurge: number;
  totalExpected14dSurge: number;
  totalShortage7dUnits: number;
  totalShortage14dUnits: number;
  baselineCriticalLines: number;
  surgeCriticalLines: number;
  baselineWatchLines: number;
  surgeWatchLines: number;
  districtMae: number | null;
  districtMapePercent: number | null;
  realizedStepCount: number;
  lines: ForecastLineResult[];
}

export function computeWma7(history14d: number[]): number {
  if (history14d.length === 0) return 0;
  const recent = history14d.slice(-7);
  const weights = WMA_7_WEIGHTS.slice(WMA_7_WEIGHTS.length - recent.length);
  const weightSum = weights.reduce((acc, w) => acc + w, 0);
  if (weightSum <= 0) return 0;
  const weightedTotal = recent.reduce(
    (sum, val, idx) => sum + val * weights[idx],
    0,
  );
  return Number((weightedTotal / weightSum).toFixed(2));
}

function classifyCoverageTier(coverageDays: number): FacilityRiskTier {
  if (coverageDays < ACUTE_STOCKOUT_THRESHOLD_DAYS) return 'Critical';
  if (coverageDays < WATCH_COVERAGE_THRESHOLD_DAYS) return 'Watch';
  if (coverageDays > DONOR_SURPLUS_THRESHOLD_DAYS) return 'Surplus';
  return 'Healthy';
}

function isMedicineTargetedByScenario(
  med: Medicine,
  scenario: SurgeScenarioMeta,
): boolean {
  if (scenario.targetMedicineIds === 'ALL') return true;
  if (scenario.targetMedicineIds === 'ACUTE_CARE') {
    return (
      med.criticality === 'Essential-LifeSaving' ||
      med.criticality === 'Essential-Standard'
    );
  }
  return scenario.targetMedicineIds.includes(med.medicineId);
}

interface AccuracyAccumulator {
  absErrors: number[];
  pctErrors: number[];
}

function computeRealizedErrorMap(
  district: DistrictName,
  dayOffset: number,
): Map<string, AccuracyAccumulator> {
  const map = new Map<string, AccuracyAccumulator>();
  if (dayOffset <= 0) return map;

  const stepsToEvaluate = Math.min(dayOffset, 14);
  for (let t = 0; t < stepsToEvaluate; t += 1) {
    const prevTwin = simulateDistrictTwin(district, t);
    const nextTwin = simulateDistrictTwin(district, t + 1);

    const prevHistoryMap = new Map<string, number[]>();
    for (const b of prevTwin.batches) {
      const key = `${b.facilityId}::${b.medicineId}`;
      if (!prevHistoryMap.has(key)) {
        prevHistoryMap.set(key, b.history14d);
      }
    }

    const nextHistoryMap = new Map<string, number[]>();
    for (const b of nextTwin.batches) {
      const key = `${b.facilityId}::${b.medicineId}`;
      if (!nextHistoryMap.has(key)) {
        nextHistoryMap.set(key, b.history14d);
      }
    }

    for (const [key, prevHist] of prevHistoryMap.entries()) {
      const nextHist = nextHistoryMap.get(key);
      if (!nextHist || nextHist.length === 0) continue;
      const forecast = computeWma7(prevHist);
      const actual = nextHist[nextHist.length - 1];
      const absErr = Math.abs(actual - forecast);

      let acc = map.get(key);
      if (!acc) {
        acc = { absErrors: [], pctErrors: [] };
        map.set(key, acc);
      }
      acc.absErrors.push(absErr);
      if (actual > 0) {
        acc.pctErrors.push((absErr / actual) * 100);
      }
    }
  }

  return map;
}

export function evaluateDistrictForecast(
  twin: DistrictTwin,
  kpis: DistrictKPIs,
  config: ForecastConfig,
): DistrictForecastSummary {
  const scenario =
    SURGE_SCENARIOS.find((s) => s.id === config.scenarioId) ?? SURGE_SCENARIOS[0];
  const clampedMultiplier = Math.min(3.5, Math.max(1.0, config.multiplier));

  const facilityMap = new Map(twin.facilities.map((f) => [f.facilityId, f]));
  const medicineMap = new Map(twin.medicines.map((m) => [m.medicineId, m]));

  // Map latest 14-day consumption history per (facilityId, medicineId)
  const historyMap = new Map<string, number[]>();
  for (const b of twin.batches) {
    const key = `${b.facilityId}::${b.medicineId}`;
    if (!historyMap.has(key)) {
      historyMap.set(key, b.history14d);
    }
  }

  const realizedErrorMap = computeRealizedErrorMap(twin.district, twin.dayOffset);
  const allAbsErrors: number[] = [];
  const allPctErrors: number[] = [];

  const affectedFacilities =
    config.affectedFacilityIds ??
    new Set(twin.facilities.map((f) => f.facilityId));

  const lines: ForecastLineResult[] = [];

  for (const status of kpis.facilityMedicineStatuses) {
    const fac = facilityMap.get(status.facilityId);
    const med = medicineMap.get(status.medicineId);
    if (!fac || !med) continue;

    const key = `${status.facilityId}::${status.medicineId}`;
    const history14d = historyMap.get(key) ?? Array(14).fill(status.dailyConsumption);
    const wma7Daily = computeWma7(history14d);

    const isFacilityAffected = affectedFacilities.has(status.facilityId);
    const isMedTargeted = isMedicineTargetedByScenario(med, scenario);
    const effectiveMultiplier =
      isFacilityAffected && isMedTargeted ? clampedMultiplier : 1.0;

    const surgeDailyDemand = Number((wma7Daily * effectiveMultiplier).toFixed(2));
    const expected7dBaseline = Math.round(wma7Daily * 7);
    const expected14dBaseline = Math.round(wma7Daily * 14);
    const expected7dSurge = Math.round(surgeDailyDemand * 7);
    const expected14dSurge = Math.round(surgeDailyDemand * 14);

    const coverageDaysBaseline =
      wma7Daily > 0 ? Number((status.usableStock / wma7Daily).toFixed(1)) : 0;
    const coverageDaysSurge =
      surgeDailyDemand > 0
        ? Number((status.usableStock / surgeDailyDemand).toFixed(1))
        : 0;

    const shortage7dUnits = Math.max(0, expected7dSurge - status.usableStock);
    const shortage14dUnits = Math.max(0, expected14dSurge - status.usableStock);

    const riskTierBaseline = classifyCoverageTier(coverageDaysBaseline);
    const riskTierSurge = classifyCoverageTier(coverageDaysSurge);

    const errAcc = realizedErrorMap.get(key);
    let mae: number | null = null;
    let mapePercent: number | null = null;
    if (errAcc && errAcc.absErrors.length > 0) {
      mae = Number(
        (
          errAcc.absErrors.reduce((a, b) => a + b, 0) / errAcc.absErrors.length
        ).toFixed(2),
      );
      allAbsErrors.push(...errAcc.absErrors);
      if (errAcc.pctErrors.length > 0) {
        mapePercent = Number(
          (
            errAcc.pctErrors.reduce((a, b) => a + b, 0) / errAcc.pctErrors.length
          ).toFixed(1),
        );
        allPctErrors.push(...errAcc.pctErrors);
      }
    }

    const projected7dSeries = Array.from({ length: 7 }, () =>
      Number(surgeDailyDemand.toFixed(1)),
    );

    lines.push({
      facilityId: fac.facilityId,
      facilityName: fac.name,
      facilityType: fac.type,
      hasColdChain: fac.hasColdChain,
      roadRestricted: fac.roadRestricted,
      medicineId: med.medicineId,
      medicineName: med.name,
      criticality: med.criticality,
      unit: med.unit,
      requiresColdChain: med.requiresColdChain,
      usableStock: status.usableStock,
      reservedStock: status.reservedStock,
      wma7Daily,
      effectiveMultiplier,
      surgeDailyDemand,
      expected7dBaseline,
      expected14dBaseline,
      expected7dSurge,
      expected14dSurge,
      coverageDaysBaseline,
      coverageDaysSurge,
      shortage7dUnits,
      shortage14dUnits,
      riskTierBaseline,
      riskTierSurge,
      history14d,
      projected7dSeries,
      mae,
      mapePercent,
    });
  }

  lines.sort((a, b) => {
    if (a.coverageDaysSurge !== b.coverageDaysSurge) {
      return a.coverageDaysSurge - b.coverageDaysSurge;
    }
    return b.shortage14dUnits - a.shortage14dUnits;
  });

  const totalExpected7dBaseline = lines.reduce(
    (sum, l) => sum + l.expected7dBaseline,
    0,
  );
  const totalExpected14dBaseline = lines.reduce(
    (sum, l) => sum + l.expected14dBaseline,
    0,
  );
  const totalExpected7dSurge = lines.reduce((sum, l) => sum + l.expected7dSurge, 0);
  const totalExpected14dSurge = lines.reduce(
    (sum, l) => sum + l.expected14dSurge,
    0,
  );
  const totalShortage7dUnits = lines.reduce((sum, l) => sum + l.shortage7dUnits, 0);
  const totalShortage14dUnits = lines.reduce(
    (sum, l) => sum + l.shortage14dUnits,
    0,
  );

  const baselineCriticalLines = lines.filter(
    (l) => l.riskTierBaseline === 'Critical',
  ).length;
  const surgeCriticalLines = lines.filter(
    (l) => l.riskTierSurge === 'Critical',
  ).length;
  const baselineWatchLines = lines.filter(
    (l) => l.riskTierBaseline === 'Watch',
  ).length;
  const surgeWatchLines = lines.filter((l) => l.riskTierSurge === 'Watch').length;

  const districtMae =
    allAbsErrors.length > 0
      ? Number(
          (
            allAbsErrors.reduce((a, b) => a + b, 0) / allAbsErrors.length
          ).toFixed(2),
        )
      : null;

  const districtMapePercent =
    allPctErrors.length > 0
      ? Number(
          (
            allPctErrors.reduce((a, b) => a + b, 0) / allPctErrors.length
          ).toFixed(1),
        )
      : null;

  return {
    simDate: twin.simDate,
    dayOffset: twin.dayOffset,
    scenario,
    multiplier: clampedMultiplier,
    affectedFacilityCount: affectedFacilities.size,
    totalExpected7dBaseline,
    totalExpected14dBaseline,
    totalExpected7dSurge,
    totalExpected14dSurge,
    totalShortage7dUnits,
    totalShortage14dUnits,
    baselineCriticalLines,
    surgeCriticalLines,
    baselineWatchLines,
    surgeWatchLines,
    districtMae,
    districtMapePercent,
    realizedStepCount: Math.min(twin.dayOffset, 14),
    lines,
  };
}
