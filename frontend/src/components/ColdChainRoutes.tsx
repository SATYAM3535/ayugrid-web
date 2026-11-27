import React, { useState } from 'react';
import {
  CheckCircle2,
  Navigation,
  Route,
  ShieldAlert,
  Snowflake,
  Truck,
} from 'lucide-react';
import {
  DistrictKPIs,
  DistrictTwin,
  computeFacilitySummaries,
} from '../data/districtTwin';
import { GisRouteResult, fetchGisRoute } from '../services/geminiClient';
import { useLanguage } from '../i18n/LanguageContext';

interface ColdChainRoutesProps {
  twin: DistrictTwin;
  kpis: DistrictKPIs;
}

export const ColdChainRoutes: React.FC<ColdChainRoutesProps> = ({
  twin,
  kpis,
}) => {
  const { t, localizeMed } = useLanguage();
  const [targetGisFacilityId, setTargetGisFacilityId] = useState<string>('PHC-04');
  const [gisResult, setGisResult] = useState<GisRouteResult | null>(null);
  const [gisLoading, setGisLoading] = useState<boolean>(false);

  const summaries = computeFacilitySummaries(twin, kpis);
  const coldChainMedicines = twin.medicines.filter((m) => m.requiresColdChain);
  const coldChainViolations = kpis.facilityMedicineStatuses.filter(
    (s) => s.coldChainViolationRisk,
  );

  const handleComputeGisRoute = async () => {
    const wh = twin.facilities.find((f) => f.facilityId === 'WH-01');
    const dest = twin.facilities.find(
      (f) => f.facilityId === targetGisFacilityId,
    );
    if (!wh || !dest) return;
    setGisLoading(true);
    try {
      const res = await fetchGisRoute({
        originFacilityId: wh.facilityId,
        originLabel: `${wh.block}, ${twin.district}`,
        destinationFacilityId: dest.facilityId,
        destinationLabel: `${dest.block}, ${twin.district}`,
        fallbackDistanceKm: dest.distanceFromWarehouseKm,
        roadRestricted: dest.roadRestricted,
      });
      setGisResult(res);
    } finally {
      setGisLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            {t('ccrTitle')}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
            {twin.district} — {t('ccrHeading')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Transparent operational rules governing 2–8°C storage eligibility, seasonal road restrictions, protected minimum reserves, and feeder links across all 15 nodes.
          </p>
        </div>

        <div className="rounded border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-1.5 text-xs font-semibold text-[#15803D]">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {coldChainViolations.length} Cold-Chain Placement Violations
          </span>
        </div>
      </div>

      {/* Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>ILR Cold-Chain Facilities</span>
            <Snowflake className="h-4 w-4 text-[#0F766E]" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#0F172A]">
            {kpis.coldChainCompliantFacilities} / {kpis.totalFacilities}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {kpis.remoteNonColdChainPhcs} remote PHCs lack 2–8°C storage
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>Road-Restricted Nodes</span>
            <Truck className="h-4 w-4 text-[#B91C1C]" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#B91C1C]">
            {kpis.roadRestrictedPhcs} PHC
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Excluded from standard van transfers when route enforcement is active
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>Cold-Chain Medicines</span>
            <ShieldAlert className="h-4 w-4 text-[#0F766E]" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#0F172A]">
            {coldChainMedicines.length} SKUs
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {coldChainMedicines.map((m) => localizeMed(m).name).join(', ')}
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>Protected Donor Reserve Floor</span>
            <Route className="h-4 w-4 text-[#0F766E]" />
          </div>
          <div className="mt-2 text-lg font-bold text-[#0F172A]">
            15d / 10d / 7d / 5d
          </div>
          <div className="mt-1 text-xs text-slate-500">
            WH-01 (15d) · DH-01 (10d) · CHC (7d) · PHC (5d)
          </div>
        </div>
      </section>

      {/* Facility Constraint & Feeder Matrix */}
      <section className="rounded border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">
              15-Node Cold-Chain, Reserve &amp; Feeder Route Eligibility Matrix
            </h2>
            <p className="text-xs text-slate-500">
              Used directly by the Redistribution Optimizer to allow or block candidate transfers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label="Destination facility for GIS route check"
              value={targetGisFacilityId}
              onChange={(e) => setTargetGisFacilityId(e.target.value)}
              className="rounded border border-slate-300 bg-[#F8FAFC] px-2 py-1 font-semibold text-[#0F172A]"
            >
              {twin.facilities
                .filter((f) => f.facilityId !== 'WH-01')
                .map((f) => (
                  <option key={f.facilityId} value={f.facilityId}>
                    WH-01 → {f.facilityId} ({f.block})
                  </option>
                ))}
            </select>
            <button
              type="button"
              onClick={() => void handleComputeGisRoute()}
              disabled={gisLoading}
              className="inline-flex items-center gap-1 rounded border border-[#0F766E] bg-[#0F766E] px-2.5 py-1 font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
            >
              <Navigation className="h-3 w-3" />
              <span>{gisLoading ? 'Checking GIS...' : 'Verify GIS Route'}</span>
            </button>
          </div>
        </div>

        {gisResult && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#F0FDFA] px-4 py-2 text-xs">
            <div className="font-semibold text-[#0F172A]">
              {gisResult.originFacilityId} → {gisResult.destinationFacilityId}:{' '}
              <span className="font-mono font-bold text-[#0F766E]">
                {gisResult.distanceKm} km · ~{gisResult.durationMinutes} min
              </span>{' '}
              ({gisResult.note})
            </div>
            <span className="rounded border border-[#99F6E4] bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#0F766E]">
              {gisResult.routeSource}
              {gisResult.cached ? ' · cached' : ''}
            </span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Facility</th>
                <th className="px-3 py-2.5">Tier / Block</th>
                <th className="px-3 py-2.5">Feeder Link</th>
                <th className="px-2.5 py-2.5 text-right">WH Distance</th>
                <th className="px-3 py-2.5">Cold-Chain</th>
                <th className="px-3 py-2.5">Road Access</th>
                <th className="px-2.5 py-2.5 text-right">Min Reserve</th>
                <th className="px-3 py-2.5">Redistribution Eligibility Rule</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summaries.map((s) => {
                const { facility } = s;
                const ruleText = !facility.hasColdChain
                  ? 'Dry-stock only (cold-chain SKUs blocked)'
                  : facility.roadRestricted
                    ? 'Route-restricted: blocked unless emergency override'
                    : 'Eligible for all SKUs within reserve limits';

                return (
                  <tr key={facility.facilityId} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[#0F172A]">
                        {facility.facilityId} — {facility.name}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {facility.type} · {facility.block}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] font-semibold text-[#0F172A]">
                      {s.parentFacilityId
                        ? `${s.parentFacilityId} → ${facility.facilityId}`
                        : 'Root Hub'}
                    </td>
                    <td className="px-2.5 py-2.5 text-right tabular-nums text-slate-700">
                      {facility.distanceFromWarehouseKm} km
                    </td>
                    <td className="px-3 py-2.5">
                      {facility.hasColdChain ? (
                        <span className="inline-flex items-center gap-1 rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-semibold text-[#15803D]">
                          <Snowflake className="h-3 w-3" />
                          ILR Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-semibold text-[#B45309]">
                          No Cold Chain
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {facility.roadRestricted ? (
                        <span className="inline-flex items-center gap-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                          <Truck className="h-3 w-3" />
                          Road Restricted
                        </span>
                      ) : (
                        <span className="rounded border border-slate-200 bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          All-Weather
                        </span>
                      )}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-semibold tabular-nums text-[#0F172A]">
                      {s.reserveThresholdDays}d
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">
                      {ruleText}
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
