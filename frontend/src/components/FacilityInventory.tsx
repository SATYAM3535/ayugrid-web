import React, { useMemo, useState } from 'react';
import { Filter, RotateCcw, Search, Snowflake, Truck } from 'lucide-react';
import {
  ACUTE_STOCKOUT_THRESHOLD_DAYS,
  DONOR_SURPLUS_THRESHOLD_DAYS,
  DataFeedSource,
  DistrictKPIs,
  DistrictTwin,
  FacilityRiskTier,
  FacilityType,
  WATCH_COVERAGE_THRESHOLD_DAYS,
} from '../data/districtTwin';
import { useLanguage } from '../i18n/LanguageContext';
import { DATA_SOURCE_STYLES, RISK_TIER_STYLES } from '../utils/riskStyles';

interface FacilityInventoryProps {
  twin: DistrictTwin;
  kpis: DistrictKPIs;
  selectedBlock?: string | null;
  selectedFacilityId?: string | null;
}

type TierFilter = 'All' | FacilityType;
type RiskFilter = 'All' | FacilityRiskTier;
type ConstraintFilter =
  | 'All'
  | 'Cold-Chain Medicine'
  | 'No Cold-Chain Facility'
  | 'Road Restricted Facility';
type SourceFilter = 'All' | DataFeedSource;

function getLineRiskTier(coverageDays: number): FacilityRiskTier {
  if (coverageDays < ACUTE_STOCKOUT_THRESHOLD_DAYS) return 'Critical';
  if (coverageDays < WATCH_COVERAGE_THRESHOLD_DAYS) return 'Watch';
  if (coverageDays > DONOR_SURPLUS_THRESHOLD_DAYS) return 'Surplus';
  return 'Healthy';
}

function formatTimestamp(isoTs: string): string {
  return isoTs.replace('T', ' ').replace('+05:30', ' IST');
}

