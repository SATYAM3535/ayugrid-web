import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  PackageCheck,
  Pill,
  Snowflake,
  Truck,
} from 'lucide-react';
import {
  CommittedOcrBatch,
  DispensingEvent,
  DistrictKPIs,
  DistrictTwin,
  computeFacilitySummaries,
} from '../data/districtTwin';
import { findStateOrUtByDistrict } from '../data/indiaRegistry';
import {
  ApprovalRecommendation,
  ApprovalStatus,
} from '../engine/approvalWorkflow';
import { useLanguage } from '../i18n/LanguageContext';
import { LanguageCode, t } from '../i18n/translations';
import { RISK_TIER_STYLES } from '../utils/riskStyles';
import { RegisterDigitizationPanel } from './RegisterDigitizationPanel';

interface PhcFieldDeskProps {
  twin: DistrictTwin;
  kpis: DistrictKPIs;
  activePhcId: string;
  onChangePhcId: (phcId: string) => void;
  onRecordDispensing: (
    facilityId: string,
    medicineId: string,
    quantity: number,
  ) => void;
  recentDispensingEvents: DispensingEvent[];
  approvalQueue: ApprovalRecommendation[];
  onTransitionRecommendation: (
    recommendationId: string,
    targetStatus: ApprovalStatus,
  ) => void;
  onCommitOcrRecords: (records: CommittedOcrBatch[]) => void;
  committedCountForDistrict: number;
  language: LanguageCode;
  onSwitchToDistrictOfficer: () => void;
}

