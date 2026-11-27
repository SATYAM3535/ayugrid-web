import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  FileSpreadsheet,
  Filter,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  CommittedOcrBatch,
  DataFeedSource,
  DispensingEvent,
  DistrictKPIs,
  DistrictTwin,
  OpdVarianceStatus,
  computeOpdVarianceReport,
} from '../data/districtTwin';
import {
  AuditActionType,
  AuditLogEntry,
  computeTotalPhysicalUnits,
} from '../engine/approvalWorkflow';
import { SignedInOfficer } from '../engine/authGovernance';
import {
  BackendHealthStatus,
  fetchBackendHealth,
} from '../services/geminiClient';
import { useLanguage } from '../i18n/LanguageContext';
import { DATA_SOURCE_STYLES } from '../utils/riskStyles';
import { RegisterDigitizationPanel } from './RegisterDigitizationPanel';

interface DataFeedsAuditProps {
  twin: DistrictTwin;
  kpis: DistrictKPIs;
  committedRecords: CommittedOcrBatch[];
  onCommitOcrRecords: (records: CommittedOcrBatch[]) => void;
  auditLog: AuditLogEntry[];
  dispensingEvents: DispensingEvent[];
  currentOfficer: SignedInOfficer;
}

interface ParsedCsvRow {
  rowNum: number;
  facilityId: string;
  medicineId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  reservedQuantity: number;
  source: DataFeedSource;
  valid: boolean;
  reason: string;
}

const ALL_SOURCES: DataFeedSource[] = [
  'e-Aushadhi Sync',
  'DVMS Feed',
  'Register OCR',
  'AyuGrid Transfer',
];

const ACTION_BADGE_STYLES: Record<AuditActionType, string> = {
  QUEUED: 'border-slate-300 bg-slate-50 text-[#0F172A]',
  APPROVED_RESERVED: 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]',
  REJECTED: 'border-slate-300 bg-slate-100 text-slate-600',
  DISPATCHED: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
  RECEIVED_CONFIRMED: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]',
  DUPLICATE_BLOCKED: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
};

const VARIANCE_BADGE_STYLES: Record<OpdVarianceStatus, string> = {
  Normal: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]',
  'Elevated Variance': 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
  'Audit Review Flag': 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
};

