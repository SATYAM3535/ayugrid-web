import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArchiveX,
  CheckCircle2,
  Clock,
  Search,
  ShieldBan,
} from 'lucide-react';
import {
  BatchEvaluation,
  DistrictKPIs,
  DistrictTwin,
  NEAR_EXPIRY_THRESHOLD_DAYS,
} from '../data/districtTwin';
import { useLanguage } from '../i18n/LanguageContext';
import { DATA_SOURCE_STYLES } from '../utils/riskStyles';

interface BatchExpiryLedgerProps {
  twin: DistrictTwin;
  kpis: DistrictKPIs;
}

type LedgerSectionFilter = 'All' | 'Near-Expiry' | 'Expired' | 'Valid';

export const BatchExpiryLedger: React.FC<BatchExpiryLedgerProps> = ({
  twin,
  kpis,
}) => {
  const { t, localizeMed } = useLanguage();
  const [sectionFilter, setSectionFilter] = useState<LedgerSectionFilter>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const facilityMap = useMemo(
    () => new Map(twin.facilities.map((f) => [f.facilityId, f])),
    [twin.facilities],
  );
  const medicineMap = useMemo(
    () => new Map(twin.medicines.map((m) => [m.medicineId, m])),
    [twin.medicines],
  );

  const filterBySearch = (batches: BatchEvaluation[]) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return batches;
    return batches.filter((ev) => {
      const fac = facilityMap.get(ev.batch.facilityId);
      const med = medicineMap.get(ev.batch.medicineId);
      return (
        ev.batch.batchNumber.toLowerCase().includes(q) ||
        ev.batch.facilityId.toLowerCase().includes(q) ||
        (fac?.name.toLowerCase().includes(q) ?? false) ||
        ev.batch.medicineId.toLowerCase().includes(q) ||
        (med?.name.toLowerCase().includes(q) ?? false)
      );
    });
  };

  const nearExpiryBatches = useMemo(
    () =>
      filterBySearch(
        kpis.evaluatedBatches
          .filter((b) => b.isNearExpiry)
          .sort((a, b) => a.daysToExpiry - b.daysToExpiry),
      ),
    [kpis.evaluatedBatches, searchQuery, facilityMap, medicineMap],
  );

  const expiredBatches = useMemo(
    () =>
      filterBySearch(
        kpis.evaluatedBatches
          .filter((b) => b.isExpired)
          .sort((a, b) => a.daysToExpiry - b.daysToExpiry),
      ),
    [kpis.evaluatedBatches, searchQuery, facilityMap, medicineMap],
  );

  const validActiveBatches = useMemo(
    () =>
      filterBySearch(
        kpis.evaluatedBatches
          .filter((b) => !b.isExpired && !b.isNearExpiry)
          .sort((a, b) => a.daysToExpiry - b.daysToExpiry),
      ),
    [kpis.evaluatedBatches, searchQuery, facilityMap, medicineMap],
  );

  const validActiveUnits = validActiveBatches.reduce(
    (sum, b) => sum + b.usableQuantity,
    0,
  );
  const nearExpiryUnits = nearExpiryBatches.reduce(
    (sum, b) => sum + b.usableQuantity,
    0,
  );
  const expiredExcludedUnits = expiredBatches.reduce(
    (sum, b) => sum + b.batch.quantity,
    0,
  );

  const showNearExpiry = sectionFilter === 'All' || sectionFilter === 'Near-Expiry';
  const showExpired = sectionFilter === 'All' || sectionFilter === 'Expired';
  const showValid = sectionFilter === 'All' || sectionFilter === 'Valid';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            {t('belTitle')}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
            {twin.district} — {t('belHeading')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Batches classified against simulation date {twin.simDate}. Expired batches are strictly blocked from usable stock and transfers.
          </p>
        </div>

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter batch, medicine, or facility..."
            aria-label="Filter batch expiry ledger"
            className="w-full rounded border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#0F766E] focus:outline-none"
          />
        </div>
      </div>

      {/* Classification Summary Cards & Section Switcher */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => setSectionFilter('All')}
          className={`rounded border p-4 text-left transition-colors ${
            sectionFilter === 'All'
              ? 'border-[#0F766E] bg-[#F0FDFA]'
              : 'border-slate-200 bg-white hover:bg-slate-50'
          }`}
        >
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            All Ledger Buckets
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#0F172A]">
            {nearExpiryBatches.length + expiredBatches.length + validActiveBatches.length}
          </div>
          <div className="mt-1 text-xs text-slate-600">
            Total tracked batch records
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSectionFilter('Near-Expiry')}
          className={`rounded border p-4 text-left transition-colors ${
            sectionFilter === 'Near-Expiry'
              ? 'border-[#B45309] bg-[#FFFBEB]'
              : 'border-slate-200 bg-white hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#B45309]">
              Near-Expiry (&lt; {NEAR_EXPIRY_THRESHOLD_DAYS}d)
            </span>
            <Clock className="h-4 w-4 text-[#B45309]" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#B45309]">
            {nearExpiryBatches.length} batches
          </div>
          <div className="mt-1 text-xs tabular-nums text-slate-600">
            {nearExpiryUnits.toLocaleString()} usable units — FEFO Priority
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSectionFilter('Expired')}
          className={`rounded border p-4 text-left transition-colors ${
            sectionFilter === 'Expired'
              ? 'border-[#B91C1C] bg-[#FEF2F2]'
              : 'border-slate-200 bg-white hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#B91C1C]">
              Expired / Quarantined
            </span>
            <ArchiveX className="h-4 w-4 text-[#B91C1C]" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#B91C1C]">
            {expiredBatches.length} batches
          </div>
          <div className="mt-1 text-xs tabular-nums text-[#B91C1C]">
            {expiredExcludedUnits.toLocaleString()} units blocked from allocation
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSectionFilter('Valid')}
          className={`rounded border p-4 text-left transition-colors ${
            sectionFilter === 'Valid'
              ? 'border-[#15803D] bg-[#F0FDF4]'
              : 'border-slate-200 bg-white hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#15803D]">
              Valid / Active (&ge; {NEAR_EXPIRY_THRESHOLD_DAYS}d)
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#15803D]">
            {validActiveBatches.length} batches
          </div>
          <div className="mt-1 text-xs tabular-nums text-slate-600">
            {validActiveUnits.toLocaleString()} usable units available
          </div>
        </button>
      </div>

      {/* Section 1: Near-Expiry (< 35d — FEFO Priority) */}
      {showNearExpiry && (
        <section className="rounded border border-[#FDE68A] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#FDE68A] bg-[#FFFBEB] px-4 py-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#B45309]" />
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Near-Expiry (&lt; {NEAR_EXPIRY_THRESHOLD_DAYS}d — FEFO Priority)
                </h2>
                <p className="text-xs text-slate-600">
                  Prioritize immediate First-Expired-First-Out consumption or redistribution before expiry.
                </p>
              </div>
            </div>
            <span className="rounded border border-[#FDE68A] bg-white px-2.5 py-0.5 text-xs font-bold tabular-nums text-[#B45309]">
              {nearExpiryBatches.length} Batches · {nearExpiryUnits.toLocaleString()} Units
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">FEFO Rank</th>
                  <th className="px-4 py-2.5">Batch #</th>
                  <th className="px-4 py-2.5">Facility</th>
                  <th className="px-4 py-2.5">Medicine</th>
                  <th className="px-4 py-2.5 text-right">Usable Qty</th>
                  <th className="px-4 py-2.5 text-right">Reserved</th>
                  <th className="px-4 py-2.5">Expiry Date</th>
                  <th className="px-4 py-2.5">Source</th>
                  <th className="px-4 py-2.5 text-right">Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {nearExpiryBatches.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-6 text-center text-slate-500">
                      No near-expiry batches match the current filter.
                    </td>
                  </tr>
                ) : (
                  nearExpiryBatches.map((ev, index) => {
                    const fac = facilityMap.get(ev.batch.facilityId);
                    const med = medicineMap.get(ev.batch.medicineId);
                    const locMed = med ? localizeMed(med) : null;
                    return (
                      <tr key={ev.batch.batchNumber} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono text-[11px] font-bold text-[#B45309]">
                          #{index + 1}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] font-semibold text-[#0F172A]">
                          {ev.batch.batchNumber}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-[#0F172A]">
                            {ev.batch.facilityId} — {fac?.name}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-[#0F172A]">
                            {locMed?.name ?? ev.batch.medicineId}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {ev.batch.medicineId} · {med?.strength}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[#0F172A]">
                          {ev.usableQuantity.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                          {ev.batch.reservedQuantity.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">
                          {ev.batch.expiryDate}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                              DATA_SOURCE_STYLES[ev.batch.source]
                            }`}
                          >
                            {ev.batch.source}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span className="inline-block whitespace-nowrap rounded border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 font-bold tabular-nums text-[#B45309]">
                            {ev.daysToExpiry}d LEFT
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
      )}

      {/* Section 2: Expired / Quarantined Batches */}
      {showExpired && (
        <section className="rounded border border-[#FECACA] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#FECACA] bg-[#FEF2F2] px-4 py-3">
            <div className="flex items-center gap-2">
              <ShieldBan className="h-4 w-4 text-[#B91C1C]" />
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Expired / Quarantined Batches (Strictly Excluded)
                </h2>
                <p className="text-xs text-slate-600">
                  Physical shelf units quarantined from coverage metrics and blocked from all redistribution transfers.
                </p>
              </div>
            </div>
            <span className="rounded border border-[#FECACA] bg-white px-2.5 py-0.5 text-xs font-bold tabular-nums text-[#B91C1C]">
              {expiredBatches.length} Batches · {expiredExcludedUnits.toLocaleString()} Units Excluded
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Batch #</th>
                  <th className="px-4 py-2.5">Facility</th>
                  <th className="px-4 py-2.5">Medicine</th>
                  <th className="px-4 py-2.5 text-right">Excluded Physical Qty</th>
                  <th className="px-4 py-2.5 text-right">Usable Allocated</th>
                  <th className="px-4 py-2.5">Expiry Date</th>
                  <th className="px-4 py-2.5">Audit Block Reason</th>
                  <th className="px-4 py-2.5">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expiredBatches.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                      No expired batches match the current filter.
                    </td>
                  </tr>
                ) : (
                  expiredBatches.map((ev) => {
                    const fac = facilityMap.get(ev.batch.facilityId);
                    const med = medicineMap.get(ev.batch.medicineId);
                    const locMed = med ? localizeMed(med) : null;
                    const daysExpired = Math.abs(ev.daysToExpiry);
                    return (
                      <tr key={ev.batch.batchNumber} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono text-[11px] font-semibold text-[#0F172A]">
                          {ev.batch.batchNumber}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-[#0F172A]">
                          {ev.batch.facilityId} — {fac?.name}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-[#0F172A]">
                            {locMed?.name ?? ev.batch.medicineId}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {ev.batch.medicineId} · {med?.strength}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold tabular-nums text-[#B91C1C]">
                          {ev.batch.quantity.toLocaleString()} {locMed?.unit ?? med?.unit}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums text-slate-500">
                          0
                        </td>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-[#B91C1C]">
                          {ev.batch.expiryDate}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                            Expired {daysExpired === 0 ? 'today' : `${daysExpired}d ago`} — Allocation Blocked
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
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
      )}

      {/* Section 3: Valid / Active Batches */}
      {showValid && (
        <section className="rounded border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#F8FAFC] px-4 py-3">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Valid / Active Batches (&ge; {NEAR_EXPIRY_THRESHOLD_DAYS}d Shelf Life)
              </h2>
              <p className="text-xs text-slate-500">
                Standard serviceable stock ordered by earliest expiry date.
              </p>
            </div>
            <span className="rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[#15803D]">
              {validActiveBatches.length} Batches · {validActiveUnits.toLocaleString()} Usable Units
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Batch #</th>
                  <th className="px-4 py-2.5">Facility</th>
                  <th className="px-4 py-2.5">Medicine</th>
                  <th className="px-4 py-2.5 text-right">Usable Qty</th>
                  <th className="px-4 py-2.5 text-right">Reserved</th>
                  <th className="px-4 py-2.5">Expiry Date</th>
                  <th className="px-4 py-2.5">Source</th>
                  <th className="px-4 py-2.5 text-right">Shelf Life</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {validActiveBatches.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                      No valid active batches match the current filter.
                    </td>
                  </tr>
                ) : (
                  validActiveBatches.map((ev) => {
                    const fac = facilityMap.get(ev.batch.facilityId);
                    const med = medicineMap.get(ev.batch.medicineId);
                    const locMed = med ? localizeMed(med) : null;
                    return (
                      <tr key={ev.batch.batchNumber} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono text-[11px] font-semibold text-[#0F172A]">
                          {ev.batch.batchNumber}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-[#0F172A]">
                            {ev.batch.facilityId} — {fac?.name}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-[#0F172A]">
                            {locMed?.name ?? ev.batch.medicineId}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {ev.batch.medicineId} · {med?.strength}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[#0F172A]">
                          {ev.usableQuantity.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                          {ev.batch.reservedQuantity.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">
                          {ev.batch.expiryDate}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                              DATA_SOURCE_STYLES[ev.batch.source]
                            }`}
                          >
                            {ev.batch.source}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span className="rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 font-semibold tabular-nums text-[#15803D]">
                            {ev.daysToExpiry}d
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
      )}
    </div>
  );
};
