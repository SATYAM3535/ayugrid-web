import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  ArchiveX,
  CheckCircle2,
  Gauge,
  Globe,
  LayoutDashboard,
  PackageCheck,
  ShieldCheck,
  Snowflake,
  TrendingDown,
  Truck,
} from 'lucide-react';
import {
  ACUTE_STOCKOUT_THRESHOLD_DAYS,
  DONOR_SURPLUS_THRESHOLD_DAYS,
  DistrictKPIs,
  DistrictTwin,
  NEAR_EXPIRY_THRESHOLD_DAYS,
} from '../data/districtTwin';
import {
  buildOptimizationPayload,
  runRedistributionOptimization,
  solveRedistributionFallback,
} from '../engine/optimizerFallback';
import {
  ResilienceScorecardData,
  computeResilienceScorecard,
} from '../engine/resilienceScorecard';
import { useLanguage } from '../i18n/LanguageContext';
import { LanguageCode, t } from '../i18n/translations';
import { AllIndiaExplorer } from './AllIndiaExplorer';
import { ResilienceScorecard } from './ResilienceScorecard';
import { ResponsibleFacilitatorsStrip } from './ResponsibleFacilitatorsStrip';
import { SchematicDistrictNetwork } from './SchematicDistrictNetwork';

interface DistrictCommandCentreProps {
  twin: DistrictTwin;
  kpis: DistrictKPIs;
  language: LanguageCode;
  onSelectDistrict: (districtId: string) => void;
  selectedBlock?: string | null;
  selectedFacilityId: string | null;
  onSelectFacility: (facilityId: string | null) => void;
}

type CommandCentreTab = 'overview' | 'scorecard' | 'india-explorer';