export const DataFeedsAudit: React.FC<DataFeedsAuditProps> = ({
  twin,
  kpis,
  committedRecords,
  onCommitOcrRecords,
  auditLog,
  dispensingEvents,
  currentOfficer,
}) => {
  const { t, localizeMedById } = useLanguage();
  const [actionFilter, setActionFilter] = useState<'ALL' | AuditActionType>(
    'ALL',
  );
  const [auditSearch, setAuditSearch] = useState<string>('');
  const [lastExportName, setLastExportName] = useState<string | null>(null);
  const [health, setHealth] = useState<BackendHealthStatus | null>(null);
  const [healthLoading, setHealthLoading] = useState<boolean>(false);
  const [csvRawText, setCsvRawText] = useState<string>('');
  const [csvCommittedBanner, setCsvCommittedBanner] = useState<string | null>(
    null,
  );

  const loadHealth = async () => {
    setHealthLoading(true);
    try {
      const h = await fetchBackendHealth();
      setHealth(h);
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    void loadHealth();
  }, []);

  const facilityIdSet = useMemo(
    () => new Set(twin.facilities.map((f) => f.facilityId)),
    [twin.facilities],
  );
  const medicineMap = useMemo(
    () => new Map(twin.medicines.map((m) => [m.medicineId, m])),
    [twin.medicines],
  );

  const parsedCsvRows: ParsedCsvRow[] = useMemo(() => {
    const trimmed = csvRawText.trim();
    if (!trimmed) return [];
    const lines = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) return [];

    const startIdx = lines[0].toLowerCase().includes('facilityid') ? 1 : 0;
    const rows: ParsedCsvRow[] = [];

    for (let i = startIdx; i < lines.length; i += 1) {
      const cols = lines[i].split(',').map((c) => c.trim());
      const facilityId = (cols[0] ?? '').toUpperCase();
      const medicineId = (cols[1] ?? '').toUpperCase();
      const batchNumber = cols[2] ?? '';
      const expiryDate = cols[3] ?? '';
      const quantity = Number(cols[4] ?? '0');
      const reservedQuantity = Math.max(0, Number(cols[5] ?? '0') || 0);
      const rawSource = cols[6] ?? 'e-Aushadhi Sync';
      const source: DataFeedSource =
        rawSource === 'DVMS Feed'
          ? 'DVMS Feed'
          : rawSource === 'Register OCR'
            ? 'Register OCR'
            : 'e-Aushadhi Sync';

      let valid = true;
      let reason = 'Valid non-expired snapshot batch';

      if (!facilityIdSet.has(facilityId)) {
        valid = false;
        reason = `Unknown facilityId '${facilityId}'`;
      } else if (!medicineMap.has(medicineId)) {
        valid = false;
        reason = `Unknown EDL medicineId '${medicineId}'`;
      } else if (!batchNumber) {
        valid = false;
        reason = 'Missing batchNumber';
      } else if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
        valid = false;
        reason = 'Expiry must be YYYY-MM-DD';
      } else if (expiryDate <= twin.simDate) {
        valid = false;
        reason = `Expired on/before ${twin.simDate} (excluded)`;
      } else if (!Number.isFinite(quantity) || quantity <= 0) {
        valid = false;
        reason = 'Quantity must be > 0';
      } else if (reservedQuantity >= quantity) {
        valid = false;
        reason = 'Reserved quantity must be < quantity';
      }

      rows.push({
        rowNum: i + 1,
        facilityId,
        medicineId,
        batchNumber,
        expiryDate,
        quantity: Number.isFinite(quantity) ? Math.round(quantity) : 0,
        reservedQuantity: Math.round(reservedQuantity),
        source,
        valid,
        reason,
      });
    }

    return rows;
  }, [csvRawText, facilityIdSet, medicineMap, twin.simDate]);

  const validCsvRows = parsedCsvRows.filter((r) => r.valid);

  const handleDownloadCsvTemplate = () => {
    const csv = [
      'facilityId,medicineId,batchNumber,expiryDate,quantity,reservedQuantity,source',
      `PHC-04,MED-01,${twin.stateCode}-CSV-801,2027-08-15,120,0,e-Aushadhi Sync`,
      `PHC-07,MED-03,${twin.stateCode}-CSV-802,2027-06-30,240,0,DVMS Feed`,
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ayugrid-snapshot-template-${twin.stateCode.toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleLoadSampleCsv = () => {
    setCsvCommittedBanner(null);
    setCsvRawText(
      [
        'facilityId,medicineId,batchNumber,expiryDate,quantity,reservedQuantity,source',
        `PHC-04,MED-01,${twin.stateCode}-CSV-901,2027-09-20,140,0,e-Aushadhi Sync`,
        `PHC-07,MED-03,${twin.stateCode}-CSV-902,2027-07-10,210,10,DVMS Feed`,
        `PHC-09,MED-04,${twin.stateCode}-CSV-EXP,2026-10-01,60,0,e-Aushadhi Sync`,
      ].join('\n'),
    );
  };

  const handleCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvCommittedBanner(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvRawText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleCommitCsvRows = () => {
    if (!currentOfficer.permissions.canImportCsv || validCsvRows.length === 0) {
      return;
    }
    const batchesToCommit: CommittedOcrBatch[] = validCsvRows.map((row) => ({
      district: twin.district,
      committedDayOffset: twin.dayOffset,
      officerOverrideNote: `CSV Snapshot (${currentOfficer.userId})`,
      batch: {
        batchNumber: row.batchNumber,
        facilityId: row.facilityId,
        medicineId: row.medicineId,
        quantity: row.quantity,
        reservedQuantity: row.reservedQuantity,
        expiryDate: row.expiryDate,
        dailyConsumption: 10,
        history14d: Array(14).fill(10),
        lastUpdated: `${twin.simDate}T09:15:00+05:30`,
        source: row.source,
      },
    }));
    onCommitOcrRecords(batchesToCommit);
    const totalUnits = validCsvRows.reduce((sum, r) => sum + r.quantity, 0);
    setCsvCommittedBanner(
      `Committed ${validCsvRows.length} CSV batch(es) totaling ${totalUnits.toLocaleString()} units into ${twin.district} live inventory (signed by ${currentOfficer.userId}).`,
    );
    setCsvRawText('');
  };

  const countsBySource = ALL_SOURCES.map((source) => {
    const matching = kpis.evaluatedBatches.filter(
      (b) => b.batch.source === source,
    );
    return {
      source,
      batchCount: matching.length,
      usableUnits: matching.reduce((sum, b) => sum + b.usableQuantity, 0),
    };
  });

  const districtCommitted = committedRecords.filter(
    (c) => c.district === twin.district,
  );
  const totalPhysicalUnits = computeTotalPhysicalUnits(twin);

  const opdVarianceRows = useMemo(
    () => computeOpdVarianceReport(twin, kpis, dispensingEvents),
    [twin, kpis, dispensingEvents],
  );

  const varianceSummary = useMemo(() => {
    const flagged = opdVarianceRows.filter(
      (r) => r.status === 'Audit Review Flag',
    ).length;
    const elevated = opdVarianceRows.filter(
      (r) => r.status === 'Elevated Variance',
    ).length;
    return { flagged, elevated, normal: opdVarianceRows.length - flagged - elevated };
  }, [opdVarianceRows]);

  const districtAuditEntries = useMemo(
    () => auditLog.filter((entry) => entry.district === twin.district),
    [auditLog, twin.district],
  );

  const filteredAuditEntries = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return districtAuditEntries.filter((entry) => {
      if (actionFilter !== 'ALL' && entry.action !== actionFilter) return false;
      if (q) {
        const hit =
          entry.transferId.toLowerCase().includes(q) ||
          entry.recommendationId.toLowerCase().includes(q) ||
          entry.medicineName.toLowerCase().includes(q) ||
          entry.batchNumber.toLowerCase().includes(q) ||
          entry.originFacilityId.toLowerCase().includes(q) ||
          entry.destinationFacilityId.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [districtAuditEntries, actionFilter, auditSearch]);

  const handleExportAuditJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      persistenceMode: t('localPersistenceBadge'),
      district: twin.district,
      stateCode: twin.stateCode,
      simDate: twin.simDate,
      dayOffset: twin.dayOffset,
      stockSummary: {
        totalPhysicalUnits,
        totalUsableUnits: kpis.totalUsableUnits,
        totalReservedUnits: kpis.totalReservedUnits,
        expiredUnitsExcluded: kpis.expiredUnitsExcluded,
      },
      opdVarianceReport: opdVarianceRows,
      dispensingEventsCount: dispensingEvents.filter(
        (d) => d.district === twin.district,
      ).length,
      committedOcrCount: districtCommitted.length,
      auditLog: districtAuditEntries,
    };

    const filename = `ayugrid-audit-${twin.stateCode.toLowerCase()}-${twin.simDate}.json`;
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setLastExportName(filename);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            {t('dfaTitle')}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
            {twin.district} — {t('dfaHeading')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track batch ingestion across e-Aushadhi, DVMS, AyuGrid transfers, verified Register OCR commits, OPD consumption variance, and simulated approval state transitions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700">
            {t('localPersistenceBadge')}
          </span>

          <button
            type="button"
            onClick={handleExportAuditJson}
            className="inline-flex items-center gap-1.5 rounded border border-[#0F766E] bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#115E59]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t('exportAuditJsonBtn')}</span>
          </button>

          <div className="rounded border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-xs">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#15803D]">
              Total Physical District Stock
            </div>
            <div className="mt-0.5 font-bold tabular-nums text-[#0F172A]">
              {totalPhysicalUnits.toLocaleString()} units (Usable{' '}
              {kpis.totalUsableUnits.toLocaleString()} + Reserved{' '}
              {kpis.totalReservedUnits.toLocaleString()} + Exp.{' '}
              {kpis.expiredUnitsExcluded.toLocaleString()})
            </div>
          </div>
        </div>
      </div>

      {lastExportName && (
        <div
          role="status"
          className="rounded border border-[#99F6E4] bg-[#F0FDFA] px-3 py-2 text-xs font-semibold text-[#0F766E]"
        >
          Exported audit bundle JSON: <span className="font-mono">{lastExportName}</span> (
          {districtAuditEntries.length} audit events, {opdVarianceRows.length} facility OPD variance rows)
        </div>
      )}

      {/* Live Engine & API Readiness Bar */}
      <section
        aria-label="Live Engine and API Readiness"
        className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-200 bg-white px-4 py-3 text-xs"
      >
        <div className="flex items-center gap-2 font-bold text-[#0F172A]">
          <Cpu className="h-4 w-4 text-[#0F766E]" />
          <span>Backend Engine &amp; API Readiness</span>
          <span
            className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
              health?.reachable
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
            }`}
          >
            {health?.reachable ? 'FASTAPI CONNECTED' : 'BROWSER FALLBACK'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
              health?.ortools
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                : 'border-slate-300 bg-[#F8FAFC] text-slate-600'
            }`}
          >
            OR-Tools: {health?.ortools ? 'LIVE' : 'FALLBACK'}
          </span>
          <span
            className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
              health?.gemini_live
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
            }`}
          >
            Gemini Vision/Copilot: {health?.gemini_live ? 'LIVE' : 'FALLBACK'}
          </span>
          <span
            className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
              health?.medgemma_live
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
            }`}
          >
            MedGemma EDL: {health?.medgemma_live ? 'LIVE' : 'CATALOG FALLBACK'}
          </span>
          <span
            className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
              health?.google_gis_live
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
            }`}
          >
            Google GIS Routes: {health?.google_gis_live ? 'LIVE' : 'ESTIMATE'}
          </span>
          <button
            type="button"
            onClick={() => void loadHealth()}
            disabled={healthLoading}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-100"
          >
            <RefreshCw className={`h-3 w-3 ${healthLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </section>

      {/* Feed Channel Summary */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {countsBySource.map((item) => (
          <div
            key={item.source}
            className="rounded border border-slate-200 bg-white p-4"
          >
            <div className="flex items-center justify-between">
              <span
                className={`rounded border px-2 py-0.5 text-[11px] font-bold ${
                  DATA_SOURCE_STYLES[item.source]
                }`}
              >
                {item.source}
              </span>
              <Database className="h-4 w-4 text-slate-400" />
            </div>
            <div className="mt-3 text-2xl font-bold tabular-nums text-[#0F172A]">
              {item.batchCount} batches
            </div>
            <div className="mt-1 text-xs tabular-nums text-slate-500">
              {item.usableUnits.toLocaleString()} usable units active
            </div>
          </div>
        ))}
      </section>

      {/* OPD Footfall vs. Consumption Variance Check */}
      <section
        aria-label="OPD Footfall vs Consumption Variance"
        className="rounded border border-slate-200 bg-white"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#0F766E]" />
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                {t('opdVarianceTitle')} ({opdVarianceRows.length} clinical facilities)
              </h2>
              <p className="text-xs text-slate-500">
                Objective audit heuristic comparing daily OPD patient footfall against baseline burn plus live PHC dispensing. Review flags never auto-block validated outbreak surges.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold tabular-nums">
            <span className="rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 text-[#15803D]">
              Normal: {varianceSummary.normal}
            </span>
            <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-[#B45309]">
              Elevated: {varianceSummary.elevated}
            </span>
            <span className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[#B91C1C]">
              Review Flag: {varianceSummary.flagged}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Facility</th>
                <th className="px-3 py-2.5">Tier</th>
                <th className="px-3 py-2.5 text-right">Daily OPD Footfall</th>
                <th className="px-3 py-2.5 text-right">Expected Units (OPD)</th>
                <th className="px-3 py-2.5 text-right">Baseline Burn /d</th>
                <th className="px-3 py-2.5 text-right">Live Dispensed</th>
                <th className="px-3 py-2.5 text-right">Observed Total</th>
                <th className="px-3 py-2.5 text-right">Variance %</th>
                <th className="px-3 py-2.5">Audit Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {opdVarianceRows.map((row) => (
                <tr key={row.facilityId} className="hover:bg-slate-50">
                  <td className="px-3 py-2">
                    <div className="font-mono text-[11px] font-bold text-[#0F172A]">
                      {row.facilityId}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {row.facilityName}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-[11px] font-medium text-slate-600">
                    {row.facilityType}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-[#0F172A]">
                    {row.dailyOpdFootfall}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                    {row.expectedFromOpdUnits.toFixed(1)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                    {row.baselineBurnUnits.toFixed(1)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-[#0F766E]">
                    {row.liveDispensedUnits > 0 ? `+${row.liveDispensedUnits}` : '0'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-[#0F172A]">
                    {row.observedUnits.toFixed(1)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-[#0F172A]">
                    {row.variancePercent >= 0 ? `+${row.variancePercent.toFixed(1)}%` : `${row.variancePercent.toFixed(1)}%`}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-block whitespace-nowrap rounded border px-2 py-0.5 text-[10px] font-bold ${
                        VARIANCE_BADGE_STYLES[row.status]
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Immutable Audit Log */}
      <section
        aria-label="Immutable Operational Audit Log"
        className="rounded border border-slate-200 bg-white"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Immutable Approval &amp; Stock Conservation Audit Log (
                {filteredAuditEntries.length})
              </h2>
              <p className="text-xs text-slate-500">
                {t('simulatedApprovalBanner')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              <select
                aria-label="Filter audit action"
                value={actionFilter}
                onChange={(e) =>
                  setActionFilter(e.target.value as 'ALL' | AuditActionType)
                }
                className="rounded border border-slate-300 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              >
                <option value="ALL">All Actions</option>
                <option value="QUEUED">QUEUED</option>
                <option value="APPROVED_RESERVED">APPROVED_RESERVED</option>
                <option value="REJECTED">REJECTED</option>
                <option value="DISPATCHED">DISPATCHED</option>
                <option value="RECEIVED_CONFIRMED">RECEIVED_CONFIRMED</option>
                <option value="DUPLICATE_BLOCKED">DUPLICATE_BLOCKED</option>
              </select>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Search ID, batch, medicine..."
                aria-label="Search audit log"
                className="w-48 rounded border border-slate-300 bg-[#F8FAFC] py-1.5 pl-8 pr-2.5 text-xs text-[#0F172A] focus:border-[#0F766E] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Event / Sim Time</th>
                <th className="px-3 py-2.5">Actor Role</th>
                <th className="px-3 py-2.5">Action</th>
                <th className="px-3 py-2.5">Rec / Route</th>
                <th className="px-3 py-2.5">Medicine / Batch / Qty</th>
                <th className="px-3 py-2.5">Stock Conservation</th>
                <th className="px-3 py-2.5">Audit Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAuditEntries.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-6 text-center text-slate-500"
                  >
                    No audit events recorded for {twin.district} yet. Queue and transition recommendations in Redistribution Optimizer (ROP).
                  </td>
                </tr>
              ) : (
                filteredAuditEntries.map((entry) => (
                  <tr key={entry.eventId} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5">
                      <div className="font-mono text-[11px] font-semibold text-[#0F172A]">
                        {entry.eventId}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">
                        {entry.simTimestamp}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-700">
                      <div className="font-mono text-[11px] font-bold text-[#0F172A]">
                        {entry.actorUserId ?? 'USR-CMHO-01'}
                      </div>
                      <div className="font-medium">
                        {entry.actorRoleTitle ?? entry.actorRole}
                      </div>
                      {entry.facilityScope && (
                        <div className="text-[10px] text-[#0F766E]">
                          Scope: {entry.facilityScope}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block whitespace-nowrap rounded border px-2 py-0.5 text-[10px] font-bold ${
                          ACTION_BADGE_STYLES[entry.action]
                        }`}
                      >
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-mono text-[11px] font-semibold text-[#0F172A]">
                        {entry.recommendationId}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {entry.originFacilityId} → {entry.destinationFacilityId}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[#0F172A]">
                        {localizeMedById('', entry.medicineName).name} ({entry.quantity})
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {entry.batchNumber}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-block rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 font-mono text-[10px] font-bold text-[#15803D]">
                        {entry.conservationCheck}
                      </span>
                      <div className="mt-0.5 font-mono text-[10px] tabular-nums text-slate-500">
                        {entry.totalPhysicalBefore.toLocaleString()} →{' '}
                        {entry.totalPhysicalAfter.toLocaleString()}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-600">
                      {entry.note}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Real-Time e-Aushadhi / DVDMS CSV Snapshot Importer */}
      <section
        aria-label="e-Aushadhi and DVDMS CSV Snapshot Importer"
        className="rounded border border-slate-200 bg-white"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-[#0F766E]" />
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Real-Time e-Aushadhi / DVDMS CSV Snapshot Importer
              </h2>
              <p className="text-xs text-slate-500">
                Upload or paste daily CSV stock exports (`facilityId,medicineId,batchNumber,expiryDate,quantity,reservedQuantity,source`) with strict expiry and catalog guards.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCsvTemplate}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download CSV Template</span>
            </button>
            <button
              type="button"
              onClick={handleLoadSampleCsv}
              className="inline-flex items-center gap-1 rounded border border-[#0F766E] bg-[#F0FDFA] px-2.5 py-1.5 text-xs font-semibold text-[#0F766E] hover:bg-[#CCFBF1]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Load Sample Snapshot CSV</span>
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-100">
              <Upload className="h-3.5 w-3.5 text-[#0F766E]" />
              <span>Upload CSV File</span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileChange}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        <div className="space-y-3 p-4">
          {!currentOfficer.permissions.canImportCsv && (
            <div className="flex items-center gap-2 rounded border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#B91C1C]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>
                Governance Restriction ({currentOfficer.userId}): CSV Snapshot commits require CMHO / CDMO or Warehouse Controller permissions.
              </span>
            </div>
          )}

          {csvCommittedBanner && (
            <div
              role="status"
              className="flex items-center gap-2 rounded border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-xs font-semibold text-[#15803D]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{csvCommittedBanner}</span>
            </div>
          )}

          <textarea
            rows={3}
            value={csvRawText}
            onChange={(e) => {
              setCsvCommittedBanner(null);
              setCsvRawText(e.target.value);
            }}
            placeholder="facilityId,medicineId,batchNumber,expiryDate,quantity,reservedQuantity,source"
            aria-label="CSV snapshot input"
            className="w-full rounded border border-slate-300 bg-[#F8FAFC] p-2.5 font-mono text-xs text-[#0F172A] focus:border-[#0F766E] focus:bg-white focus:outline-none"
          />

          {parsedCsvRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="font-semibold text-[#0F172A]">
                  Validated Preview: {validCsvRows.length} valid /{' '}
                  {parsedCsvRows.length - validCsvRows.length} excluded
                </div>
                <button
                  type="button"
                  disabled={
                    validCsvRows.length === 0 ||
                    !currentOfficer.permissions.canImportCsv
                  }
                  onClick={handleCommitCsvRows}
                  className="inline-flex items-center gap-1.5 rounded border border-[#0F766E] bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    Commit Valid CSV Rows ({validCsvRows.length}) to Inventory
                  </span>
                </button>
              </div>

              <div className="overflow-x-auto rounded border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Row</th>
                      <th className="px-3 py-2">Facility</th>
                      <th className="px-3 py-2">Medicine</th>
                      <th className="px-3 py-2">Batch / Expiry</th>
                      <th className="px-3 py-2 text-right">Qty / Res</th>
                      <th className="px-3 py-2">Validation Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedCsvRows.map((row) => (
                      <tr key={`${row.rowNum}-${row.batchNumber}`}>
                        <td className="px-3 py-2 font-mono text-slate-500">
                          #{row.rowNum}
                        </td>
                        <td className="px-3 py-2 font-mono font-bold text-[#0F172A]">
                          {row.facilityId}
                        </td>
                        <td className="px-3 py-2 font-mono text-[#0F172A]">
                          {row.medicineId}
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px]">
                          {row.batchNumber} · {row.expiryDate}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {row.quantity} / {row.reservedQuantity}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${
                              row.valid
                                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                                : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                            }`}
                          >
                            {row.valid ? 'VALID' : 'EXCLUDED'} — {row.reason}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Register Digitization Workspace */}
      <RegisterDigitizationPanel
        twin={twin}
        onCommitRecords={onCommitOcrRecords}
        committedCountForDistrict={districtCommitted.length}
      />
    </div>
  );
};