export const PhcFieldDesk: React.FC<PhcFieldDeskProps> = ({
  twin,
  kpis,
  activePhcId,
  onChangePhcId,
  onRecordDispensing,
  recentDispensingEvents,
  approvalQueue,
  onTransitionRecommendation,
  onCommitOcrRecords,
  committedCountForDistrict,
  language,
  onSwitchToDistrictOfficer,
}) => {
  const { localizeMedById } = useLanguage();
  const phcFacilities = useMemo(
    () => twin.facilities.filter((f) => f.type === 'PHC'),
    [twin.facilities],
  );
  const stateEntry = findStateOrUtByDistrict(twin.district);
  const summaries = useMemo(
    () => computeFacilitySummaries(twin, kpis),
    [twin, kpis],
  );
  const phcSummary =
    summaries.find((s) => s.facility.facilityId === activePhcId) ??
    summaries.find((s) => s.facility.type === 'PHC')!;

  const phcMedicineLines = useMemo(
    () =>
      kpis.facilityMedicineStatuses
        .filter((s) => s.facilityId === phcSummary.facility.facilityId)
        .sort((a, b) => a.coverageDays - b.coverageDays),
    [kpis.facilityMedicineStatuses, phcSummary.facility.facilityId],
  );

  const [selectedMedicineId, setSelectedMedicineId] = useState<string>(
    phcMedicineLines[0]?.medicineId ?? 'MED-01',
  );
  const [dispenseQty, setDispenseQty] = useState<number>(5);
  const [dispenseFeedback, setDispenseFeedback] = useState<string | null>(null);

  const activeLine =
    phcMedicineLines.find((l) => l.medicineId === selectedMedicineId) ??
    phcMedicineLines[0];

  const incomingTransfers = approvalQueue.filter(
    (q) =>
      q.district === twin.district &&
      q.destinationFacilityId === phcSummary.facility.facilityId &&
      q.status !== 'Rejected',
  );

  const phcRecentDispensing = recentDispensingEvents
    .filter(
      (e) =>
        e.district === twin.district &&
        e.facilityId === phcSummary.facility.facilityId,
    )
    .slice(0, 8);

  const handleDispenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLine || dispenseQty <= 0) return;
    const actualQty = Math.min(dispenseQty, activeLine.usableStock);
    if (actualQty <= 0) {
      setDispenseFeedback(
        `Zero usable stock remaining for ${activeLine.medicineName} at ${phcSummary.facility.facilityId}.`,
      );
      return;
    }
    onRecordDispensing(
      phcSummary.facility.facilityId,
      activeLine.medicineId,
      actualQty,
    );
    setDispenseFeedback(
      `Recorded patient dispensing of ${actualQty} unit(s) of ${activeLine.medicineName} at ${phcSummary.facility.facilityId}. District risk recalculated immediately.`,
    );
  };

  const riskStyle = RISK_TIER_STYLES[phcSummary.riskTier];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            {t(language, 'rolePhcPharmacist')} · {stateEntry.governanceProfile.phcCustodian}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
            {t(language, 'phcFieldDeskTitle')} — {phcSummary.facility.facilityId} (
            {phcSummary.facility.name})
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {twin.district} · Sim Date {twin.simDate} · Block {phcSummary.facility.block}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label
            htmlFor="phc-desk-selector"
            className="font-semibold uppercase tracking-wider text-slate-500"
          >
            Active PHC
          </label>
          <select
            id="phc-desk-selector"
            value={phcSummary.facility.facilityId}
            onChange={(e) => onChangePhcId(e.target.value)}
            className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
          >
            {phcFacilities.map((f) => (
              <option key={f.facilityId} value={f.facilityId}>
                {f.facilityId} — {f.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onSwitchToDistrictOfficer}
            className="rounded border border-[#0F766E] bg-white px-3 py-1.5 font-semibold text-[#0F766E] hover:bg-[#F0FDFA]"
          >
            Switch to District Officer
          </button>
        </div>
      </div>

      {/* PHC Status Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            PHC Risk Status
          </div>
          <div className="mt-2">
            <span
              className={`inline-block rounded border px-2.5 py-1 text-sm font-bold ${riskStyle.badgeClasses}`}
            >
              {riskStyle.label} ({phcSummary.minCoverageDays}d min)
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Driving SKU: {phcSummary.minCoverageMedicineName}
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            PHC Usable vs Reserved
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#0F172A]">
            {phcSummary.usableUnits.toLocaleString()} usable
          </div>
          <div className="mt-1 text-xs tabular-nums text-slate-500">
            {phcSummary.reservedUnits.toLocaleString()} reserved · {phcSummary.acuteLinesCount} critical SKUs
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Cold-Chain &amp; Access
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold ${
                phcSummary.facility.hasColdChain
                  ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                  : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
              }`}
            >
              <Snowflake className="h-3.5 w-3.5" />
              {phcSummary.facility.hasColdChain ? 'ILR Active' : 'No Cold Chain'}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold ${
                phcSummary.facility.roadRestricted
                  ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                  : 'border-slate-200 bg-[#F8FAFC] text-slate-700'
              }`}
            >
              <Truck className="h-3.5 w-3.5" />
              {phcSummary.facility.roadRestricted ? 'Road Restricted' : 'All-Weather'}
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Feeder Hub: {phcSummary.parentFacilityId} ({phcSummary.facility.distanceFromWarehouseKm} km)
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Incoming Dispatched Transfers
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#0F766E]">
            {incomingTransfers.filter((t) => t.status === 'Dispatched').length} in transit
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {incomingTransfers.length} total queued/active transfers
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* (a) Real-Time Patient Dispensing */}
        <section className="rounded border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <Pill className="h-4 w-4 text-[#0F766E]" />
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                1. Record Patient Dispensing (Live FEFO Decrement)
              </h2>
              <p className="text-xs text-slate-500">
                Immediately decrements usable PHC stock and recalculates district stockout radar.
              </p>
            </div>
          </div>

          <form onSubmit={handleDispenseSubmit} className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="phc-dispense-med"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
              >
                Medicine Stocked at {phcSummary.facility.facilityId}
              </label>
              <select
                id="phc-dispense-med"
                value={activeLine?.medicineId ?? ''}
                onChange={(e) => setSelectedMedicineId(e.target.value)}
                className="w-full rounded border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              >
                {phcMedicineLines.map((line) => (
                  <option key={line.medicineId} value={line.medicineId}>
                    {localizeMedById(line.medicineId, line.medicineName).name} ({line.medicineId}) — {line.usableStock} usable ({line.coverageDays}d cover)
                  </option>
                ))}
              </select>
            </div>

            {activeLine && (
              <div className="grid grid-cols-3 gap-2 rounded border border-slate-200 bg-[#F8FAFC] p-2.5 text-xs">
                <div>
                  <div className="text-[10px] text-slate-500">Usable Now</div>
                  <div className="font-bold tabular-nums text-[#0F172A]">
                    {activeLine.usableStock}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Daily Burn</div>
                  <div className="font-bold tabular-nums text-[#0F172A]">
                    {activeLine.dailyConsumption}/day
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Coverage</div>
                  <div className="font-bold tabular-nums text-[#0F766E]">
                    {activeLine.coverageDays} days
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-end gap-3">
              <div className="flex-1">
                <label
                  htmlFor="phc-dispense-qty"
                  className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                >
                  Quantity Dispensed
                </label>
                <input
                  id="phc-dispense-qty"
                  type="number"
                  min={1}
                  max={Math.max(1, activeLine?.usableStock ?? 100)}
                  value={dispenseQty}
                  onChange={(e) => setDispenseQty(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold tabular-nums text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={!activeLine || activeLine.usableStock <= 0}
                className="inline-flex items-center gap-1.5 rounded border border-[#0F766E] bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-50"
              >
                <Activity className="h-3.5 w-3.5" />
                <span>{t(language, 'btnRecordDispensing')}</span>
              </button>
            </div>

            {dispenseFeedback && (
              <div
                role="status"
                className="flex items-center gap-2 rounded border border-[#BBF7D0] bg-[#F0FDF4] p-2.5 text-xs font-semibold text-[#15803D]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{dispenseFeedback}</span>
              </div>
            )}
          </form>

          {phcRecentDispensing.length > 0 && (
            <div className="mt-4 border-t border-slate-100 pt-3">
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Recent Dispensing Events ({phcSummary.facility.facilityId})
              </div>
              <div className="space-y-1 text-xs">
                {phcRecentDispensing.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between rounded bg-[#F8FAFC] px-2.5 py-1.5"
                  >
                    <span className="font-medium text-[#0F172A]">
                      {ev.medicineId} · -{ev.quantity} units ({ev.source})
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {ev.timestamp}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* (b) Confirm Receipt of Dispatched Transfers */}
        <section className="rounded border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <PackageCheck className="h-4 w-4 text-[#0F766E]" />
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                2. Incoming Transfer Receipt ({phcSummary.facility.facilityId})
              </h2>
              <p className="text-xs text-slate-500">
                Confirm receipt of Dispatched transfers from District Warehouse or CHCs to credit local PHC stock.
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {incomingTransfers.length === 0 ? (
              <div className="flex items-center gap-2 rounded border border-dashed border-slate-300 bg-[#F8FAFC] p-4 text-xs text-slate-500">
                <AlertTriangle className="h-4 w-4 shrink-0 text-slate-400" />
                <span>
                  No incoming transfers queued for {phcSummary.facility.facilityId}. Queue and dispatch a transfer in Redistribution Optimizer (ROP) to test receipt here.
                </span>
              </div>
            ) : (
              incomingTransfers.map((trf) => (
                <div
                  key={trf.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-200 bg-[#F8FAFC] p-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-1.5 font-bold text-[#0F172A]">
                      <span className="font-mono">{trf.id}</span>
                      <span>·</span>
                      <span>{trf.originFacilityId}</span>
                      <ArrowRight className="h-3 w-3 text-[#0F766E]" />
                      <span>{trf.destinationFacilityId}</span>
                    </div>
                    <div className="mt-0.5 text-slate-700">
                      <strong>{trf.medicineName}</strong> · {trf.quantity} {trf.unit} · Batch{' '}
                      <span className="font-mono">{trf.batchNumber}</span>
                    </div>
                  </div>

                  {trf.status === 'Dispatched' ? (
                    <button
                      type="button"
                      onClick={() =>
                        onTransitionRecommendation(trf.id, 'Received')
                      }
                      className="inline-flex items-center gap-1.5 rounded border border-[#15803D] bg-[#15803D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <PackageCheck className="h-3.5 w-3.5" />
                      <span>{t(language, 'btnConfirmReceipt')}</span>
                    </button>
                  ) : (
                    <span className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600">
                      Status: {trf.status}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* (c) Gemini + MedGemma Register OCR directly into this PHC */}
      <RegisterDigitizationPanel
        twin={twin}
        onCommitRecords={onCommitOcrRecords}
        committedCountForDistrict={committedCountForDistrict}
        lockedFacilityId={phcSummary.facility.facilityId}
      />
    </div>
  );
};
