import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Play,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { LocaleCode, t } from '../i18n/locales';
import {
  BenchmarkSummary,
  CmoOverviewResponse,
  RoleProfile,
  TransferRouteItem,
} from '../types/domain';

interface CmoSectionProps {
  overview: CmoOverviewResponse | null;
  benchmark: BenchmarkSummary | null;
  role: RoleProfile;
  locale: LocaleCode;
  isOptimizing: boolean;
  onRunOptimizer: () => void;
  onApprove: (order: TransferRouteItem) => void;
  onReject: (order: TransferRouteItem) => void;
}

export const CmoSection: React.FC<CmoSectionProps> = ({
  overview,
  benchmark,
  role,
  locale,
  isOptimizing,
  onRunOptimizer,
  onApprove,
  onReject,
}) => {
  const transfers = overview?.transfers ?? [];
  const activeOffers = transfers.filter((o) => o.status !== 'HELD');
  const heldOffers = transfers.filter((o) => o.status === 'HELD');
  const displayBenchmark = benchmark ?? overview?.benchmark ?? null;

  return (
    <div className="space-y-5">
      {/* Shortage & Near-Expiry Summary */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded border border-slate-300 bg-white p-4">
          <h2 className="text-sm font-bold text-[#0F2942]">
            District Shortage Alerts ({overview?.shortage_alerts.length ?? 0})
          </h2>
          <p className="text-xs text-slate-600">
            Facilities with under 14 days of stock left based on daily consumption.
          </p>
          <div className="mt-3 max-h-52 overflow-y-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-[#F4F6F9] text-left text-[10px] font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-1.5">Facility</th>
                  <th className="px-3 py-1.5">Drug</th>
                  <th className="px-3 py-1.5 text-right">Stock</th>
                  <th className="px-3 py-1.5 text-right">Days Left</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(overview?.shortage_alerts ?? []).map((a, idx) => (
                  <tr key={`${a.facility_code}-${a.edl_code}-${idx}`}>
                    <td className="px-3 py-1.5 font-mono font-semibold text-[#0F2942]">
                      {a.facility_code}
                    </td>
                    <td className="px-3 py-1.5">{a.medicine_name}</td>
                    <td className="px-3 py-1.5 text-right font-mono">{a.usable_units}</td>
                    <td className="px-3 py-1.5 text-right font-mono font-bold text-rose-700">
                      {a.coverage_days.toFixed(1)}d
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded border border-slate-300 bg-white p-4">
          <h2 className="text-sm font-bold text-[#0F2942]">
            Near-Expiry &amp; Expired Batches ({overview?.near_expiry_alerts.length ?? 0})
          </h2>
          <p className="text-xs text-slate-600">
            Batches expiring within 90 days or already expired (blocked from transfer).
          </p>
          <div className="mt-3 max-h-52 overflow-y-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-[#F4F6F9] text-left text-[10px] font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-1.5">Facility</th>
                  <th className="px-3 py-1.5">Batch</th>
                  <th className="px-3 py-1.5">Expiry</th>
                  <th className="px-3 py-1.5 text-right">Units</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(overview?.near_expiry_alerts ?? []).map((e, idx) => (
                  <tr key={`${e.facility_code}-${e.batch_no}-${idx}`}>
                    <td className="px-3 py-1.5 font-mono font-semibold">{e.facility_code}</td>
                    <td className="px-3 py-1.5 font-mono">{e.batch_no}</td>
                    <td className="px-3 py-1.5 font-mono text-rose-700">
                      {e.expiry_date} {e.is_expired ? '(EXPIRED)' : ''}
                    </td>
                    <td className="px-3 py-1.5 text-right font-mono">{e.usable_units}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* OR-Tools Solver + Sequential Baseline Comparison */}
      <section className="rounded border border-slate-300 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[#0F766E]" />
            <div>
              <h2 className="text-sm font-bold text-[#0F2942]">
                {t(locale, 'benchmarkTitle')}
              </h2>
              <p className="text-xs text-slate-600">{t(locale, 'benchmarkHint')}</p>
            </div>
          </div>

          <button
            type="button"
            disabled={isOptimizing || !role.canApprove}
            onClick={onRunOptimizer}
            className="inline-flex items-center gap-2 rounded border border-[#0F766E] bg-[#0F766E] px-4 py-2 text-xs font-bold text-white hover:bg-[#115E59] disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{isOptimizing ? 'Solving...' : t(locale, 'btnGeneratePlan')}</span>
          </button>
        </div>

        {displayBenchmark && <p className="mb-3 text-sm font-semibold text-teal-900">
          {displayBenchmark.joint_allocated_units===displayBenchmark.sequential_allocated_units && Math.abs(displayBenchmark.joint_unit_distance-displayBenchmark.sequential_unit_distance)<0.01 ?
            'Both plans allocate the same quantity at the same unit-distance.' :
            'Compare unmet demand first, then transport work in unit-kilometres.'}
        </p>}
        {displayBenchmark && (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded border-2 border-[#0F766E] bg-[#F0FDFA] p-4">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase text-[#0F766E]">
                <span>Coordinated OR-Tools Plan ({displayBenchmark.solver_engine})</span>
                <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#0F2942]">
                  {benchmark ? 'Saved Plan' : 'Live Dry-Run Preview'}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <div className="text-slate-500">Allocated</div>
                  <div className="font-mono text-lg font-bold text-[#0F2942]">
                    {displayBenchmark.joint_allocated_units}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Unmet</div>
                  <div className="font-mono text-lg font-bold text-emerald-700">
                    {displayBenchmark.joint_unmet_units}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Unit-km</div>
                  <div className="font-mono text-lg font-bold text-[#0F2942]">
                    {displayBenchmark.joint_unit_distance.toFixed(0)}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded border border-slate-300 bg-[#F8FAFC] p-4">
              <div className="text-[11px] font-bold uppercase text-slate-500">
                Sequential First-Come-First-Served Baseline
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <div className="text-slate-500">Allocated</div>
                  <div className="font-mono text-lg font-bold text-slate-800">
                    {displayBenchmark.sequential_allocated_units}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Unmet</div>
                  <div className="font-mono text-lg font-bold text-rose-700">
                    {displayBenchmark.sequential_unmet_units}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Unit-km</div>
                  <div className="font-mono text-lg font-bold text-slate-800">
                    {displayBenchmark.sequential_unit_distance.toFixed(0)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* CMO Role-Gated Approval Queue */}
      <section className="rounded border border-slate-300 bg-white">
        <div className="border-b border-slate-200 bg-[#0F2942] px-4 py-3 text-white">
          <h3 className="text-sm font-bold">
            {t(locale, 'transfersTitle')} ({activeOffers.length})
          </h3>
          <p className="text-xs text-slate-300">{t(locale, 'transfersHint')}</p>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-[#F4F6F9] text-left text-[11px] font-bold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Voucher</th>
                <th className="px-4 py-2.5">From → To</th>
                <th className="px-4 py-2.5">Drug &amp; Batch</th>
                <th className="px-4 py-2.5 text-right">Offered / Approved</th>
                <th className="px-4 py-2.5 text-right">Distance &amp; ETA</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">CMO Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeOffers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                    Click &ldquo;{t(locale, 'btnGeneratePlan')}&rdquo; to compute district transfers.
                  </td>
                </tr>
              ) : (
                activeOffers.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-mono font-bold text-[#0F2942]">
                      {o.transfer_code}
                    </td>
                    <td className="px-4 py-2 font-semibold">
                      {o.donor_code} → {o.recipient_code}
                    </td>
                    <td className="px-4 py-2">
                      <div>{o.edl_code} · {o.medicine_name}</div>
                      <div className="font-mono text-[11px] text-slate-500">{o.batch_no}</div>
                    </td>
                    <td className="px-4 py-2 text-right font-mono font-bold">
                      {o.offered_units} / {o.approved_units}
                    </td>
                    <td className="px-4 py-2 text-right font-mono">
                      {o.distance_km} km · {o.eta_minutes}m
                    </td>
                    <td className="px-4 py-2 font-mono font-bold">{o.status}</td>
                    <td className="px-4 py-2 text-right">
                      {o.status === 'PENDING' ? (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            disabled={!role.canApprove}
                            onClick={() => onApprove(o)}
                            className="inline-flex items-center gap-1 rounded border border-[#0F766E] bg-[#0F766E] px-2.5 py-1 font-semibold text-white hover:bg-[#115E59] disabled:opacity-40"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>{t(locale, 'btnApprove')}</span>
                          </button>
                          <button
                            type="button"
                            disabled={!role.canApprove}
                            onClick={() => onReject(o)}
                            className="inline-flex items-center gap-1 rounded border border-rose-300 px-2 py-1 font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                          >
                            <XCircle className="h-3 w-3" />
                            <span>{t(locale, 'btnReject')}</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Sent to Transport</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Explicit Hold Reasons */}
      <section className="rounded border border-amber-300 bg-white">
        <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-3 text-amber-950">
          <ShieldAlert className="h-4 w-4 text-amber-700" />
          <div>
            <h3 className="text-sm font-bold">
              {t(locale, 'holdsTitle')} ({heldOffers.length})
            </h3>
            <p className="text-xs text-amber-800">{t(locale, 'holdsHint')}</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-[#F4F6F9] text-left text-[11px] font-bold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2">Code</th>
                <th className="px-4 py-2">From → To</th>
                <th className="px-4 py-2">Drug &amp; Batch</th>
                <th className="px-4 py-2">Plain-English Hold Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {heldOffers.map((h) => (
                <tr key={h.id}>
                  <td className="px-4 py-2 font-mono font-bold text-amber-900">
                    <span className="inline-flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" />
                      {h.transfer_code}
                    </span>
                  </td>
                  <td className="px-4 py-2 font-semibold">
                    {h.donor_code} → {h.recipient_code}
                  </td>
                  <td className="px-4 py-2">
                    {h.edl_code} · {h.medicine_name} ({h.batch_no})
                  </td>
                  <td className="px-4 py-2 font-medium text-amber-950">{h.hold_reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