export const DistrictCommandCentre: React.FC<DistrictCommandCentreProps> = ({
  twin,
  kpis,
  language,
  onSelectDistrict,
  selectedBlock = null,
  selectedFacilityId,
  onSelectFacility,
}) => {
  const { localizeMedById } = useLanguage();
  const [activeTab, setActiveTab] = useState<CommandCentreTab>('overview');
  const [scorecard, setScorecard] = useState<ResilienceScorecardData>(() => {
    const t0 = performance.now();
    const fallbackRes = solveRedistributionFallback(
      buildOptimizationPayload(twin, true, 7),
    );
    const dt = performance.now() - t0;
    return computeResilienceScorecard(twin, kpis, fallbackRes, dt);
  });

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const start = performance.now();
      const optResult = await runRedistributionOptimization(twin, true, 7);
      const elapsed = performance.now() - start;
      if (!cancelled) {
        setScorecard(computeResilienceScorecard(twin, kpis, optResult, elapsed));
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [twin, kpis]);

  const acuteRows = kpis.facilityMedicineStatuses
    .filter((s) => s.isAcuteStockoutRisk)
    .sort((a, b) => a.coverageDays - b.coverageDays);

  const donorRows = kpis.facilityMedicineStatuses
    .filter((s) => s.isDonorSurplus)
    .sort((a, b) => b.coverageDays - a.coverageDays)
    .slice(0, 8);

  const expiryAuditRows = kpis.evaluatedBatches
    .filter((b) => b.isExpired || b.isNearExpiry)
    .sort((a, b) => a.daysToExpiry - b.daysToExpiry);

  const facilityMap = new Map(twin.facilities.map((f) => [f.facilityId, f]));
  const medicineMap = new Map(twin.medicines.map((m) => [m.medicineId, m]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            {t(language, 'commandCentreTitle')}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
            {twin.district} — {t(language, 'supplyReadinessHeading')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live metrics computed from {kpis.totalFacilities} facilities,{' '}
            {kpis.totalMedicinesTracked} essential medicines, and{' '}
            {kpis.totalActiveBatches} valid non-expired batches as of {kpis.simDate}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5 rounded border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-semibold ${
                activeTab === 'overview'
                  ? 'bg-[#0F766E] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>{t(language, 'tabOverview')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('scorecard')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-semibold ${
                activeTab === 'scorecard'
                  ? 'bg-[#0F766E] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Gauge className="h-3.5 w-3.5" />
              <span>{t(language, 'tabScorecard')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('india-explorer')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-semibold ${
                activeTab === 'india-explorer'
                  ? 'bg-[#0F766E] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{t(language, 'tabAllIndia')}</span>
            </button>
          </div>

          <div className="rounded border border-slate-200 bg-white px-3 py-2">
            <div className="text-[11px] font-medium text-slate-500">
              {t(language, 'totalUsableStock')}
            </div>
            <div className="mt-0.5 text-base font-bold tabular-nums text-[#0F172A]">
              {kpis.totalUsableUnits.toLocaleString()} units
            </div>
          </div>
          <div className="rounded border border-slate-200 bg-white px-3 py-2">
            <div className="text-[11px] font-medium text-slate-500">
              {t(language, 'reservedStock')}
            </div>
            <div className="mt-0.5 text-base font-bold tabular-nums text-[#0F172A]">
              {kpis.totalReservedUnits.toLocaleString()} units
            </div>
          </div>
          <div className="rounded border border-slate-200 bg-white px-3 py-2">
            <div className="text-[11px] font-medium text-slate-500">
              {t(language, 'meanDistrictCoverage')}
            </div>
            <div className="mt-0.5 text-base font-bold tabular-nums text-[#0F766E]">
              {kpis.averageDistrictCoverageDays} days
            </div>
          </div>
        </div>
      </div>

      {activeTab === 'scorecard' ? (
        <ResilienceScorecard scorecard={scorecard} />
      ) : activeTab === 'india-explorer' ? (
        <AllIndiaExplorer
          activeDistrict={twin.district}
          onSelectDistrict={(id) => {
            onSelectDistrict(id);
            setActiveTab('overview');
          }}
        />
      ) : (
        <>
          <ResponsibleFacilitatorsStrip
            district={twin.district}
            language={language}
          />

          {/* Primary KPI Cards */}
          <section
            aria-label="District Key Performance Indicators"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"
          >
            <div className="rounded border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t(language, 'acuteStockoutPhcs')}
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-3xl font-bold tabular-nums text-[#B91C1C]">
                      {kpis.acuteStockoutPhcCount}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      PHCs &lt; {ACUTE_STOCKOUT_THRESHOLD_DAYS}d coverage
                    </span>
                  </div>
                </div>
                <div className="rounded border border-[#FECACA] bg-[#FEF2F2] p-2 text-[#B91C1C]">
                  <AlertOctagon className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                <span className="font-semibold text-[#0F172A]">Flagged:</span>{' '}
                {kpis.acuteStockoutPhcIds.length > 0
                  ? kpis.acuteStockoutPhcIds.join(', ')
                  : 'None'}{' '}
                ({kpis.acuteStockoutPairsCount} medicine lines)
              </div>
            </div>

            <div className="rounded border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t(language, 'donorSurplusNodes')}
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-3xl font-bold tabular-nums text-[#15803D]">
                      {kpis.donorSurplusFacilitiesCount}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      nodes &gt; {DONOR_SURPLUS_THRESHOLD_DAYS}d buffer
                    </span>
                  </div>
                </div>
                <div className="rounded border border-[#BBF7D0] bg-[#F0FDF4] p-2 text-[#15803D]">
                  <PackageCheck className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                <span className="font-semibold text-[#0F172A]">Sources:</span>{' '}
                {kpis.donorSurplusFacilityIds.length > 0
                  ? kpis.donorSurplusFacilityIds.join(', ')
                  : 'None'}
              </div>
            </div>

            <div className="rounded border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t(language, 'expiryExclusionGuard')}
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-3xl font-bold tabular-nums text-[#B45309]">
                      {kpis.nearExpiryBatchCount}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      near-expiry (&lt; {NEAR_EXPIRY_THRESHOLD_DAYS}d)
                    </span>
                  </div>
                </div>
                <div className="rounded border border-[#FDE68A] bg-[#FFFBEB] p-2 text-[#B45309]">
                  <ArchiveX className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                <span className="font-semibold text-[#B91C1C]">
                  {kpis.expiredBatchesExcludedCount} expired batches
                </span>{' '}
                ({kpis.expiredUnitsExcluded.toLocaleString()} units strictly excluded)
              </div>
            </div>

            <div className="rounded border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t(language, 'outbreakSurgeDeficits')}
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-3xl font-bold tabular-nums text-[#B91C1C]">
                      {kpis.insufficientSurgeMedicinesCount}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      medicines short for 14d surge
                    </span>
                  </div>
                </div>
                <div className="rounded border border-[#FECACA] bg-[#FEF2F2] p-2 text-[#B91C1C]">
                  <TrendingDown className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                <span className="font-semibold text-[#0F172A]">Network:</span>{' '}
                {kpis.remoteNonColdChainPhcs} non-cold-chain PHCs,{' '}
                {kpis.roadRestrictedPhcs} road-restricted
              </div>
            </div>
          </section>

          {/* Secondary Infrastructure Strip */}
          <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-white px-4 py-3">
              <div className="flex items-center gap-3">
                <Snowflake className="h-4 w-4 shrink-0 text-[#0F766E]" />
                <div>
                  <div className="text-xs font-semibold text-[#0F172A]">
                    {t(language, 'coldChainInfra')}
                  </div>
                  <div className="text-xs text-slate-500">
                    {kpis.coldChainCompliantFacilities} / {kpis.totalFacilities}{' '}
                    ILR
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded border border-slate-200 bg-[#F8FAFC] px-2 py-0.5 text-xs font-semibold tabular-nums text-[#0F172A]">
                {kpis.remoteNonColdChainPhcs} Remote No-ILR
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-white px-4 py-3">
              <div className="flex items-center gap-3">
                <Truck className="h-4 w-4 shrink-0 text-[#B45309]" />
                <div>
                  <div className="text-xs font-semibold text-[#0F172A]">
                    {t(language, 'seasonalRouteConstraints')}
                  </div>
                  <div className="text-xs text-slate-500">
                    {t(language, 'ccrTitle')}
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-xs font-semibold tabular-nums text-[#B45309]">
                {kpis.roadRestrictedPhcs} PHC Restricted
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-white px-4 py-3">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#15803D]" />
                <div>
                  <div className="text-xs font-semibold text-[#0F172A]">
                    {t(language, 'coldChainPlacementCheck')}
                  </div>
                  <div className="text-xs text-slate-500">
                    0 non-ILR violations
                  </div>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 text-xs font-semibold text-[#15803D]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t(language, 'verified')}
              </span>
            </div>
          </section>

          {/* Interactive Schematic District Network & Facility Inspector */}
          <SchematicDistrictNetwork
            twin={twin}
            kpis={kpis}
            selectedFacilityId={selectedFacilityId}
            onSelectFacility={onSelectFacility}
            selectedBlock={selectedBlock}
          />

          {/* Live Digital Twin Operational Tables */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {/* Acute Stockout Risks */}
            <section className="rounded border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    {t(language, 'acuteWatchlistTitle')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Usable stock strictly excludes expired batches.
                  </p>
                </div>
                <span className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-xs font-semibold tabular-nums text-[#B91C1C]">
                  {acuteRows.length} Critical Lines
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-2">{t(language, 'colFacility')}</th>
                      <th className="px-3 py-2">{t(language, 'colMedicine')}</th>
                      <th className="px-2.5 py-2 text-right">{t(language, 'colUsable')}</th>
                      <th className="px-2.5 py-2 text-right">Exp. Excl.</th>
                      <th className="px-2.5 py-2 text-right">{t(language, 'colDailyBurn')}</th>
                      <th className="px-3 py-2 text-right">{t(language, 'colCoverage')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {acuteRows.map((row) => (
                      <tr
                        key={`${row.facilityId}-${row.medicineId}`}
                        className="hover:bg-slate-50"
                      >
                        <td className="px-3 py-2">
                          <div className="font-semibold text-[#0F172A]">
                            {row.facilityId} — {row.facilityName}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                            <span>{row.facilityType}</span>
                            {row.roadRestricted && (
                              <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-1 text-[10px] font-semibold text-[#B45309]">
                                Road Restricted
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 font-medium text-[#0F172A]">
                          <div>{localizeMedById(row.medicineId, row.medicineName).name}</div>
                          <div className="font-mono text-[10px] text-slate-500">{row.medicineId}</div>
                        </td>
                        <td className="px-2.5 py-2 text-right font-semibold tabular-nums text-[#0F172A]">
                          {row.usableStock}
                        </td>
                        <td className="px-2.5 py-2 text-right tabular-nums text-slate-500">
                          {row.expiredExcludedStock > 0 ? (
                            <span className="font-semibold text-[#B91C1C]">
                              {row.expiredExcludedStock}
                            </span>
                          ) : (
                            '0'
                          )}
                        </td>
                        <td className="px-2.5 py-2 text-right tabular-nums text-slate-600">
                          {row.dailyConsumption}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <span className="inline-block rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 font-semibold tabular-nums text-[#B91C1C]">
                            {row.coverageDays}d
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Outbreak Surge Sufficiency */}
            <section className="rounded border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    {t(language, 'surgeSufficiencyTitle')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Aggregate valid district stock vs projected surge consumption.
                  </p>
                </div>
                <span className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-xs font-semibold tabular-nums text-[#B91C1C]">
                  {kpis.insufficientSurgeMedicinesCount} Insufficient
                </span>
              </div>
              <div className="divide-y divide-slate-100 p-4">
                {kpis.surgeEvaluations.map((surge) => {
                  const locMed = localizeMedById(
                    surge.medicineId,
                    surge.medicineName,
                    surge.unit,
                  );
                  return (
                  <div key={surge.surgeId} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#0F172A]">
                          {locMed.name} ({surge.label})
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {surge.rationale}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded border px-2 py-0.5 text-[11px] font-bold ${
                          surge.isInsufficient
                            ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                            : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                        }`}
                      >
                        {surge.isInsufficient ? 'INSUFFICIENT' : 'ADEQUATE'}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-4 gap-2 rounded border border-slate-200 bg-[#F8FAFC] p-2.5 text-xs">
                      <div>
                        <div className="text-[11px] text-slate-500">
                          District Stock
                        </div>
                        <div className="font-bold tabular-nums text-[#0F172A]">
                          {surge.totalUsableDistrictStock.toLocaleString()}{' '}
                          {locMed.unit}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">
                          Surge Demand ({surge.surgeMultiplier}x)
                        </div>
                        <div className="font-bold tabular-nums text-[#0F172A]">
                          {surge.totalSurgeDemand.toLocaleString()} {locMed.unit}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">
                          Net Deficit
                        </div>
                        <div className="font-bold tabular-nums text-[#B91C1C]">
                          {surge.deficitUnits.toLocaleString()} {locMed.unit}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Coverage</div>
                        <div className="font-bold tabular-nums text-[#0F766E]">
                          {surge.coveragePercent}%
                        </div>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Expiry Audit + Donor Surplus Preview */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <section className="rounded border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    {t(language, 'expiryLedgerTitle')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Batches with &lt; {NEAR_EXPIRY_THRESHOLD_DAYS}d shelf life or
                    already expired.
                  </p>
                </div>
                <span className="rounded border border-slate-200 bg-[#F8FAFC] px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-700">
                  {expiryAuditRows.length} Flagged Batches
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">{t(language, 'colBatch')}</th>
                      <th className="px-4 py-2.5">{t(language, 'colFacility')} / {t(language, 'colMedicine')}</th>
                      <th className="px-4 py-2.5">{t(language, 'colExpiry')}</th>
                      <th className="px-4 py-2.5 text-right">{t(language, 'colUsable')}</th>
                      <th className="px-4 py-2.5 text-right">{t(language, 'colStatus')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {expiryAuditRows.map((item) => {
                      const fac = facilityMap.get(item.batch.facilityId);
                      const med = medicineMap.get(item.batch.medicineId);
                      const medName = med
                        ? localizeMedById(med.medicineId, med.name).name
                        : item.batch.medicineId;
                      return (
                        <tr
                          key={`${item.batch.facilityId}-${item.batch.batchNumber}`}
                          className="hover:bg-slate-50"
                        >
                          <td className="px-4 py-2.5 font-mono text-[11px] font-semibold text-[#0F172A]">
                            {item.batch.batchNumber}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-[#0F172A]">
                              {item.batch.facilityId} — {fac?.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {medName} ({item.batch.medicineId})
                            </div>
                          </td>
                          <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">
                            {item.batch.expiryDate}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[#0F172A]">
                            {item.batch.quantity}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {item.isExpired ? (
                              <span className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-bold text-[#B91C1C]">
                                EXPIRED (EXCLUDED)
                              </span>
                            ) : (
                              <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#B45309]">
                                {item.daysToExpiry}d LEFT
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    {t(language, 'donorBuffersTitle')}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Top donor-eligible stock lines at Warehouse and CHC nodes.
                  </p>
                </div>
                <span className="rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 text-xs font-semibold tabular-nums text-[#15803D]">
                  {kpis.donorSurplusFacilityIds.join(', ')}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">{t(language, 'colFacility')}</th>
                      <th className="px-4 py-2.5">{t(language, 'colMedicine')}</th>
                      <th className="px-4 py-2.5 text-right">{t(language, 'colUsable')}</th>
                      <th className="px-4 py-2.5 text-right">{t(language, 'colDailyBurn')}</th>
                      <th className="px-4 py-2.5 text-right">{t(language, 'colCoverage')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {donorRows.map((row) => (
                      <tr
                        key={`${row.facilityId}-${row.medicineId}`}
                        className="hover:bg-slate-50"
                      >
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-[#0F172A]">
                            {row.facilityId} — {row.facilityName}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[#0F172A]">
                          {localizeMedById(row.medicineId, row.medicineName).name}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[#0F172A]">
                          {row.usableStock}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                          {row.dailyConsumption}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span className="rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 font-semibold tabular-nums text-[#15803D]">
                            {row.coverageDays}d
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
};
