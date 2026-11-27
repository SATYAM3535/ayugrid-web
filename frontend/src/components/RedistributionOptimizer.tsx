import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Gauge,
  PackageCheck,
  Play,
  ShieldAlert,
  Snowflake,
  Truck,
  XCircle,
} from 'lucide-react';
import { DistrictKPIs, DistrictTwin } from '../data/districtTwin';
import {
  ApprovalRecommendation,
  ApprovalStatus,
} from '../engine/approvalWorkflow';
import { SignedInOfficer } from '../engine/authGovernance';
import {
  OptimizationResult,
  TransferPlanItem,
  buildOptimizationPayload,
  runRedistributionOptimization,
  solveRedistributionFallback,
} from '../engine/optimizerFallback';
import {
  ResilienceScorecardData,
  computeResilienceScorecard,
} from '../engine/resilienceScorecard';
import { useLanguage } from '../i18n/LanguageContext';
import { ResilienceScorecard } from './ResilienceScorecard';
import { ResponsibleFacilitatorsStrip } from './ResponsibleFacilitatorsStrip';

interface RedistributionOptimizerProps {
  twin: DistrictTwin;
  kpis: DistrictKPIs;
  approvalQueue: ApprovalRecommendation[];
  onQueueTransfers: (transfers: TransferPlanItem[]) => void;
  onTransitionRecommendation: (
    recommendationId: string,
    targetStatus: ApprovalStatus,
  ) => void;
  lastFeedbackMessage: { type: 'ok' | 'blocked'; text: string } | null;
  currentOfficer: SignedInOfficer;
}

type RopTab = 'optimizer-approval' | 'scorecard';

const STATUS_BADGE: Record<ApprovalStatus, string> = {
  Pending: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
  Approved: 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]',
  Rejected: 'border-slate-300 bg-slate-100 text-slate-600',
  Dispatched: 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]',
  Received: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]',
};

