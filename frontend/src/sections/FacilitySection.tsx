import {PhotoReader} from './PhotoReader';
import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Cpu,
  Download,
  FileSpreadsheet,
  PackagePlus,
  Pill,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  commitMedGemmaStock,
  condemnBatchStock,
  ddcFefoDispense,
  getSampleStockCsvUrl,
  issueAgainstIndent,
  receiveSupplierPo,
  runMedGemmaCheck,
  submitFacilityIndent,
  updateBatchQcStatus,
} from '../api/client';
import { LocaleCode, t } from '../i18n/locales';
import {
  GeoFacility,
  IndentRequestItem,
  MedGemmaCheckResult,

  RoleCode,
  RoleProfile,
  StockBatchItem,
} from '../types/domain';

interface FacilitySectionProps {
  stateName: string;
  districtName: string;
  facilities: GeoFacility[];
  batches: StockBatchItem[];
  indents: IndentRequestItem[];
  medicines: { edl_code: string; name: string; storage_type: string; issue_unit: string }[];
  activeFacilityCode: string;
  role: RoleProfile;
  locale: LocaleCode;
  onDirectLogin: (facilityCode: string, roleCode: RoleCode, officerName?: string) => void;
  onAdjustStock: (batch: StockBatchItem, delta: number, reason: string) => void;
  onUploadStockCsv: (file: File) => void;
  onDataCommitted: () => void;
  uploadReport: {
    filename: string;
    message: string;
    rejected_rows: number;
    duplicate_upload: boolean;
    errors: { row_number: number; reason: string }[];
  } | null;
}

type FacilityDeskTab = 'ledger' | 'po-receipt' | 'ddc' | 'indents' | 'csv-medgemma';

const STATUS_PILL: Record<string, string> = {
  NORMAL: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  LOW: 'border-amber-300 bg-amber-50 text-amber-800',
  CRITICAL: 'border-rose-300 bg-rose-50 text-rose-800',
  QUARANTINE: 'border-amber-400 bg-amber-100 text-amber-900',
  EXPIRED: 'border-rose-400 bg-rose-100 text-rose-900',
};

