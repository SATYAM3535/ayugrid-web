import React, { useMemo, useState } from 'react';
import { AlertCircle, Sliders, TrendingUp } from 'lucide-react';
import { DistrictKPIs, DistrictTwin } from '../data/districtTwin';
import {
  SURGE_SCENARIOS,
  SurgeScenarioId,
  evaluateDistrictForecast,
} from '../engine/forecastAndSurge';
import { useLanguage } from '../i18n/LanguageContext';
import { RISK_TIER_STYLES } from '../utils/riskStyles';

interface OutbreakSurgePlannerProps {
  twin: DistrictTwin;
  kpis: DistrictKPIs;
}

export const OutbreakSurgePlanner: React.FC<OutbreakSurgePlannerProps> = ({
  twin,
  kpis,
}) => {
  const { t, localizeMedById } = useLanguage();
  const [scenarioId, setScenarioId] = useState<SurgeScenarioId>('dengue');
  const [multiplier, setMultiplier] = useState<number>(1.8);
  const [selectedFacilityIds, setSelectedFacilityIds] = useState<Set<string>>(
    () => new Set(twin.facilities.map((f) => f.facilityId)),
  );

  const handleSelectScenario = (id: SurgeScenarioId) => {
    setScenarioId(id);
    const meta = SURGE_SCENARIOS.find((s) => s.id === id);
    if (meta) setMultiplier(meta.defaultMultiplier);
  };

  const toggleFacility = (facilityId: string) => {
    setSelectedFacilityIds((prev) => {
      const next = new Set(prev);
      if (next.has(facilityId)) {
        next.delete(facilityId);
      } else {
        next.add(facilityId);
      }
      return next;
    });
  };

  const selectAll = () =>
    setSelectedFacilityIds(new Set(twin.facilities.map((f) => f.facilityId)));
  const selectPhcs = () =>
    setSelectedFacilityIds(
      new Set(twin.facilities.filter((f) => f.type === 'PHC').map((f) => f.facilityId)),
    );
  const selectChcs = () =>
    setSelectedFacilityIds(
      new Set(twin.facilities.filter((f) => f.type === 'CHC').map((f) => f.facilityId)),
    );
  const clearAll = () => setSelectedFacilityIds(new Set());

  const surgeEvaluation = useMemo(
    () =>
      evaluateDistrictForecast(twin, kpis, {
        scenarioId,
        multiplier,
        affectedFacilityIds: selectedFacilityIds,
      }),
    [twin, kpis, scenarioId, multiplier, selectedFacilityIds],
  );

  const impactedRows = useMemo(
    () =>
      surgeEvaluation.lines.filter(
        (l) => l.shortage14dUnits > 0 || l.effectiveMultiplier > 1.0,
      ),
    [surgeEvaluation.lines],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            {t('ospTitle')}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
            {twin.district} — {t('ospHeading')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Stress-test district medicine readiness against hypothetical surge multipliers. These are planning stress tests, not epidemiological forecasts.
          </p>
        </div>

        <div className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-xs font-semibold text-[#B45309]">
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5" />
            Hypothetical Stress Test Mode ({multiplier.toFixed(1)}x)
          </span>
        </div>
      </div>

      {/* Controls Card */}
      <section className="rounded border border-slate-200 bg-white p-4 space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Scenario Selector */}
          <div className="lg:col-span-7">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              1. Surge Scenario Preset
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SURGE_SCENARIOS.map((sc) => {
                const isActive = scenarioId === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => handleSelectScenario(sc.id)}
                    className={`rounded border p-3 text-left transition-colors ${
                      isActive
                        ? 'border-[#0F766E] bg-[#F0FDFA]'
                        : 'border-slate-200 bg-[#F8FAFC] hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0F172A]">
                        {sc.label}
                      </span>
                      <span className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#0F766E]">
                        {sc.defaultMultiplier.toFixed(1)}x
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">
                      {sc.stressTestNote}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Multiplier Slider */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded border border-slate-200 bg-[#F8FAFC] p-4">
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="osp-multiplier"
                  className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0F172A]"
                >
                  <Sliders className="h-3.5 w-3.5 text-[#0F766E]" />
                  <span>2. Demand Multiplier</span>
                </label>
                <span className="rounded border border-[#0F766E] bg-white px-2.5 py-0.5 font-mono text-sm font-bold text-[#0F766E]">
                  {multiplier.toFixed(1)}x
                </span>
              </div>
              <input
                id="osp-multiplier"
                type="range"
                min={1.0}
                max={3.5}
                step={0.1}
                value={multiplier}
                onChange={(e) => setMultiplier(Number(e.target.value))}
                className="mt-4 w-full accent-[#0F766E]"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-500">
                <span>1.0x Baseline</span>
                <span>2.0x Moderate</span>
                <span>3.5x Severe</span>
              </div>
            </div>

            <div className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-600">
              Active target:{' '}
              <strong className="text-[#0F172A]">
                {surgeEvaluation.scenario.label}
              </strong>{' '}
              across{' '}
              <strong className="tabular-nums text-[#0F766E]">
                {selectedFacilityIds.size} / {twin.facilities.length}
              </strong>{' '}
              selected facilities.
            </div>
          </div>
        </div>

        {/* Facility Multi-Select */}
        <div className="border-t border-slate-200 pt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              3. Affected Facilities ({selectedFacilityIds.size} Selected)
            </span>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={selectAll}
                className="rounded border border-slate-300 bg-white px-2 py-1 font-semibold text-[#0F172A] hover:bg-slate-50"
              >
                All Facilities
              </button>
              <button
                type="button"
                onClick={selectPhcs}
                className="rounded border border-slate-300 bg-white px-2 py-1 font-semibold text-[#0F172A] hover:bg-slate-50"
              >
                All PHCs
              </button>
              <button
                type="button"
                onClick={selectChcs}
                className="rounded border border-slate-300 bg-white px-2 py-1 font-semibold text-[#0F172A] hover:bg-slate-50"
              >
                All CHCs
              </button>
              <button
                type="button"
                onClick={clearAll}
                className="rounded border border-slate-300 bg-white px-2 py-1 font-semibold text-slate-600 hover:bg-slate-50"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {twin.facilities.map((fac) => {
              const selected = selectedFacilityIds.has(fac.facilityId);
              return (
                <button
                  key={fac.facilityId}
                  type="button"
                  onClick={() => toggleFacility(fac.facilityId)}
                  aria-pressed={selected}
                  className={`rounded border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    selected
                      ? 'border-[#0F766E] bg-[#0F766E] text-white'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {fac.facilityId} · {fac.name}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Live Surge KPI Summary */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            14d Surge Demand
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#0F172A]">
            {surgeEvaluation.totalExpected14dSurge.toLocaleString()} units
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Baseline 14d: {surgeEvaluation.totalExpected14dBaseline.toLocaleString()} units
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            14d Projected Shortage
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#B91C1C]">
            {surgeEvaluation.totalShortage14dUnits.toLocaleString()} units
          </div>
          <div className="mt-1 text-xs text-slate-500">
            7d shortfall: {surgeEvaluation.totalShortage7dUnits.toLocaleString()} units
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Critical Lines (&lt; 3d)
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-[#B91C1C]">
              {surgeEvaluation.surgeCriticalLines}
            </span>
            <span className="text-xs text-slate-500">
              vs {surgeEvaluation.baselineCriticalLines} baseline
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            +{surgeEvaluation.surgeCriticalLines - surgeEvaluation.baselineCriticalLines} induced critical lines
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Watch Lines (&lt; 7d)
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-[#B45309]">
              {surgeEvaluation.surgeWatchLines}
            </span>
            <span className="text-xs text-slate-500">
              vs {surgeEvaluation.baselineWatchLines} baseline
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Live recalculation on multiplier change
          </div>
        </div>
      </section>

      {/* Surge Impact Table */}
      <section className="rounded border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#0F766E]" />
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Surge Stress-Test Impact Table ({impactedRows.length} lines)
              </h2>
              <p className="text-xs text-slate-500">
                Sorted by shortest surge coverage days.
              </p>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Facility</th>
                <th className="px-3 py-2.5">Medicine</th>
                <th className="px-2.5 py-2.5 text-right">Multiplier</th>
                <th className="px-2.5 py-2.5 text-right">Usable</th>
                <th className="px-2.5 py-2.5 text-right">Surge Burn/d</th>
                <th className="px-2.5 py-2.5 text-right">14d Surge Need</th>
                <th className="px-2.5 py-2.5 text-right">14d Deficit</th>
                <th className="px-3 py-2.5 text-right">Base → Surge Cover</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {impactedRows.map((row) => {
                const surgeStyle = RISK_TIER_STYLES[row.riskTierSurge];
                const locMed = localizeMedById(row.medicineId, row.medicineName, row.unit);
                return (
                  <tr
                    key={`${row.facilityId}-${row.medicineId}`}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-3 py-2 font-semibold text-[#0F172A]">
                      {row.facilityId} — {row.facilityName}
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium text-[#0F172A]">{locMed.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {row.medicineId} · {row.criticality}
                      </div>
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono font-semibold tabular-nums text-[#0F766E]">
                      {row.effectiveMultiplier.toFixed(1)}x
                    </td>
                    <td className="px-2.5 py-2 text-right font-semibold tabular-nums text-[#0F172A]">
                      {row.usableStock.toLocaleString()}
                    </td>
                    <td className="px-2.5 py-2 text-right tabular-nums text-slate-700">
                      {row.surgeDailyDemand}
                    </td>
                    <td className="px-2.5 py-2 text-right tabular-nums text-slate-700">
                      {row.expected14dSurge.toLocaleString()}
                    </td>
                    <td className="px-2.5 py-2 text-right font-bold tabular-nums text-[#B91C1C]">
                      {row.shortage14dUnits > 0
                        ? `${row.shortage14dUnits.toLocaleString()} ${locMed.unit}`
                        : '0'}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <span className="mr-1.5 font-mono text-[11px] tabular-nums text-slate-500">
                        {row.coverageDaysBaseline}d →
                      </span>
                      <span
                        className={`inline-block rounded border px-2 py-0.5 font-semibold tabular-nums ${surgeStyle.badgeClasses}`}
                      >
                        {row.coverageDaysSurge}d ({row.riskTierSurge})
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