export const FacilityInventory: React.FC<FacilityInventoryProps> = ({
  twin,
  kpis,
  selectedBlock = null,
  selectedFacilityId = null,
}) => {
  const { t, localizeMed } = useLanguage();
  const [tierFilter, setTierFilter] = useState<TierFilter>('All');
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('All');
  const [constraintFilter, setConstraintFilter] = useState<ConstraintFilter>('All');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const facilityMap = useMemo(
    () => new Map(twin.facilities.map((f) => [f.facilityId, f])),
    [twin.facilities],
  );
  const medicineMap = useMemo(
    () => new Map(twin.medicines.map((m) => [m.medicineId, m])),
    [twin.medicines],
  );
  const statusMap = useMemo(
    () =>
      new Map(
        kpis.facilityMedicineStatuses.map((s) => [
          `${s.facilityId}::${s.medicineId}`,
          s,
        ]),
      ),
    [kpis.facilityMedicineStatuses],
  );

  const enrichedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return kpis.evaluatedBatches
      .map((ev) => {
        const facility = facilityMap.get(ev.batch.facilityId);
        const medicine = medicineMap.get(ev.batch.medicineId);
        const lineStatus = statusMap.get(
          `${ev.batch.facilityId}::${ev.batch.medicineId}`,
        );
        if (!facility || !medicine || !lineStatus) return null;

        const riskTier = getLineRiskTier(lineStatus.coverageDays);

        return {
          ev,
          facility,
          medicine,
          lineStatus,
          riskTier,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null)
      .filter((row) => {
        if (selectedFacilityId && row.facility.facilityId !== selectedFacilityId) {
          return false;
        }
        if (selectedBlock && row.facility.block !== selectedBlock) {
          return false;
        }
        if (tierFilter !== 'All' && row.facility.type !== tierFilter) {
          return false;
        }
        if (riskFilter !== 'All' && row.riskTier !== riskFilter) {
          return false;
        }
        if (sourceFilter !== 'All' && row.ev.batch.source !== sourceFilter) {
          return false;
        }
        if (constraintFilter === 'Cold-Chain Medicine' && !row.medicine.requiresColdChain) {
          return false;
        }
        if (constraintFilter === 'No Cold-Chain Facility' && row.facility.hasColdChain) {
          return false;
        }
        if (constraintFilter === 'Road Restricted Facility' && !row.facility.roadRestricted) {
          return false;
        }
        if (q.length > 0) {
          const locMed = localizeMed(row.medicine);
          const matchesSearch =
            row.medicine.medicineId.toLowerCase().includes(q) ||
            row.medicine.name.toLowerCase().includes(q) ||
            locMed.name.toLowerCase().includes(q) ||
            row.ev.batch.batchNumber.toLowerCase().includes(q) ||
            row.facility.facilityId.toLowerCase().includes(q) ||
            row.facility.name.toLowerCase().includes(q);
          if (!matchesSearch) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.lineStatus.coverageDays !== b.lineStatus.coverageDays) {
          return a.lineStatus.coverageDays - b.lineStatus.coverageDays;
        }
        return a.facility.facilityId.localeCompare(b.facility.facilityId);
      });
  }, [
    kpis.evaluatedBatches,
    facilityMap,
    medicineMap,
    statusMap,
    selectedFacilityId,
    selectedBlock,
    tierFilter,
    riskFilter,
    constraintFilter,
    sourceFilter,
    searchQuery,
  ]);

  const totalFilteredUsable = enrichedRows.reduce(
    (sum, r) => sum + r.ev.usableQuantity,
    0,
  );
  const totalFilteredReserved = enrichedRows.reduce(
    (sum, r) => sum + r.ev.batch.reservedQuantity,
    0,
  );

  const hasActiveFilter =
    tierFilter !== 'All' ||
    riskFilter !== 'All' ||
    constraintFilter !== 'All' ||
    sourceFilter !== 'All' ||
    searchQuery.trim().length > 0;

  const resetFilters = () => {
    setTierFilter('All');
    setRiskFilter('All');
    setConstraintFilter('All');
    setSourceFilter('All');
    setSearchQuery('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            {t('finTitle')}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
            {twin.district} — {t('finHeading')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Batch-level stock ledger across all 15 facilities as of {twin.simDate}. Expired batches show 0 usable units.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="rounded border border-slate-200 bg-white px-3 py-2">
            <div className="text-[11px] font-medium text-slate-500">
              Matching Batch Lines
            </div>
            <div className="mt-0.5 text-base font-bold tabular-nums text-[#0F172A]">
              {enrichedRows.length}
            </div>
          </div>
          <div className="rounded border border-slate-200 bg-white px-3 py-2">
            <div className="text-[11px] font-medium text-slate-500">
              Filtered Usable Units
            </div>
            <div className="mt-0.5 text-base font-bold tabular-nums text-[#0F766E]">
              {totalFilteredUsable.toLocaleString()}
            </div>
          </div>
          <div className="rounded border border-slate-200 bg-white px-3 py-2">
            <div className="text-[11px] font-medium text-slate-500">
              Filtered Reserved Units
            </div>
            <div className="mt-0.5 text-base font-bold tabular-nums text-[#0F172A]">
              {totalFilteredReserved.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <section
        aria-label="Inventory Filters"
        className="rounded border border-slate-200 bg-white p-4"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F172A]">
            <Filter className="h-3.5 w-3.5 text-[#0F766E]" />
            <span>Filter &amp; Search Controls</span>
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#0F172A] hover:bg-slate-100"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="fin-search"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
            >
              Search Medicine / ID / Batch
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                id="fin-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. Oxytocin, MED-04, KA-RCR..."
                className="w-full rounded border border-slate-300 bg-[#F8FAFC] py-1.5 pl-8 pr-2.5 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#0F766E] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="fin-tier"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
            >
              Facility Tier
            </label>
            <select
              id="fin-tier"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value as TierFilter)}
              className="w-full rounded border border-slate-300 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[#0F766E] focus:bg-white focus:outline-none"
            >
              <option value="All">All Tiers</option>
              <option value="Warehouse">Warehouse</option>
              <option value="District Hospital">District Hospital</option>
              <option value="CHC">CHC</option>
              <option value="PHC">PHC</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="fin-risk"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
            >
              Risk Status
            </label>
            <select
              id="fin-risk"
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value as RiskFilter)}
              className="w-full rounded border border-slate-300 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[#0F766E] focus:bg-white focus:outline-none"
            >
              <option value="All">All Risk Levels</option>
              <option value="Critical">Critical (&lt; 3d)</option>
              <option value="Watch">Watch (&lt; 7d)</option>
              <option value="Healthy">Healthy (7–25d)</option>
              <option value="Surplus">Surplus (&gt; 25d)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="fin-constraint"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
            >
              Cold-Chain / Road
            </label>
            <select
              id="fin-constraint"
              value={constraintFilter}
              onChange={(e) => setConstraintFilter(e.target.value as ConstraintFilter)}
              className="w-full rounded border border-slate-300 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[#0F766E] focus:bg-white focus:outline-none"
            >
              <option value="All">All Constraints</option>
              <option value="Cold-Chain Medicine">Cold-Chain Required</option>
              <option value="No Cold-Chain Facility">No Cold-Chain Facility</option>
              <option value="Road Restricted Facility">Road Restricted Facility</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="fin-source"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
            >
              Data Feed Source
            </label>
            <select
              id="fin-source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
              className="w-full rounded border border-slate-300 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[#0F766E] focus:bg-white focus:outline-none"
            >
              <option value="All">All Sources</option>
              <option value="e-Aushadhi Sync">e-Aushadhi Sync</option>
              <option value="DVMS Feed">DVMS Feed</option>
              <option value="Register OCR">Register OCR</option>
              <option value="AyuGrid Transfer">AyuGrid Transfer</option>
            </select>
          </div>
        </div>
      </section>

      {/* Inventory Table */}
      <section className="rounded border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Med ID</th>
                <th className="px-3 py-2.5">{t('colMedicine')} / {t('colStrength')} / {t('colForm')}</th>
                <th className="px-3 py-2.5">{t('colFacility')}</th>
                <th className="px-3 py-2.5">{t('colBatch')}</th>
                <th className="px-2.5 py-2.5 text-right">{t('colUsable')}</th>
                <th className="px-2.5 py-2.5 text-right">{t('colReserved')}</th>
                <th className="px-3 py-2.5">{t('colExpiry')}</th>
                <th className="px-2.5 py-2.5 text-right">{t('colDailyBurn')}</th>
                <th className="px-3 py-2.5 text-right">{t('colCoverage')}</th>
                <th className="px-3 py-2.5">{t('colLastUpdated')}</th>
                <th className="px-3 py-2.5">{t('colSource')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {enrichedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    No inventory batch records match the selected filters.
                  </td>
                </tr>
              ) : (
                enrichedRows.map(({ ev, facility, medicine, lineStatus, riskTier }) => {
                  const riskStyle = RISK_TIER_STYLES[riskTier];
                  const locMed = localizeMed(medicine);
                  return (
                    <tr
                      key={`${ev.batch.facilityId}-${ev.batch.batchNumber}`}
                      className="hover:bg-slate-50"
                    >
                      <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-[#0F172A]">
                        {medicine.medicineId}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5 font-semibold text-[#0F172A]">
                          <span>{locMed.name}</span>
                          {medicine.requiresColdChain && (
                            <span
                              title="Cold-chain required"
                              className="inline-flex items-center rounded border border-[#99F6E4] bg-[#F0FDFA] px-1 py-0.5 text-[10px] font-semibold text-[#0F766E]"
                            >
                              <Snowflake className="mr-0.5 h-2.5 w-2.5" />
                              2–8°C
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {medicine.strength} · {locMed.dosageForm} ({locMed.unit})
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-[#0F172A]">
                          {facility.facilityId}
                        </div>
                        <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                          <span>{facility.type}</span>
                          {!facility.hasColdChain && (
                            <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-1 text-[10px] font-semibold text-[#B45309]">
                              No CC
                            </span>
                          )}
                          {facility.roadRestricted && (
                            <span className="inline-flex items-center gap-0.5 rounded border border-[#FECACA] bg-[#FEF2F2] px-1 text-[10px] font-semibold text-[#B91C1C]">
                              <Truck className="h-2.5 w-2.5" />
                              Road
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] font-medium text-[#0F172A]">
                        {ev.batch.batchNumber}
                      </td>
                      <td className="px-2.5 py-2.5 text-right font-semibold tabular-nums text-[#0F172A]">
                        {ev.isExpired ? (
                          <span className="text-[#B91C1C]">
                            0{' '}
                            <span className="block text-[10px] font-normal">
                              ({ev.batch.quantity} exp.)
                            </span>
                          </span>
                        ) : (
                          ev.usableQuantity.toLocaleString()
                        )}
                      </td>
                      <td className="px-2.5 py-2.5 text-right tabular-nums text-slate-600">
                        {ev.batch.reservedQuantity.toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-mono text-[11px] tabular-nums text-[#0F172A]">
                          {ev.batch.expiryDate}
                        </div>
                        <div className="text-[10px] tabular-nums text-slate-500">
                          {ev.isExpired ? (
                            <span className="font-bold text-[#B91C1C]">EXPIRED</span>
                          ) : ev.isNearExpiry ? (
                            <span className="font-semibold text-[#B45309]">
                              {ev.daysToExpiry}d left
                            </span>
                          ) : (
                            <span>{ev.daysToExpiry}d left</span>
                          )}
                        </div>
                      </td>
                      <td className="px-2.5 py-2.5 text-right tabular-nums text-slate-600">
                        {ev.batch.dailyConsumption}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 font-semibold tabular-nums ${riskStyle.badgeClasses}`}
                        >
                          {lineStatus.coverageDays}d
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[10px] tabular-nums text-slate-500">
                        {formatTimestamp(ev.batch.lastUpdated)}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-block whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                            DATA_SOURCE_STYLES[ev.batch.source]
                          }`}
                        >
                          {ev.batch.source}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