export const FacilitySection: React.FC<FacilitySectionProps> = ({
  stateName,
  districtName,
  facilities,
  batches,
  indents,
  medicines,
  activeFacilityCode,
  role,
  locale,
  onDirectLogin,
  onAdjustStock,
  onUploadStockCsv,
  onDataCommitted,
  uploadReport,
}) => {
  const [deskTab, setDeskTab] = useState<FacilityDeskTab>('ledger');
  const [loginFac, setLoginFac] = useState<string>(activeFacilityCode);

  const [officerName, setOfficerName] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [deskFeedback, setDeskFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // PO Receipt state
  const [poNo, setPoNo] = useState('PO-2026-8841');
  const [supplierName, setSupplierName] = useState('Karnataka State Medical Supplies Corp.');
  const [poFac, setPoFac] = useState('WH-01');
  const [poEdl, setPoEdl] = useState('EDL-001');
  const [poBatch, setPoBatch] = useState('KA-PO-2701');
  const [poMfg, setPoMfg] = useState('2026-10-01');
  const [poExp, setPoExp] = useState('2028-03-31');
  const [poQty, setPoQty] = useState(500);
  const [poQc, setPoQc] = useState<'QUARANTINE' | 'RELEASED'>('QUARANTINE');

  // DDC Patient Dispensing state
  const [ddcFac, setDdcFac] = useState('PHC-01');
  const [ddcEdl, setDdcEdl] = useState('EDL-001');
  const [ddcToken, setDdcToken] = useState('OPD-2026-409');
  const [ddcQty, setDdcQty] = useState(20);

  // Online Indent state
  const [indentFac, setIndentFac] = useState('PHC-01');
  const [indentEdl, setIndentEdl] = useState('EDL-001');
  const [indentUnits, setIndentUnits] = useState(200);
  const [indentPriority, setIndentPriority] = useState('URGENT');

  // MedGemma EDL Check state
  const [reading,setReading]=useState(false);
  const [notice,setNotice]=useState('');
  const [rawEntry, setRawEntry] = useState('Tab PCM 500mg');
  const [medGemmaRes, setMedGemmaRes] = useState<MedGemmaCheckResult | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [commitEdl, setCommitEdl] = useState('EDL-001');
  const [commitBatch, setCommitBatch] = useState('REG-2027-01');
  const [commitExpiry, setCommitExpiry] = useState('2027-08-30');
  const [commitUnits, setCommitUnits] = useState(120);
  const [commitBurn, setCommitBurn] = useState(15);

  const filteredBatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return batches.filter((b) => {
      if (activeFacilityCode !== 'ALL' && b.facility_code !== activeFacilityCode) return false;
      if (!q) return true;
      return (
        b.facility_code.toLowerCase().includes(q) ||
        b.edl_code.toLowerCase().includes(q) ||
        b.medicine_name.toLowerCase().includes(q) ||
        b.batch_no.toLowerCase().includes(q)
      );
    });
  }, [batches, activeFacilityCode, search]);

  const safeAction = async (fn: () => Promise<string>) => {
    try {
      const msg = await fn();
      setDeskFeedback({ kind: 'ok', text: msg });
      onDataCommitted();
    } catch (err) {
      setDeskFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Action failed' });
    }
  };

  const handlePoReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    void safeAction(async () => {
      const res = await receiveSupplierPo({
        state: stateName,
        district: districtName,
        facility_code: poFac,
        po_no: poNo,
        supplier_name: supplierName,
        edl_code: poEdl,
        batch_no: poBatch,
        mfg_date: poMfg,
        expiry_date: poExp,
        units: poQty,
        daily_burn_rate: 25,
        qc_status: poQc,
        qc_lab_ref: poQc === 'QUARANTINE' ? 'QC-SAMPLE-LIFTED' : 'QC-PASS-2026',
        actor_id: role.userId,
        actor_role: role.roleTitle,
      });
      return `PO ${res.po_no}: Received ${poQty} units of batch ${res.batch_no} at ${poFac} (${res.qc_status}).`;
    });
  };

  const handleDdcDispense = (e: React.FormEvent) => {
    e.preventDefault();
    const targetFac = activeFacilityCode === 'ALL' ? ddcFac : activeFacilityCode;
    void safeAction(async () => {
      const res = await ddcFefoDispense({
        state: stateName,
        district: districtName,
        facility_code: targetFac,
        edl_code: ddcEdl,
        quantity: ddcQty,
        opd_token: ddcToken,
        actor_id: role.userId,
        actor_role: role.roleTitle,
      });
      return `DDC Voucher ${res.ddc_voucher}: Issued ${ddcQty} units FEFO (${res.batches_used.join(', ')}).`;
    });
  };

  const handleSubmitIndent = () => {
    const targetFac = activeFacilityCode === 'ALL' ? indentFac : activeFacilityCode;
    void safeAction(async () => {
      const res = await submitFacilityIndent({
        state: stateName,
        district: districtName,
        facility_code: targetFac,
        edl_code: indentEdl,
        requested_units: indentUnits,
        priority: indentPriority,
        remarks: 'Online facility requisition',
        requested_by: role.userId,
      });
      return `Submitted Online Indent ${res.indent_code} for ${targetFac} (${indentUnits} units of ${indentEdl}).`;
    });
  };

  const handleIssueIndent = (ind: IndentRequestItem) => {
    void safeAction(async () => {
      const res = await issueAgainstIndent(ind.id, {
        donor_facility_code: 'WH-01',
        actor_id: role.userId,
        actor_role: role.roleTitle,
      });
      return `Issued ${res.issued_units} units from WH-01 against ${ind.indent_code} (Challan: ${res.challan_no}).`;
    });
  };

  const handleQcToggle = (b: StockBatchItem, nextStatus: 'RELEASED' | 'QUARANTINE') => {
    void safeAction(async () => {
      await updateBatchQcStatus({
        batch_id: b.id,
        qc_status: nextStatus,
        qc_lab_ref: nextStatus === 'QUARANTINE' ? 'QC-HOLD-2026' : 'QC-PASS-2026',
        actor_id: role.userId,
        actor_role: role.roleTitle,
      });
      return `Batch ${b.batch_no} QC status set to ${nextStatus}.`;
    });
  };

  const handleCondemn = (b: StockBatchItem) => {
    void safeAction(async () => {
      const res = await condemnBatchStock({
        batch_id: b.id,
        reason: b.status === 'EXPIRED' ? 'Expired shelf life write-off' : 'QC fail condemnation',
        actor_id: role.userId,
        actor_role: role.roleTitle,
      });
      return `Formally condemned batch ${b.batch_no} under Condemnation Voucher ${res.condemn_voucher}.`;
    });
  };

  const handleRunMedGemma = async () => {
    setIsChecking(true);setNotice('');setMedGemmaRes(null);
    try {
      const res = await runMedGemmaCheck(rawEntry);
      setMedGemmaRes(res);
      setCommitEdl(res.standardized_edl_code||'');
    } catch {setNotice('Check failed. Verify your staff session and connection.');
    } finally {
      setIsChecking(false);
    }
  };

  const handleConfirmCommit = () => {
    if (!medGemmaRes || activeFacilityCode==='ALL') return;
    setMedGemmaRes(null);
    const targetFac = activeFacilityCode === 'ALL' ? (facilities[0]?.code ?? 'WH-01') : activeFacilityCode;
    void safeAction(async () => {
      await commitMedGemmaStock({
        state: stateName,
        district: districtName,
        facility_code: targetFac,
        edl_code: commitEdl,
        batch_no: commitBatch,
        expiry_date: commitExpiry,
        usable_units: commitUnits,
        daily_burn_rate: commitBurn,
        verification_source: medGemmaRes.verification_source,
        actor_id: role.userId,
        actor_role: role.roleTitle,
      });
      return `Confirmed & saved ${commitUnits} units of ${commitEdl} (${commitBatch}) at ${targetFac}.`;
    });
  };

  const deskTabs: { id: FacilityDeskTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'ledger', label: `Stock Ledger & QC (${filteredBatches.length})`, icon: ClipboardList },
    { id: 'po-receipt', label: 'Supplier PO Receipt', icon: PackagePlus },
    { id: 'ddc', label: 'DDC FEFO Counter', icon: Pill },
    { id: 'indents', label: `Online Indents & Issue (${indents.length})`, icon: ShieldAlert },
    { id: 'csv-medgemma', label: 'Photo OCR · MedGemma · CSV', icon: FileSpreadsheet },
  ];

  return (
    <div className="space-y-4">
      {/* Direct Facility & Role Login Bar */}
      <section className="rounded border border-slate-300 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[#0F766E]" />
            <div>
              <h2 className="text-sm font-bold text-[#0F2942]">
                Facility register ({districtName}, {stateName})
              </h2>
              <p className="text-xs text-slate-600">
                Review stock, quality checks, dispensing and requests.
              </p>
            </div>
          </div>
          <span className="rounded border border-teal-300 bg-teal-50 px-2.5 py-1 font-mono text-xs font-bold text-[#0F766E]">
            Scope: {activeFacilityCode} · {role.roleTitle}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-4">
          <select
            aria-label="Facility for sign-in"
            value={loginFac}
            onChange={(e) => setLoginFac(e.target.value)}
            className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-semibold"
          >
            <option value="ALL">ALL — District-Wide (CMHO)</option>
            {facilities.map((f) => (
              <option key={f.code} value={f.code}>
                {f.code} — {f.name} ({f.facility_type})
              </option>
            ))}
          </select>

          <input
            type="text"
            aria-label="Officer name"
            value={officerName}
            onChange={(e) => setOfficerName(e.target.value)}
            placeholder="Officer name (optional)"
            className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
          />

          <button
            type="button"
            disabled={role.roleTitle==="Visitor"} onClick={() => onDirectLogin(loginFac, role.userId, officerName)}
            className="rounded border border-[#0F2942] bg-[#0F2942] px-3 py-1.5 font-bold text-white hover:bg-[#1E3A5F]"
          >
            Apply facility filter
          </button>
        </div>
      </section>

      {/* DVDMS Operational Sub-Desk Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {deskTabs.map((tab) => {
          const Icon = tab.icon;
          const active = deskTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              disabled={reading || isChecking} onClick={() => setDeskTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold ${
                active
                  ? 'border-[#0F766E] bg-[#0F766E] text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {deskFeedback && (
        <div
          className={`flex items-center justify-between rounded border px-4 py-2 text-xs font-semibold ${
            deskFeedback.kind === 'err'
              ? 'border-rose-300 bg-rose-50 text-rose-900'
              : 'border-emerald-300 bg-emerald-50 text-emerald-900'
          }`}
        >
          <span>{deskFeedback.text}</span>
          <button type="button" onClick={() => setDeskFeedback(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* SUB-DESK 1: Stock Ledger, QC Quarantine & Condemnation */}
      {deskTab === 'ledger' && (
        <section className="rounded border border-slate-300 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F2942]">
                {t(locale, 'ledgerTitle')} ({filteredBatches.length})
              </h3>
              <p className="text-xs text-slate-600">{t(locale, 'ledgerHint')}</p>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                aria-label="Search stock ledger"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search facility, drug, batch..."
                className="rounded border border-slate-300 py-1.5 pl-8 pr-3 text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-[#F4F6F9] text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">{t(locale, 'colFacilityId')}</th>
                  <th className="px-4 py-2.5">{t(locale, 'colDrug')}</th>
                  <th className="px-4 py-2.5">{t(locale, 'colStorage')}</th>
                  <th className="px-4 py-2.5">{t(locale, 'colBatchExpiry')}</th>
                  <th className="px-4 py-2.5 text-right">{t(locale, 'colUsable')}</th>
                  <th className="px-4 py-2.5 text-right">{t(locale, 'colReserved')}</th>
                  <th className="px-4 py-2.5 text-right">{t(locale, 'colDaysLeft')}</th>
                  <th className="px-4 py-2.5">{t(locale, 'colStatus')}</th>
                  <th className="px-4 py-2.5">QC / Provenance</th>
                  <th className="px-4 py-2.5 text-right">{t(locale, 'colAction')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredBatches.map((b) => {
                  const isExpired = b.days_to_expiry <= 0 || b.status === 'EXPIRED';
                  const isReleased = (b.qc_status ?? b.release_status) === 'RELEASED';
                  const inScope = activeFacilityCode === 'ALL' || activeFacilityCode === b.facility_code;
                  const canAdjust = role.canAdjustStock && inScope && !isExpired && isReleased;

                  return (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2">
                        <div className="font-mono font-bold text-[#0F2942]">
                          {b.facility_code} ({b.facility_type})
                        </div>
                        <div className="text-[11px] text-slate-500">{b.facility_name}</div>
                      </td>
                      <td className="px-4 py-2">
                        <div className="font-mono font-semibold text-slate-700">{b.edl_code}</div>
                        <div className="font-medium text-[#0F172A]">{b.medicine_name}</div>
                      </td>
                      <td className="px-4 py-2 font-mono text-[11px]">
                        {b.storage_type === '2_TO_8C' ? '2–8°C' : b.storage_type}
                      </td>
                      <td className="px-4 py-2 font-mono">
                        <div className="font-semibold">{b.batch_no}</div>
                        <div className="text-[11px] text-slate-500">
                          {b.expiry_date} ({b.days_to_expiry}d FEFO)
                        </div>
                      </td>
                      <td className="px-4 py-2 text-right font-mono font-bold">{b.usable_units}</td>
                      <td className="px-4 py-2 text-right font-mono text-slate-600">{b.reserved_units}</td>
                      <td className="px-4 py-2 text-right font-mono font-bold">
                        {isExpired || !isReleased ? '0.0d' : b.coverage_days >= 999 ? '∞' : `${b.coverage_days.toFixed(1)}d`}
                      </td>
                      <td className="px-4 py-2">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                            STATUS_PILL[b.status] || STATUS_PILL.QUARANTINE
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="px-4 py-2 font-mono text-[10px] text-slate-600">
                        <div>QC: {b.qc_status ?? b.release_status}</div>
                        <div className="text-slate-400">{b.provenance}</div>
                        {role.canUploadCsv && !isExpired && (
                          <button
                            type="button"
                            onClick={() => handleQcToggle(b, isReleased ? 'QUARANTINE' : 'RELEASED')}
                            className="mt-0.5 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[9px] font-bold text-[#0F2942] hover:bg-slate-100"
                          >
                            {isReleased ? 'Quarantine' : 'Release QC'}
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-2 text-right">
                        {isExpired || !isReleased ? (
                          role.canApprove ? (
                            <button
                              type="button"
                              onClick={() => handleCondemn(b)}
                              className="inline-flex items-center gap-1 rounded border border-rose-300 bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-800 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Condemn</span>
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-400">Locked</span>
                          )
                        ) : (
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              disabled={!canAdjust || b.free_usable_units < 10}
                              onClick={() => onAdjustStock(b, -10, 'OPD dispensing (-10)')}
                              className="rounded border border-slate-300 px-2 py-0.5 font-mono text-[11px] font-semibold hover:bg-slate-100 disabled:opacity-40"
                            >
                              -10
                            </button>
                            <button
                              type="button"
                              disabled={!canAdjust}
                              onClick={() => onAdjustStock(b, 25, 'Physical count +25')}
                              className="rounded border border-slate-300 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0F766E] hover:bg-teal-50 disabled:opacity-40"
                            >
                              +25
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SUB-DESK 2: Supplier PO & Challan Inward Receipt */}
      {deskTab === 'po-receipt' && (
        <form onSubmit={handlePoReceipt} className="rounded border border-slate-300 bg-white p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F2942]">
              Supplier Purchase Order (PO) &amp; Challan Inward Receipt
            </h3>
            <p className="text-xs text-slate-600">
              Receive new manufacturer stock into District Warehouse / Hospital with Mfg Date, Expiry Date, and QC Sample Quarantine gate.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
            <label className="space-y-1 font-semibold">
              <span>PO Number</span>
              <input type="text" value={poNo} onChange={(e) => setPoNo(e.target.value)} required className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono" />
            </label>
            <label className="space-y-1 font-semibold">
              <span>Supplier / Vendor Name</span>
              <input type="text" value={supplierName} onChange={(e) => setSupplierName(e.target.value)} required className="w-full rounded border border-slate-300 px-2.5 py-1.5" />
            </label>
            <label className="space-y-1 font-semibold">
              <span>Receiving Store</span>
              <select value={poFac} onChange={(e) => setPoFac(e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5">
                {facilities.filter((f) => ['DDW', 'DH', 'SDH'].includes(f.facility_type)).map((f) => (
                  <option key={f.code} value={f.code}>{f.code} · {f.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 font-semibold">
              <span>EDL Medicine</span>
              <select value={poEdl} onChange={(e) => setPoEdl(e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5">
                {medicines.map((m) => (
                  <option key={m.edl_code} value={m.edl_code}>{m.edl_code} · {m.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 font-semibold">
              <span>Batch No.</span>
              <input type="text" value={poBatch} onChange={(e) => setPoBatch(e.target.value)} required className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono" />
            </label>
            <label className="space-y-1 font-semibold">
              <span>Received Quantity (Units)</span>
              <input type="number" min={1} value={poQty} onChange={(e) => setPoQty(Number(e.target.value))} required className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono" />
            </label>
            <label className="space-y-1 font-semibold">
              <span>Mfg Date</span>
              <input type="date" value={poMfg} onChange={(e) => setPoMfg(e.target.value)} required className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono" />
            </label>
            <label className="space-y-1 font-semibold">
              <span>Expiry Date</span>
              <input type="date" value={poExp} onChange={(e) => setPoExp(e.target.value)} required className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono" />
            </label>
            <label className="space-y-1 font-semibold">
              <span>Initial QC Gate</span>
              <select value={poQc} onChange={(e) => setPoQc(e.target.value as 'QUARANTINE' | 'RELEASED')} className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-semibold">
                <option value="QUARANTINE">QUARANTINE (QC Sample Lifted)</option>
                <option value="RELEASED">RELEASED (Pre-Cleared Lab Certificate)</option>
              </select>
            </label>
          </div>
          <button
            type="submit"
            disabled={!role.canDispatch}
            className="rounded border border-[#0F766E] bg-[#0F766E] px-4 py-2 text-xs font-bold text-white hover:bg-[#115E59] disabled:opacity-40"
          >
            Receive Shipment Against PO
          </button>
        </form>
      )}

      {/* SUB-DESK 3: DDC Last-Mile FEFO Dispensing Counter */}
      {deskTab === 'ddc' && (
        <form onSubmit={handleDdcDispense} className="rounded border border-slate-300 bg-white p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F2942]">
              DDC Last-Mile Dispensing Counter (Auto-FEFO Deduction)
            </h3>
            <p className="text-xs text-slate-600">
              Automatically deducts units from earliest-expiring RELEASED batches first while skipping quarantined or expired stock.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-4">
            <label className="space-y-1 font-semibold">
              <span>OPD Token / Rx No. (No PII)</span>
              <input type="text" value={ddcToken} onChange={(e) => setDdcToken(e.target.value)} required className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono" />
            </label>
            <label className="space-y-1 font-semibold">
              <span>Dispensing Facility</span>
              <select
                value={activeFacilityCode === 'ALL' ? ddcFac : activeFacilityCode}
                disabled={activeFacilityCode !== 'ALL'}
                onChange={(e) => setDdcFac(e.target.value)}
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
              >
                {facilities.map((f) => (
                  <option key={f.code} value={f.code}>{f.code} · {f.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 font-semibold">
              <span>EDL Medicine</span>
              <select value={ddcEdl} onChange={(e) => setDdcEdl(e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5">
                {medicines.map((m) => (
                  <option key={m.edl_code} value={m.edl_code}>{m.edl_code} · {m.name}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 font-semibold">
              <span>Quantity to Issue</span>
              <input type="number" min={1} value={ddcQty} onChange={(e) => setDdcQty(Number(e.target.value))} required className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono" />
            </label>
          </div>
          <button
            type="submit"
            disabled={!role.canReceive}
            className="rounded border border-[#0F2942] bg-[#0F2942] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E3A5F] disabled:opacity-40"
          >
            Issue FEFO at DDC Counter
          </button>
        </form>
      )}

      {/* SUB-DESK 4: Online Indents Submission & Warehouse Direct Issue */}
      {deskTab === 'indents' && (
        <div className="space-y-4">
          <section className="rounded border border-slate-300 bg-white p-4">
            <h3 className="text-sm font-bold text-[#0F2942]">
              Submit Online Shortage Indent (Requisition)
            </h3>
            <p className="text-xs text-slate-600">
              Open indents appear immediately in the table below for Warehouse Issue or CMO OR-Tools Planning.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
              <select
                aria-label="Indent facility"
                value={activeFacilityCode === 'ALL' ? indentFac : activeFacilityCode}
                disabled={activeFacilityCode !== 'ALL'}
                onChange={(e) => setIndentFac(e.target.value)}
                className="rounded border border-slate-300 bg-white px-2 py-1.5 font-semibold"
              >
                {facilities.map((f) => (
                  <option key={f.code} value={f.code}>{f.code} · {f.name}</option>
                ))}
              </select>
              <select aria-label="Indent medicine" value={indentEdl} onChange={(e) => setIndentEdl(e.target.value)} className="rounded border border-slate-300 bg-white px-2 py-1.5">
                {medicines.map((m) => (
                  <option key={m.edl_code} value={m.edl_code}>{m.edl_code} · {m.name}</option>
                ))}
              </select>
              <input type="number" aria-label="Indent requested units" min={10} value={indentUnits} onChange={(e) => setIndentUnits(Number(e.target.value))} className="rounded border border-slate-300 px-2 py-1.5 font-mono" />
              <select aria-label="Indent priority" value={indentPriority} onChange={(e) => setIndentPriority(e.target.value)} className="rounded border border-slate-300 bg-white px-2 py-1.5 font-semibold">
                <option value="ROUTINE">ROUTINE</option>
                <option value="URGENT">URGENT</option>
                <option value="EMERGENCY">EMERGENCY</option>
              </select>
              <button
                type="button"
                onClick={handleSubmitIndent}
                className="rounded border border-[#0F766E] bg-[#0F766E] px-3 py-1.5 font-bold text-white hover:bg-[#115E59]"
              >
                Submit Online Indent
              </button>
            </div>
          </section>

          <section className="rounded border border-slate-300 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <h3 className="text-sm font-bold text-[#0F2942]">
                Facility Online Indent Register ({indents.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-[#F4F6F9] text-left text-[11px] font-bold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-2">Indent No.</th>
                    <th className="px-4 py-2">Requesting Facility</th>
                    <th className="px-4 py-2">EDL Medicine</th>
                    <th className="px-4 py-2 text-right">Qty Requested</th>
                    <th className="px-4 py-2">Priority</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2 text-right">Warehouse Issue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {indents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                        No online indents submitted yet. Submit one above to test instant Warehouse Issue or OR-Tools fulfillment.
                      </td>
                    </tr>
                  ) : (
                    indents.map((ind) => (
                      <tr key={ind.id}>
                        <td className="px-4 py-2 font-mono font-bold text-[#0F2942]">{ind.indent_code}</td>
                        <td className="px-4 py-2 font-semibold">{ind.facility_code} · {ind.facility_name}</td>
                        <td className="px-4 py-2">{ind.edl_code} · {ind.medicine_name}</td>
                        <td className="px-4 py-2 text-right font-mono font-bold">{ind.requested_units}</td>
                        <td className="px-4 py-2 font-mono font-semibold">{ind.priority}</td>
                        <td className="px-4 py-2 font-mono font-bold">{ind.status}</td>
                        <td className="px-4 py-2 text-right">
                          {ind.status === 'OPEN' ? (
                            <button
                              type="button"
                              disabled={!role.canDispatch}
                              onClick={() => handleIssueIndent(ind)}
                              className="rounded border border-[#0F2942] bg-[#0F2942] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#1E3A5F] disabled:opacity-40"
                            >
                              Issue from WH-01
                            </button>
                          ) : (
                            <span className="text-[11px] text-emerald-700 font-semibold">Processed</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* SUB-DESK 5: DVDMS CSV/XLSX & Accessible MedGemma Check */}
      {deskTab === 'csv-medgemma' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="rounded border border-slate-300 bg-white p-4">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-[#0F766E]" />
              <div>
                <h3 className="text-sm font-bold text-[#0F2942]">{t(locale, 'csvTitle')}</h3>
                <p className="text-xs text-slate-600">{t(locale, 'csvHint')}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <a
                href={getSampleStockCsvUrl()}
                download="ayugrid_sample_dvdms.csv"
                className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 font-semibold text-[#0F2942] hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t(locale, 'btnDownloadSample')}</span>
              </a>
              <label
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 font-semibold ${
                  role.canUploadCsv
                    ? 'border-[#0F2942] bg-[#0F2942] text-white hover:bg-[#1E3A5F]'
                    : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t(locale, 'btnUploadCsv')}</span>
                <input
                  type="file"
                  accept=".csv,.xlsx"
                  disabled={!role.canUploadCsv}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUploadStockCsv(file);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            {uploadReport && (
              <div
                className={`mt-3 rounded border p-2.5 text-xs ${
                  uploadReport.duplicate_upload || uploadReport.rejected_rows > 0
                    ? 'border-amber-300 bg-amber-50 text-amber-900'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-900'
                }`}
              >
                <div className="font-bold">
                  {uploadReport.filename}: {uploadReport.message}
                </div>
                {uploadReport.errors.length > 0 && (
                  <ul className="mt-1 list-disc pl-4 font-mono text-[11px]">
                    {uploadReport.errors.map((err) => (
                      <li key={`${err.row_number}-${err.reason}`}>{err.reason}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          <section className="order-first min-w-0 rounded border border-slate-300 bg-white p-4">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-[#0F766E]" />
              <div>
                <h3 className="text-sm font-bold text-[#0F2942]">
                  Photo OCR → Medicine check → Pharmacist review
                </h3>
                <p className="text-xs text-slate-600">
                  Review the name before sending it to the server. MedGemma is optional. If unavailable, the demo uses its medicine catalogue.
                </p>
              </div>
            </div>
            <PhotoReader locked={isChecking} onRead={(v,busy)=>{
              setReading(busy);setNotice('');setMedGemmaRes(null);setRawEntry(v.name);
              setCommitBatch(v.batch);setCommitExpiry(v.expiry);setCommitUnits(v.units);setCommitBurn(0);setCommitEdl('');
            }}/>
            <p className="text-xs font-bold">Review medicine name and strength</p>
            {role.roleTitle==='Visitor'&&<p className="text-xs">Sign in as staff to check this name. Only pharmacists can save stock.</p>}
            {notice&&<p role="alert">{notice}</p>}
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <input
                type="text"
                aria-label="Raw register medicine name"
                value={rawEntry}
                disabled={reading||isChecking} maxLength={100} onChange={(e) => {setMedGemmaRes(null);setRawEntry(e.target.value)}}
                className="flex-1 rounded border border-slate-300 px-3 py-1.5"
              />
              <button
                type="button"
                disabled={role.roleTitle==="Visitor" || reading || isChecking || !rawEntry.trim()}
                onClick={() => void handleRunMedGemma()}
                className="rounded border border-[#0F766E] bg-[#0F766E] px-3 py-1.5 font-bold text-white hover:bg-[#115E59] disabled:opacity-50"
              >
                {isChecking ? 'Checking...' : 'Check medicine'}
              </button>
            </div>
            {medGemmaRes && (
              <div className="mt-3 space-y-2.5 rounded border border-slate-200 bg-[#F8FAFC] p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0F2942]">
                    {medGemmaRes.standardized_edl_code ?? 'UNMATCHED'} · {medGemmaRes.canonical_name ?? 'Manual Select'}
                  </span>
                  <span className="rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-[10px] font-bold">
                    {medGemmaRes.verification_source==='medgemma_hf_live'?'MedGemma · live':'Local catalogue'}
                  </span>
                </div>
                <div className="text-slate-700">{medGemmaRes.clinical_note}</div>
                <div className="font-semibold text-[#0F766E]">Storage: {medGemmaRes.storage_suitability}</div>
                <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600">Confirmed EDL Medicine</span>
                    <select value={commitEdl} onChange={(e) => setCommitEdl(e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2 py-1"><option value="">Select manually</option>
                      {medicines.map((m) => (
                        <option key={m.edl_code} value={m.edl_code}>{m.edl_code} · {m.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600">Batch Number</span>
                    <input type="text" value={commitBatch} onChange={(e) => setCommitBatch(e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600">Expiry Date</span>
                    <input type="date" value={commitExpiry} onChange={(e) => setCommitExpiry(e.target.value)} className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono" />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-slate-600">Quantity</span>
                      <input type="number" min={1} value={commitUnits} onChange={(e) => setCommitUnits(Number(e.target.value))} className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-slate-600">Daily Use</span>
                      <input type="number" min={0} value={commitBurn} onChange={(e) => setCommitBurn(Number(e.target.value))} className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono" />
                    </label>
                  </div>
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    disabled={!role.canReceive || activeFacilityCode==='ALL'||!commitEdl||!commitBatch.trim()||!commitExpiry||commitExpiry<=new Date().toISOString().slice(0,10)||commitUnits<=0||!Number.isInteger(commitUnits)||commitBurn<0}
                    onClick={handleConfirmCommit}
                    className="inline-flex items-center gap-1 rounded border border-emerald-700 bg-emerald-700 px-3 py-1.5 font-bold text-white hover:bg-emerald-800 disabled:opacity-40"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{activeFacilityCode==='ALL'?'Choose one facility above':'Confirm and add '+commitUnits+' units to '+activeFacilityCode}</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
