import {
  DistrictKPIs,
  DistrictTwin,
  StockBatchRecord,
  computeDistrictKPIs,
} from '../data/districtTwin';
import { OptimizationResult } from './optimizerFallback';

export interface CounterfactualMetrics {
  label: string;
  stockoutLinesUnder3d: number;
  stockoutLinesUnder1d: number;
  affectedPhcCount: number;
  shortfallFulfillmentRatePercent: number;
  remainingUnmetUnits: number;
  totalRedistributionDistanceKm: number;
  nearExpiryUnitsStranded: number;
  nearExpiryUnitsRescued: number;
  recommendationGenerationTimeMs: number;
}

export interface ResilienceScorecardData {
  district: string;
  simDate: string;
  solverEngine: string;
  totalShortfallBeforeUnits: number;
  baseline: CounterfactualMetrics;
  ayugrid: CounterfactualMetrics;
}

function buildPostRedistributionTwin(
  twin: DistrictTwin,
  optimization: OptimizationResult,
): DistrictTwin {
  const clonedBatches: StockBatchRecord[] = twin.batches.map((b) => ({
    ...b,
    history14d: [...b.history14d],
  }));

  for (const trf of optimization.transfers) {
    const donorBatch = clonedBatches.find(
      (b) =>
        b.facilityId === trf.fromFacilityId &&
        b.batchNumber === trf.batchNumber,
    );
    if (donorBatch) {
      const available = Math.max(0, donorBatch.quantity - donorBatch.reservedQuantity);
      const moveQty = Math.min(available, trf.quantity);
      donorBatch.quantity -= moveQty;

      const destTemplate = clonedBatches.find(
        (b) =>
          b.facilityId === trf.toFacilityId &&
          b.medicineId === trf.medicineId,
      );
      const daily = destTemplate?.dailyConsumption ?? donorBatch.dailyConsumption;
      const hist = destTemplate?.history14d
        ? [...destTemplate.history14d]
        : Array(14).fill(daily);

      clonedBatches.push({
        batchNumber: trf.batchNumber,
        facilityId: trf.toFacilityId,
        medicineId: trf.medicineId,
        quantity: moveQty,
        reservedQuantity: 0,
        expiryDate: trf.expiryDate,
        dailyConsumption: daily,
        history14d: hist,
        lastUpdated: `${twin.simDate}T10:30:00+05:30`,
        source: 'AyuGrid Transfer',
      });
    }
  }

  return {
    ...twin,
    batches: clonedBatches,
  };
}

export function computeResilienceScorecard(
  twin: DistrictTwin,
  baselineKpis: DistrictKPIs,
  optimization: OptimizationResult,
  generationTimeMs: number,
): ResilienceScorecardData {
  const postTwin = buildPostRedistributionTwin(twin, optimization);
  const postKpis = computeDistrictKPIs(postTwin);

  const baselineUnder3d = baselineKpis.facilityMedicineStatuses.filter(
    (s) => s.coverageDays < 3,
  ).length;
  const baselineUnder1d = baselineKpis.facilityMedicineStatuses.filter(
    (s) => s.coverageDays < 1,
  ).length;

  const postUnder3d = postKpis.facilityMedicineStatuses.filter(
    (s) => s.coverageDays < 3,
  ).length;
  const postUnder1d = postKpis.facilityMedicineStatuses.filter(
    (s) => s.coverageDays < 1,
  ).length;

  const totalDemand = optimization.summary.totalDemandUnits;
  const unmetAfter = optimization.summary.totalRemainingUnmetUnits;
  const fulfillmentAfter =
    totalDemand > 0
      ? Number((((totalDemand - unmetAfter) / totalDemand) * 100).toFixed(1))
      : 100.0;

  const nearExpiryTotal = baselineKpis.nearExpiryUnits;
  const rescuedUnits = optimization.summary.nearExpiryUnitsRescued;
  const strandedAfter = Math.max(0, nearExpiryTotal - rescuedUnits);

  return {
    district: twin.district,
    simDate: twin.simDate,
    solverEngine: optimization.solverEngine,
    totalShortfallBeforeUnits: totalDemand,
    baseline: {
      label: 'Baseline (Without Proactive Redistribution)',
      stockoutLinesUnder3d: baselineUnder3d,
      stockoutLinesUnder1d: baselineUnder1d,
      affectedPhcCount: baselineKpis.acuteStockoutPhcCount,
      shortfallFulfillmentRatePercent: totalDemand > 0 ? 0.0 : 100.0,
      remainingUnmetUnits: totalDemand,
      totalRedistributionDistanceKm: 0,
      nearExpiryUnitsStranded: nearExpiryTotal,
      nearExpiryUnitsRescued: 0,
      recommendationGenerationTimeMs: 0,
    },
    ayugrid: {
      label: 'AyuGrid-Assisted Redistribution',
      stockoutLinesUnder3d: postUnder3d,
      stockoutLinesUnder1d: postUnder1d,
      affectedPhcCount: postKpis.acuteStockoutPhcCount,
      shortfallFulfillmentRatePercent: fulfillmentAfter,
      remainingUnmetUnits: unmetAfter,
      totalRedistributionDistanceKm: optimization.summary.totalTransportDistanceKm,
      nearExpiryUnitsStranded: strandedAfter,
      nearExpiryUnitsRescued: rescuedUnits,
      recommendationGenerationTimeMs: Number(generationTimeMs.toFixed(1)),
    },
  };
}
