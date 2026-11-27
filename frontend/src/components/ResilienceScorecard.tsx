import React from 'react';
import { ArrowRight, Clock, Gauge, ShieldCheck } from 'lucide-react';
import { ResilienceScorecardData } from '../engine/resilienceScorecard';

interface ResilienceScorecardProps {
  scorecard: ResilienceScorecardData;
}

export const ResilienceScorecard: React.FC<ResilienceScorecardProps> = ({
  scorecard,
}) => {
  const { baseline, ayugrid } = scorecard;

  const stockoutReduction =
    baseline.stockoutLinesUnder3d - ayugrid.stockoutLinesUnder3d;

  const rows = [
    {
      metric: 'Projected Stockout Events (< 3d cover)',
      baselineVal: `${baseline.stockoutLinesUnder3d} lines (${baseline.affectedPhcCount} PHCs)`,
      ayugridVal: `${ayugrid.stockoutLinesUnder3d} lines (${ayugrid.affectedPhcCount} PHCs)`,
      delta:
        stockoutReduction > 0
          ? `-${stockoutReduction} critical lines`
          : 'No change',
      positive: stockoutReduction > 0,
    },
    {
      metric: 'Severe Stockout Events (< 1d cover)',
      baselineVal: `${baseline.stockoutLinesUnder1d} lines`,
      ayugridVal: `${ayugrid.stockoutLinesUnder1d} lines`,
      delta: `${ayugrid.stockoutLinesUnder1d - baseline.stockoutLinesUnder1d} lines`,
      positive: ayugrid.stockoutLinesUnder1d <= baseline.stockoutLinesUnder1d,
    },
    {
      metric: 'Shortfall Demand Fulfillment Rate',
      baselineVal: `${baseline.shortfallFulfillmentRatePercent.toFixed(1)}%`,
      ayugridVal: `${ayugrid.shortfallFulfillmentRatePercent.toFixed(1)}%`,
      delta: `+${(
        ayugrid.shortfallFulfillmentRatePercent -
        baseline.shortfallFulfillmentRatePercent
      ).toFixed(1)} pts`,
      positive:
        ayugrid.shortfallFulfillmentRatePercent >
        baseline.shortfallFulfillmentRatePercent,
    },
    {
      metric: 'Remaining Unmet Replenishment Demand',
      baselineVal: `${baseline.remainingUnmetUnits.toLocaleString()} units`,
      ayugridVal: `${ayugrid.remainingUnmetUnits.toLocaleString()} units`,
      delta: `-${(
        baseline.remainingUnmetUnits - ayugrid.remainingUnmetUnits
      ).toLocaleString()} units`,
      positive: ayugrid.remainingUnmetUnits < baseline.remainingUnmetUnits,
    },
    {
      metric: 'Total Redistribution Distance',
      baselineVal: `${baseline.totalRedistributionDistanceKm} km`,
      ayugridVal: `${ayugrid.totalRedistributionDistanceKm} km`,
      delta: `${ayugrid.totalRedistributionDistanceKm} km dispatched`,
      positive: true,
    },
    {
      metric: 'Expiry-Related Wastage Risk (< 35d)',
      baselineVal: `${baseline.nearExpiryUnitsStranded.toLocaleString()} units stranded`,
      ayugridVal: `${ayugrid.nearExpiryUnitsStranded.toLocaleString()} stranded (${ayugrid.nearExpiryUnitsRescued.toLocaleString()} rescued)`,
      delta:
        ayugrid.nearExpiryUnitsRescued > 0
          ? `${ayugrid.nearExpiryUnitsRescued.toLocaleString()} FEFO rescued`
          : '0 rescued',
      positive: ayugrid.nearExpiryUnitsRescued > 0,
    },
    {
      metric: 'Recommendation Generation Time',
      baselineVal: 'Manual / Ad-hoc',
      ayugridVal: `${ayugrid.recommendationGenerationTimeMs} ms`,
      delta: scorecard.solverEngine,
      positive: true,
    },
  ];

  return (
    <section
      aria-label="District Resilience Scorecard"
      className="rounded border border-slate-200 bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <Gauge className="h-4 w-4 text-[#0F766E]" />
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">
              District Resilience Scorecard — Counterfactual Comparison
            </h2>
            <p className="text-xs text-slate-500">
              Live comparison on {scorecard.district} ({scorecard.simDate}) computed from current digital twin state and optimizer output.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded border border-[#99F6E4] bg-[#F0FDFA] px-2.5 py-1 font-semibold text-[#0F766E]">
            <Clock className="h-3.5 w-3.5" />
            Solve: {ayugrid.recommendationGenerationTimeMs} ms
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1 font-semibold text-[#15803D]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Live Computed
          </span>
        </div>
      </div>

      {/* Side-by-Side Counterfactual Summary Cards */}
      <div className="grid grid-cols-1 gap-4 border-b border-slate-200 bg-[#F8FAFC] p-4 md:grid-cols-2">
        <div className="rounded border border-slate-300 bg-white p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Counterfactual A — {baseline.label}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
            <div>
              <div className="text-[11px] text-slate-500">Stockouts (&lt; 3d)</div>
              <div className="mt-0.5 text-xl font-bold tabular-nums text-[#B91C1C]">
                {baseline.stockoutLinesUnder3d} lines
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Fulfillment</div>
              <div className="mt-0.5 text-xl font-bold tabular-nums text-[#0F172A]">
                {baseline.shortfallFulfillmentRatePercent.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Unmet Need</div>
              <div className="mt-0.5 text-xl font-bold tabular-nums text-[#B91C1C]">
                {baseline.remainingUnmetUnits.toLocaleString()}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded border-2 border-[#0F766E] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
              Counterfactual B — {ayugrid.label}
            </span>
            <span className="rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
              FEFO + RESERVE PROTECTED
            </span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-3 text-xs">
            <div>
              <div className="text-[11px] text-slate-500">Stockouts (&lt; 3d)</div>
              <div className="mt-0.5 text-xl font-bold tabular-nums text-[#0F766E]">
                {ayugrid.stockoutLinesUnder3d} lines
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Fulfillment</div>
              <div className="mt-0.5 text-xl font-bold tabular-nums text-[#15803D]">
                {ayugrid.shortfallFulfillmentRatePercent.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Unmet Need</div>
              <div className="mt-0.5 text-xl font-bold tabular-nums text-[#0F172A]">
                {ayugrid.remainingUnmetUnits.toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Comparison Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Resilience Metric</th>
              <th className="px-4 py-2.5">Baseline (No Redistribution)</th>
              <th className="px-4 py-2.5">AyuGrid-Assisted Redistribution</th>
              <th className="px-4 py-2.5 text-right">Counterfactual Impact</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.metric} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-semibold text-[#0F172A]">
                  {r.metric}
                </td>
                <td className="px-4 py-2.5 tabular-nums text-slate-600">
                  {r.baselineVal}
                </td>
                <td className="px-4 py-2.5 font-semibold tabular-nums text-[#0F766E]">
                  {r.ayugridVal}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                      r.positive
                        ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                        : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    <ArrowRight className="h-3 w-3" />
                    {r.delta}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