export const RedistributionOptimizer: React.FC<RedistributionOptimizerProps> = ({
  twin,
  kpis,
  approvalQueue,
  onQueueTransfers,
  onTransitionRecommendation,
  lastFeedbackMessage,
  currentOfficer,
}) => {
  const { t, localizeMedById } = useLanguage();
  const canApprove = currentOfficer.permissions.canApproveDistrictTransfers;
  const canDispatch = currentOfficer.permissions.canDispatchFromWarehouse;
  const canReceive = currentOfficer.permissions.canConfirmPhcReceipt;
  const [activeTab, setActiveTab] = useState<RopTab>('optimizer-approval');
  const [enforceRouteRestrictions, setEnforceRouteRestrictions] =
    useState<boolean>(true);
  const [targetCoverageDays, setTargetCoverageDays] = useState<number>(7);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  const [result, setResult] = useState<OptimizationResult>(() =>
    solveRedistributionFallback(buildOptimizationPayload(twin, true, 7)),
  );
  const [scorecard, setScorecard] = useState<ResilienceScorecardData>(() => {
    const t0 = performance.now();
    const initial = solveRedistributionFallback(
      buildOptimizationPayload(twin, true, 7),
    );
    return computeResilienceScorecard(twin, kpis, initial, performance.now() - t0);
  });

  const executeOptimization = useCallback(
    async (
      currentTwin: DistrictTwin,
      currentKpis: DistrictKPIs,
      routeGuard: boolean,
      coverageTarget: number,
    ) => {
      setIsRunning(true);
      try {
        const start = performance.now();
        const res = await runRedistributionOptimization(
          currentTwin,
          routeGuard,
          coverageTarget,
        );
        const elapsed = performance.now() - start;
        setResult(res);
        setScorecard(computeResilienceScorecard(currentTwin, currentKpis, res, elapsed));
      } finally {
        setIsRunning(false);
      }
    },
    [],
  );

  useEffect(() => {
    void executeOptimization(
      twin,
      kpis,
      enforceRouteRestrictions,
      targetCoverageDays,
    );
  }, [twin, kpis, enforceRouteRestrictions, targetCoverageDays, executeOptimization]);

  const isBackendSolver = result.solverEngine.includes('OR-Tools');
  const districtQueue = approvalQueue.filter((q) => q.district === twin.district);

  const isTransferAlreadyQueued = (trf: TransferPlanItem) =>
    districtQueue.some(
      (q) =>
        q.originFacilityId === trf.fromFacilityId &&
        q.destinationFacilityId === trf.toFacilityId &&
        q.batchNumber === trf.batchNumber &&
        q.status !== 'Rejected',
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            {t('ropTitle')}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
            {twin.district} — {t('ropHeading')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Prioritizes Essential-LifeSaving SKUs, FEFO near-expiry rescue (&lt; 35d), and shorter routes while protecting donor reserves.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1 rounded border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setActiveTab('optimizer-approval')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-semibold ${
                activeTab === 'optimizer-approval'
                  ? 'bg-[#0F766E] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              <span>Optimizer &amp; Approval Queue ({districtQueue.length})</span>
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
              <span>Resilience Scorecard</span>
            </button>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 font-bold ${
              isBackendSolver
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                : 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>{result.solverEngine}</span>
          </span>
        </div>
      </div>

      {/* Simulated Approval Banner */}
      <div
        role="note"
        className="flex items-center gap-2.5 rounded border-2 border-[#B45309] bg-[#FFFBEB] px-4 py-2.5 text-xs font-bold text-[#B45309]"
      >
        <ShieldAlert className="h-4 w-4 shrink-0" />
        <span>{t('simulatedApprovalBanner')}</span>
      </div>

      <ResponsibleFacilitatorsStrip district={twin.district} />

      {!canApprove && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs font-semibold text-[#B91C1C]"
        >
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>
            Role Governance Gate ({currentOfficer.userId} · {currentOfficer.roleTitle} · Scope: {currentOfficer.facilityScope}): District-wide transfer queueing and Pending → Approved / Rejected authorizations are restricted to District Approving Officer (CMHO / CDMO).
          </span>
        </div>
      )}

      {lastFeedbackMessage && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded border px-4 py-2.5 text-xs font-semibold ${
            lastFeedbackMessage.type === 'blocked'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
              : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
          }`}
        >
          {lastFeedbackMessage.type === 'blocked' ? (
            <ShieldAlert className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{lastFeedbackMessage.text}</span>
        </div>
      )}

      {activeTab === 'scorecard' ? (
        <ResilienceScorecard scorecard={scorecard} />
      ) : (
        <>
          {/* Optimizer Controls */}
          <section className="flex flex-wrap items-center justify-between gap-4 rounded border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="rop-target-days"
                  className="text-xs font-semibold uppercase tracking-wider text-slate-500"
                >
                  Recipient Target Cover
                </label>
                <select
                  id="rop-target-days"
                  value={targetCoverageDays}
                  onChange={(e) => setTargetCoverageDays(Number(e.target.value))}
                  className="rounded border border-slate-300 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
                >
                  <option value={5}>5 Days (Minimum Safety)</option>
                  <option value={7}>7 Days (Standard Replenishment)</option>
                  <option value={10}>10 Days (Extended Buffer)</option>
                  <option value={14}>14 Days (Pre-Surge Target)</option>
                </select>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={enforceRouteRestrictions}
                  onChange={(e) =>
                    setEnforceRouteRestrictions(e.target.checked)
                  }
                  className="h-3.5 w-3.5 accent-[#0F766E]"
                />
                <span>Enforce Seasonal Road Restrictions</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onQueueTransfers(result.transfers)}
                disabled={result.transfers.length === 0 || !canApprove}
                title={
                  canApprove
                    ? 'Queue all recommended transfers'
                    : 'Requires CMHO / CDMO District Approving Officer role'
                }
                className="inline-flex items-center gap-1.5 rounded border border-[#0F766E] bg-[#F0FDFA] px-3 py-2 text-xs font-semibold text-[#0F766E] hover:bg-[#CCFBF1] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                <span>Queue All Recommendations ({result.transfers.length})</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void executeOptimization(
                    twin,
                    kpis,
                    enforceRouteRestrictions,
                    targetCoverageDays,
                  )
                }
                disabled={isRunning}
                className="inline-flex items-center gap-1.5 rounded border border-[#0F766E] bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{isRunning ? 'Solving...' : 'Re-Run Optimizer'}</span>
              </button>
            </div>
          </section>

          {/* Summary KPI Cards */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Optimized Transfers
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums text-[#0F766E]">
                {result.summary.totalTransferredUnits.toLocaleString()} units
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {result.summary.transferCount} dispatches ·{' '}
                {result.summary.totalTransportDistanceKm} km total
              </div>
            </div>

            <div className="rounded border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Remaining Unmet Demand
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums text-[#B91C1C]">
                {result.summary.totalRemainingUnmetUnits.toLocaleString()} units
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Out of {result.summary.totalDemandUnits.toLocaleString()} total
                deficit units
              </div>
            </div>

            <div className="rounded border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                FEFO Near-Expiry Rescued
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums text-[#B45309]">
                {result.summary.nearExpiryUnitsRescued.toLocaleString()} units
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Prioritized from batches &lt; 35d expiry
              </div>
            </div>

            <div className="rounded border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Expired Batches Blocked
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums text-[#0F172A]">
                {result.summary.expiredBatchesExcluded} batches
              </div>
              <div className="mt-1 text-xs text-[#B91C1C]">
                {result.summary.excludedExpiredUnits.toLocaleString()} expired
                units strictly excluded
              </div>
            </div>
          </section>

          {/* Approval Queue State Machine */}
          <section
            aria-label="Simulated Official Approval Queue"
            className="rounded border-2 border-[#0F766E] bg-white"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#F0FDFA] px-4 py-3">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Approval Queue &amp; Stock-Conserving State Machine ({districtQueue.length})
                </h2>
                <p className="text-xs text-slate-600">
                  Pending → Approved (reserves donor stock) → Dispatched (in transit) → Received (debits donor, credits destination as AyuGrid Transfer).
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">Rec ID</th>
                    <th className="px-3 py-2.5">Route</th>
                    <th className="px-3 py-2.5">Medicine / Batch</th>
                    <th className="px-2.5 py-2.5 text-right">Qty</th>
                    <th className="px-3 py-2.5">Reason</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">State Transition Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {districtQueue.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-6 text-center text-slate-500"
                      >
                        No transfers queued yet. Click &quot;Queue&quot; on any recommended transfer below to test the approval state machine.
                      </td>
                    </tr>
                  ) : (
                    districtQueue.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-mono text-[11px] font-bold text-[#0F172A]">
                          {item.id}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1 font-semibold text-[#0F172A]">
                            <span>{item.originFacilityId}</span>
                            <ArrowRight className="h-3 w-3 text-[#0F766E]" />
                            <span>{item.destinationFacilityId}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-[#0F172A]">
                            {localizeMedById(item.medicineId, item.medicineName, item.unit).name}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {item.medicineId} · {item.batchNumber}
                          </div>
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-[#0F766E]">
                          {item.quantity} {localizeMedById(item.medicineId, item.medicineName, item.unit).unit}
                        </td>
                        <td className="px-3 py-2.5 text-[11px] text-slate-600">
                          {item.reason}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-block rounded border px-2 py-0.5 text-[11px] font-bold ${
                              STATUS_BADGE[item.status]
                            }`}
                          >
                            {item.status === 'Pending'
                              ? t('statusPending')
                              : item.status === 'Approved'
                                ? t('statusApproved')
                                : item.status === 'Rejected'
                                  ? t('statusRejected')
                                  : item.status === 'Dispatched'
                                    ? t('statusDispatched')
                                    : t('statusReceived')}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {item.status === 'Pending' && (
                              <>
                                <button
                                  type="button"
                                  disabled={!canApprove}
                                  title={
                                    canApprove
                                      ? 'Approve & Reserve donor batch'
                                      : 'Requires CMHO / CDMO approval authority'
                                  }
                                  onClick={() =>
                                    onTransitionRecommendation(
                                      item.id,
                                      'Approved',
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-[#0F766E] bg-[#0F766E] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  <span>{t('btnApproveReserve')}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={!canApprove}
                                  title={
                                    canApprove
                                      ? 'Reject transfer recommendation'
                                      : 'Requires CMHO / CDMO approval authority'
                                  }
                                  onClick={() =>
                                    onTransitionRecommendation(
                                      item.id,
                                      'Rejected',
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C] hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <XCircle className="h-3 w-3" />
                                  <span>{t('btnReject')}</span>
                                </button>
                              </>
                            )}
                            {item.status === 'Approved' && (
                              <>
                                <button
                                  type="button"
                                  disabled={!canDispatch}
                                  title={
                                    canDispatch
                                      ? 'Mark approved stock dispatched'
                                      : 'Requires Warehouse Controller or CMHO dispatch role'
                                  }
                                  onClick={() =>
                                    onTransitionRecommendation(
                                      item.id,
                                      'Dispatched',
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-[#0F766E] bg-[#0F766E] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <Truck className="h-3 w-3" />
                                  <span>{t('btnMarkDispatched')}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={!canApprove}
                                  onClick={() =>
                                    onTransitionRecommendation(
                                      item.id,
                                      'Approved',
                                    )
                                  }
                                  title="Verify duplicate approval guard"
                                  className="rounded border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  Test Duplicate Approve
                                </button>
                              </>
                            )}
                            {item.status === 'Dispatched' && (
                              <button
                                type="button"
                                disabled={!canReceive}
                                onClick={() =>
                                  onTransitionRecommendation(
                                    item.id,
                                    'Received',
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded border border-[#15803D] bg-[#15803D] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <PackageCheck className="h-3 w-3" />
                                <span>{t('btnConfirmReceipt')}</span>
                              </button>
                            )}
                            {item.status === 'Received' && (
                              <button
                                type="button"
                                onClick={() =>
                                  onTransitionRecommendation(
                                    item.id,
                                    'Received',
                                  )
                                }
                                title="Verify duplicate receipt guard"
                                className="rounded border border-slate-300 bg-white px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"
                              >
                                Test Duplicate Receipt
                              </button>
                            )}
                            {item.status === 'Rejected' && (
                              <span className="text-[11px] font-medium text-slate-500">
                                Closed (0 movement)
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Transfer Plan Table */}
          <section className="rounded border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Recommended Constrained Transfer Dispatches ({result.transfers.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Matched strictly by medicine ID, strength, dosage form, and unit; cold-chain &amp; protected reserves enforced.
                </p>
              </div>
              <span className="rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-0.5 text-xs font-bold text-[#15803D]">
                STATUS: {result.status}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">Transfer</th>
                    <th className="px-3 py-2.5">Route (Donor → Recipient)</th>
                    <th className="px-3 py-2.5">Medicine &amp; Spec</th>
                    <th className="px-3 py-2.5">Batch # / Expiry</th>
                    <th className="px-2.5 py-2.5 text-right">Qty</th>
                    <th className="px-2.5 py-2.5 text-right">Distance</th>
                    <th className="px-3 py-2.5">Constraints / Tags</th>
                    <th className="px-3 py-2.5 text-right">Queue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.transfers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-6 text-center text-slate-500"
                      >
                        No eligible transfers required or feasible under current constraints.
                      </td>
                    </tr>
                  ) : (
                    result.transfers.map((trf) => {
                      const alreadyQueued = isTransferAlreadyQueued(trf);
                      return (
                        <tr key={trf.transferId} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5 font-mono text-[11px] font-bold text-[#0F172A]">
                            {trf.transferId}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1.5 font-semibold text-[#0F172A]">
                              <span>{trf.fromFacilityId}</span>
                              <ArrowRight className="h-3.5 w-3.5 text-[#0F766E]" />
                              <span>{trf.toFacilityId}</span>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {trf.fromFacilityName} → {trf.toFacilityName}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-[#0F172A]">
                              {localizeMedById(trf.medicineId, trf.medicineName, trf.unit, trf.dosageForm).name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {trf.medicineId} · {trf.strength} ·{' '}
                              {localizeMedById(trf.medicineId, trf.medicineName, trf.unit, trf.dosageForm).dosageForm} ({localizeMedById(trf.medicineId, trf.medicineName, trf.unit, trf.dosageForm).unit})
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-mono text-[11px] font-semibold text-[#0F172A]">
                              {trf.batchNumber}
                            </div>
                            <div className="text-[11px] tabular-nums text-slate-500">
                              Exp: {trf.expiryDate} ({trf.daysToExpiry}d)
                            </div>
                          </td>
                          <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-[#0F766E]">
                            {trf.quantity.toLocaleString()}{' '}
                            {localizeMedById(trf.medicineId, trf.medicineName, trf.unit, trf.dosageForm).unit}
                          </td>
                          <td className="px-2.5 py-2.5 text-right tabular-nums text-slate-600">
                            {trf.distanceKm} km
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-wrap gap-1">
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                  trf.criticality === 'Essential-LifeSaving'
                                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                                    : trf.criticality === 'Essential-Standard'
                                      ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                                      : 'border-slate-200 bg-slate-50 text-slate-700'
                                }`}
                              >
                                {trf.criticality}
                              </span>
                              {trf.isNearExpiryRescue && (
                                <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-bold text-[#B45309]">
                                  FEFO RESCUE
                                </span>
                              )}
                              {trf.coldChainRequired && (
                                <span className="inline-flex items-center gap-0.5 rounded border border-[#99F6E4] bg-[#F0FDFA] px-1.5 py-0.5 text-[10px] font-semibold text-[#0F766E]">
                                  <Snowflake className="h-2.5 w-2.5" />
                                  2–8°C
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              disabled={!canApprove}
                              onClick={() => onQueueTransfers([trf])}
                              className={`rounded border px-2.5 py-1 text-[11px] font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                                alreadyQueued
                                  ? 'border-slate-300 bg-slate-100 text-slate-600'
                                  : 'border-[#0F766E] bg-white text-[#0F766E] hover:bg-[#F0FDFA]'
                              }`}
                            >
                              {alreadyQueued ? 'Queued' : 'Queue'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Unmet Demand & Constraint Blocks */}
          <section className="rounded border border-[#FECACA] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#FECACA] bg-[#FEF2F2] px-4 py-3">
              <div className="flex items-center gap-2">
                <AlertOctagon className="h-4 w-4 text-[#B91C1C]" />
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    Remaining Unmet Demand &amp; Constraint Blocks (
                    {result.unmetDemands.length})
                  </h2>
                  <p className="text-xs text-slate-600">
                    Deficits that cannot be covered internally due to route restrictions, cold-chain rules, or district stock scarcity.
                  </p>
                </div>
              </div>
              <span className="rounded border border-[#FECACA] bg-white px-2.5 py-0.5 text-xs font-bold tabular-nums text-[#B91C1C]">
                {result.summary.totalRemainingUnmetUnits.toLocaleString()} Units
                Unmet
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">{t('colFacility')}</th>
                    <th className="px-3 py-2.5">{t('colMedicine')}</th>
                    <th className="px-2.5 py-2.5 text-right">{t('colUsable')}</th>
                    <th className="px-2.5 py-2.5 text-right">Target</th>
                    <th className="px-2.5 py-2.5 text-right">Allocated</th>
                    <th className="px-2.5 py-2.5 text-right">Unmet</th>
                    <th className="px-3 py-2.5">Constraint / Deficit Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.unmetDemands.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-6 text-center font-semibold text-[#15803D]"
                      >
                        All target facility replenishment needs were fully satisfied.
                      </td>
                    </tr>
                  ) : (
                    result.unmetDemands.map((u) => {
                      const locUnmetMed = localizeMedById(
                        u.medicineId,
                        u.medicineName,
                        u.unit,
                      );
                      return (
                      <tr
                        key={`${u.facilityId}-${u.medicineId}`}
                        className="hover:bg-slate-50"
                      >
                        <td className="px-3 py-2.5 font-semibold text-[#0F172A]">
                          {u.facilityId} — {u.facilityName}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-[#0F172A]">
                            {locUnmetMed.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {u.medicineId} · {u.criticality}
                          </div>
                        </td>
                        <td className="px-2.5 py-2.5 text-right tabular-nums text-slate-600">
                          {u.currentUsable}
                        </td>
                        <td className="px-2.5 py-2.5 text-right tabular-nums text-slate-600">
                          {u.targetUnits}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-semibold tabular-nums text-[#0F766E]">
                          {u.allocatedUnits}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-[#B91C1C]">
                          {u.remainingUnmet} {locUnmetMed.unit}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="inline-flex items-center gap-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                            <ShieldAlert className="h-3 w-3 shrink-0" />
                            {u.reason}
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
        </>
      )}
    </div>
  );
};
