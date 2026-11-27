import React from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  PackageCheck,
  ShieldAlert,
  Snowflake,
  Truck,
  Warehouse,
  X,
} from 'lucide-react';
import {
  BatchEvaluation,
  DistrictKPIs,
  DistrictTwin,
  FacilityNodeSummary,
  FacilityRiskTier,
  computeFacilitySummaries,
} from '../data/districtTwin';
import { useLanguage } from '../i18n/LanguageContext';
import { DATA_SOURCE_STYLES, RISK_TIER_STYLES } from '../utils/riskStyles';

interface SchematicDistrictNetworkProps {
  twin: DistrictTwin;
  kpis: DistrictKPIs;
  selectedFacilityId: string | null;
  onSelectFacility: (facilityId: string | null) => void;
  selectedBlock?: string | null;
}

const TIER_ORDER: FacilityRiskTier[] = ['Critical', 'Watch', 'Healthy', 'Surplus'];

interface NodeCardProps {
  summary: FacilityNodeSummary;
  isSelected: boolean;
  isHighlightedBlock?: boolean;
  onSelect: (facilityId: string) => void;
  compact?: boolean;
}

const FacilityNodeButton: React.FC<NodeCardProps> = ({
  summary,
  isSelected,
  isHighlightedBlock = false,
  onSelect,
  compact = false,
}) => {
  const { facility, riskTier, daysOfCover, minCoverageDays } = summary;
  const style = RISK_TIER_STYLES[riskTier];

  return (
    <button
      type="button"
      onClick={() => onSelect(facility.facilityId)}
      aria-pressed={isSelected}
      title={
        riskTier === 'Surplus'
          ? `Surplus buffer coverage: ${daysOfCover}d (${summary.donorSurplusLinesCount} lines > 25d); lowest line: ${minCoverageDays}d`
          : `Lowest coverage line: ${minCoverageDays}d (${summary.minCoverageMedicineName})`
      }
      className={`group w-full rounded border-2 text-left transition-colors ${style.cardBorderClasses} ${
        isSelected
          ? 'ring-2 ring-[#0F172A] ring-offset-1'
          : isHighlightedBlock
            ? 'ring-2 ring-[#0F766E] ring-offset-1 bg-[#F0FDFA]'
            : 'hover:bg-slate-50'
      } ${compact ? 'p-2.5' : 'p-3'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className={`h-2 w-2 shrink-0 rounded-full ${style.dotClasses}`} />
            <span className="font-mono text-xs font-bold text-[#0F172A]">
              {facility.facilityId}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {facility.type === 'District Hospital' ? 'DH' : facility.type}
            </span>
          </div>
          <div className="mt-0.5 truncate text-xs font-semibold text-[#0F172A]">
            {facility.name}
          </div>
        </div>

        <span
          className={`shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${style.badgeClasses}`}
        >
          {daysOfCover}d
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-slate-100 pt-1.5 text-[11px]">
        <span className="tabular-nums text-slate-600">
          {summary.usableUnits.toLocaleString()} usable
        </span>
        <div className="flex flex-wrap items-center gap-1">
          {!facility.hasColdChain && (
            <span className="inline-flex items-center gap-0.5 rounded border border-[#FDE68A] bg-[#FFFBEB] px-1 py-0.5 text-[10px] font-semibold text-[#B45309]">
              <Snowflake className="h-2.5 w-2.5" />
              No Cold Chain
            </span>
          )}
          {facility.roadRestricted && (
            <span className="inline-flex items-center gap-0.5 rounded border border-[#FECACA] bg-[#FEF2F2] px-1 py-0.5 text-[10px] font-semibold text-[#B91C1C]">
              <Truck className="h-2.5 w-2.5" />
              Road Restricted
            </span>
          )}
        </div>
      </div>
    </button>
  );
};

export const SchematicDistrictNetwork: React.FC<SchematicDistrictNetworkProps> = ({
  twin,
  kpis,
  selectedFacilityId,
  onSelectFacility,
  selectedBlock = null,
}) => {
  const { t, localizeMed } = useLanguage();
  const summaries = computeFacilitySummaries(twin, kpis);
  const summaryMap = new Map(summaries.map((s) => [s.facility.facilityId, s]));

  const warehouse = summaryMap.get('WH-01');
  const dh = summaryMap.get('DH-01');
  const chcs = ['CHC-01', 'CHC-02', 'CHC-03']
    .map((id) => summaryMap.get(id))
    .filter((s): s is FacilityNodeSummary => Boolean(s));

  const chcClusters = [
    {
      chcId: 'CHC-01',
      phcIds: ['PHC-01', 'PHC-02', 'PHC-03'],
    },
    {
      chcId: 'CHC-02',
      phcIds: ['PHC-04', 'PHC-05', 'PHC-06'],
    },
    {
      chcId: 'CHC-03',
      phcIds: ['PHC-07', 'PHC-08', 'PHC-09', 'PHC-10'],
    },
  ];

  const selectedSummary = selectedFacilityId
    ? summaryMap.get(selectedFacilityId) ?? null
    : null;

  const medicineMap = new Map(twin.medicines.map((m) => [m.medicineId, m]));

  const selectedBatches: BatchEvaluation[] = selectedSummary
    ? kpis.evaluatedBatches
        .filter((b) => b.batch.facilityId === selectedSummary.facility.facilityId)
        .sort((a, b) => {
          if (a.isExpired !== b.isExpired) return a.isExpired ? -1 : 1;
          return a.daysToExpiry - b.daysToExpiry;
        })
    : [];

  const selectedMedStatusMap = new Map(
    selectedSummary
      ? kpis.facilityMedicineStatuses
          .filter((s) => s.facilityId === selectedSummary.facility.facilityId)
          .map((s) => [s.medicineId, s])
      : [],
  );

  return (
    <section
      aria-label="Interactive Schematic District Network"
      className="rounded border border-slate-200 bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div>
          <h2 className="text-sm font-bold text-[#0F172A]">
            {t('schematicNetworkTitle')}
          </h2>
          <p className="text-xs text-slate-500">
            Click any facility node to inspect reserve thresholds, constraints, and batch stock.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          {TIER_ORDER.map((tier) => {
            const st = RISK_TIER_STYLES[tier];
            return (
              <span
                key={tier}
                className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 ${st.badgeClasses}`}
              >
                <span className={`h-2 w-2 rounded-full ${st.dotClasses}`} />
                <span>{st.label}</span>
              </span>
            );
          })}
        </div>
      </div>

      {/* 3-Tier Schematic Hierarchy */}
      <div className="bg-[#F8FAFC] p-4">
        {/* Tier 1: District Warehouse */}
        <div className="flex flex-col items-center">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <Warehouse className="h-3.5 w-3.5 text-[#0F766E]" />
            <span>Tier 1 — District Warehouse</span>
          </div>
          {warehouse && (
            <div className="w-full max-w-sm">
              <FacilityNodeButton
                summary={warehouse}
                isSelected={selectedFacilityId === warehouse.facility.facilityId}
                isHighlightedBlock={
                  Boolean(selectedBlock && warehouse.facility.block === selectedBlock)
                }
                onSelect={(id) =>
                  onSelectFacility(selectedFacilityId === id ? null : id)
                }
              />
            </div>
          )}
        </div>

        {/* Connector: Tier 1 -> Tier 2 */}
        <div className="mx-auto hidden max-w-4xl md:block">
          <div className="mx-auto h-4 w-px bg-slate-300" />
          <div className="mx-[12.5%] h-px bg-slate-300" />
          <div className="grid grid-cols-4">
            <div className="mx-auto h-4 w-px bg-slate-300" />
            <div className="mx-auto h-4 w-px bg-slate-300" />
            <div className="mx-auto h-4 w-px bg-slate-300" />
            <div className="mx-auto h-4 w-px bg-slate-300" />
          </div>
        </div>

        {/* Tier 2: District Hospital + 3 CHCs */}
        <div className="mt-3 md:mt-0">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <Building2 className="h-3.5 w-3.5 text-[#0F766E]" />
            <span>Tier 2 — District Hospital &amp; Community Health Centres (4)</span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {dh && (
              <FacilityNodeButton
                summary={dh}
                isSelected={selectedFacilityId === dh.facility.facilityId}
                isHighlightedBlock={
                  Boolean(selectedBlock && dh.facility.block === selectedBlock)
                }
                onSelect={(id) =>
                  onSelectFacility(selectedFacilityId === id ? null : id)
                }
              />
            )}
            {chcs.map((chc) => (
              <FacilityNodeButton
                key={chc.facility.facilityId}
                summary={chc}
                isSelected={selectedFacilityId === chc.facility.facilityId}
                isHighlightedBlock={
                  Boolean(selectedBlock && chc.facility.block === selectedBlock)
                }
                onSelect={(id) =>
                  onSelectFacility(selectedFacilityId === id ? null : id)
                }
              />
            ))}
          </div>
        </div>

        {/* Connector: Tier 2 CHCs -> Tier 3 PHCs */}
        <div className="mt-4 border-t border-dashed border-slate-300 pt-4">
          <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <span>Tier 3 — Primary Health Centres by Feeder CHC (10)</span>
            <span>CHC-01 (3 PHCs) · CHC-02 (3 PHCs) · CHC-03 (4 PHCs)</span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {chcClusters.map((cluster) => (
              <div
                key={cluster.chcId}
                className="rounded border border-slate-200 bg-white p-3"
              >
                <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-1.5 text-[11px] font-semibold text-slate-600">
                  <span>Feeder: {cluster.chcId}</span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {cluster.phcIds.length} PHCs
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  {cluster.phcIds.map((phcId) => {
                    const phcSummary = summaryMap.get(phcId);
                    if (!phcSummary) return null;
                    return (
                      <FacilityNodeButton
                        key={phcId}
                        summary={phcSummary}
                        isSelected={selectedFacilityId === phcId}
                        isHighlightedBlock={
                          Boolean(
                            selectedBlock &&
                              phcSummary.facility.block === selectedBlock,
                          )
                        }
                        onSelect={(id) =>
                          onSelectFacility(selectedFacilityId === id ? null : id)
                        }
                        compact
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Facility Detail Inspector Panel */}
      {selectedSummary ? (
        <div
          className="border-t-2 border-[#0F766E] bg-white p-4"
          aria-label="Facility Detail Inspector Panel"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-slate-300 bg-[#F8FAFC] px-2 py-0.5 font-mono text-xs font-bold text-[#0F172A]">
                  {selectedSummary.facility.facilityId}
                </span>
                <h3 className="text-base font-bold text-[#0F172A]">
                  {selectedSummary.facility.name}
                </h3>
                <span
                  className={`rounded border px-2 py-0.5 text-xs font-bold ${
                    RISK_TIER_STYLES[selectedSummary.riskTier].badgeClasses
                  }`}
                >
                  {RISK_TIER_STYLES[selectedSummary.riskTier].label}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span>
                  Tier:{' '}
                  <strong className="text-[#0F172A]">
                    {selectedSummary.facility.type}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  Block:{' '}
                  <strong className="text-[#0F172A]">
                    {selectedSummary.facility.block}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  Distance from WH-01:{' '}
                  <strong className="tabular-nums text-[#0F172A]">
                    {selectedSummary.facility.distanceFromWarehouseKm} km
                  </strong>
                </span>
                {selectedSummary.parentFacilityId && (
                  <>
                    <span>·</span>
                    <span>
                      Parent Node:{' '}
                      <strong className="font-mono text-[#0F172A]">
                        {selectedSummary.parentFacilityId}
                      </strong>
                    </span>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectFacility(null)}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <X className="h-3.5 w-3.5" />
              <span>Close Inspector</span>
            </button>
          </div>

          {/* Inspector Key Metrics Strip */}
          <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            <div className="rounded border border-slate-200 bg-[#F8FAFC] p-2.5">
              <div className="text-[11px] font-medium text-slate-500">
                Cold-Chain Status
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs font-bold">
                {selectedSummary.facility.hasColdChain ? (
                  <span className="inline-flex items-center gap-1 text-[#15803D]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    ILR Equipped
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#B45309]">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    No Cold Chain
                  </span>
                )}
              </div>
            </div>

            <div className="rounded border border-slate-200 bg-[#F8FAFC] p-2.5">
              <div className="text-[11px] font-medium text-slate-500">
                Road Access
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs font-bold">
                {selectedSummary.facility.roadRestricted ? (
                  <span className="inline-flex items-center gap-1 text-[#B91C1C]">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Road Restricted
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[#15803D]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    All-Weather
                  </span>
                )}
              </div>
            </div>

            <div className="rounded border border-slate-200 bg-[#F8FAFC] p-2.5">
              <div className="text-[11px] font-medium text-slate-500">
                Min-Days Reserve Threshold
              </div>
              <div className="mt-1 text-sm font-bold tabular-nums text-[#0F172A]">
                {selectedSummary.reserveThresholdDays} days
              </div>
            </div>

            <div className="rounded border border-slate-200 bg-[#F8FAFC] p-2.5">
              <div className="text-[11px] font-medium text-slate-500">
                Usable Stock
              </div>
              <div className="mt-1 text-sm font-bold tabular-nums text-[#0F172A]">
                {selectedSummary.usableUnits.toLocaleString()} units
              </div>
            </div>

            <div className="rounded border border-slate-200 bg-[#F8FAFC] p-2.5">
              <div className="text-[11px] font-medium text-slate-500">
                Reserved Stock
              </div>
              <div className="mt-1 text-sm font-bold tabular-nums text-[#0F172A]">
                {selectedSummary.reservedUnits.toLocaleString()} units
              </div>
            </div>

            <div className="rounded border border-slate-200 bg-[#F8FAFC] p-2.5">
              <div className="text-[11px] font-medium text-slate-500">
                {selectedSummary.riskTier === 'Surplus'
                  ? t('surplusBufferCoverageLabel')
                  : t('facilitySummaryCoverageLabel')}
              </div>
              <div
                className={`mt-1 text-sm font-bold tabular-nums ${
                  RISK_TIER_STYLES[selectedSummary.riskTier].accentTextClasses
                }`}
              >
                {selectedSummary.daysOfCover}d{' '}
                <span className="text-[11px] font-medium text-slate-500">
                  {selectedSummary.riskTier === 'Surplus'
                    ? `(${selectedSummary.donorSurplusLinesCount} lines > 25d · min ${selectedSummary.minCoverageDays}d)`
                    : `(${selectedSummary.minCoverageMedicineName})`}
                </span>
              </div>
            </div>
          </div>

          {/* Batch Breakdown Table */}
          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                Facility Batch Breakdown ({selectedBatches.length} batches)
              </h4>
              {selectedSummary.expiredExcludedUnits > 0 && (
                <span className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                  {selectedSummary.expiredExcludedUnits} expired units excluded from usable totals
                </span>
              )}
            </div>

            <div className="overflow-x-auto rounded border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-2">{t('colBatch')}</th>
                    <th className="px-3 py-2">{t('colMedicine')}</th>
                    <th className="px-3 py-2 text-right">{t('colUsable')}</th>
                    <th className="px-3 py-2 text-right">{t('colReserved')}</th>
                    <th className="px-3 py-2">{t('colExpiry')}</th>
                    <th className="px-3 py-2 text-right">{t('colDailyBurn')}</th>
                    <th className="px-3 py-2 text-right">{t('colCoverage')}</th>
                    <th className="px-3 py-2">{t('colSource')}</th>
                    <th className="px-3 py-2 text-right">{t('colStatus')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedBatches.map((ev) => {
                    const med = medicineMap.get(ev.batch.medicineId);
                    const locMed = med ? localizeMed(med) : null;
                    const medStatus = selectedMedStatusMap.get(ev.batch.medicineId);
                    const lineCoverage = medStatus?.coverageDays ?? 0;

                    return (
                      <tr key={ev.batch.batchNumber} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono text-[11px] font-semibold text-[#0F172A]">
                          {ev.batch.batchNumber}
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-[#0F172A]">
                            {locMed?.name ?? ev.batch.medicineId}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {ev.batch.medicineId} · {med?.strength}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#0F172A]">
                          {ev.isExpired ? (
                            <span className="text-[#B91C1C]">
                              0{' '}
                              <span className="text-[10px] font-normal">
                                ({ev.batch.quantity} excl.)
                              </span>
                            </span>
                          ) : (
                            ev.usableQuantity.toLocaleString()
                          )}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                          {ev.batch.reservedQuantity.toLocaleString()}
                        </td>
                        <td className="px-3 py-2 font-mono tabular-nums text-slate-600">
                          {ev.batch.expiryDate}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                          {ev.batch.dailyConsumption}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <span
                            className={`inline-block rounded border px-1.5 py-0.5 font-semibold tabular-nums ${
                              lineCoverage < 3
                                ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                                : lineCoverage < 7
                                  ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                                  : lineCoverage > 25
                                    ? 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
                                    : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                            }`}
                          >
                            {lineCoverage}d
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                              DATA_SOURCE_STYLES[ev.batch.source]
                            }`}
                          >
                            {ev.batch.source}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">
                          {ev.isExpired ? (
                            <span className="rounded border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 text-[10px] font-bold text-[#B91C1C]">
                              EXPIRED
                            </span>
                          ) : ev.isNearExpiry ? (
                            <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#B45309]">
                              {ev.daysToExpiry}d LEFT
                            </span>
                          ) : (
                            <span className="rounded border border-[#BBF7D0] bg-[#F0FDF4] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#15803D]">
                              {ev.daysToExpiry}d
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <span className="flex items-center gap-2">
            <PackageCheck className="h-4 w-4 text-[#0F766E]" />
            <span>
              Select any facility node above to open the{' '}
              <strong className="text-[#0F172A]">Facility Detail Inspector Panel</strong>.
            </span>
          </span>
          <span className="font-mono text-[11px] text-slate-500">
            15 nodes active
          </span>
        </div>
      )}
    </section>
  );
};
