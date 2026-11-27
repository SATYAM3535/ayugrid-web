import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileImage,
  FileWarning,
  ScanText,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CommittedOcrBatch,
  DistrictTwin,
  ESSENTIAL_MEDICINES,
  Medicine,
  StockBatchRecord,
} from '../data/districtTwin';
import { useLanguage } from '../i18n/LanguageContext';
import {
  DigitizeRegisterResponse,
  ExtractedRegisterRecord,
  MedicineVerificationStatus,
  SyntheticRegisterPreset,
  VerifyMedicineNameResponse,
  digitizeRegisterFile,
  generateSyntheticRegisterPng,
  verifyMedicineName,
} from '../services/geminiClient';

interface RegisterDigitizationPanelProps {
  twin: DistrictTwin;
  onCommitRecords: (records: CommittedOcrBatch[]) => void;
  committedCountForDistrict: number;
  lockedFacilityId?: string;
}

interface ReviewRow extends ExtractedRegisterRecord {
  rowId: string;
  approved: boolean;
  rejected: boolean;
  verification: VerifyMedicineNameResponse | null;
  verifying: boolean;
  overrideUnmatched: boolean;
  officerOverrideNote: string;
}

const VERIFICATION_BADGE_META: Record<
  MedicineVerificationStatus,
  { label: string; classes: string }
> = {
  VERIFIED: {
    label: 'Verified EDL',
    classes: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]',
  },
  ALIAS_MAPPED: {
    label: 'Alias Mapped',
    classes: 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]',
  },
  NEEDS_REVIEW: {
    label: 'Needs Review',
    classes: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
  },
  UNMATCHED: {
    label: 'Unmatched',
    classes: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
  },
};

export const RegisterDigitizationPanel: React.FC<
  RegisterDigitizationPanelProps
> = ({ twin, onCommitRecords, committedCountForDistrict, lockedFacilityId }) => {
  const { t, localizeMed } = useLanguage();
  const [targetFacilityId, setTargetFacilityId] = useState<string>(
    lockedFacilityId ?? 'PHC-04',
  );

  useEffect(() => {
    if (lockedFacilityId) {
      setTargetFacilityId(lockedFacilityId);
    }
  }, [lockedFacilityId]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLabel, setPreviewLabel] = useState<string>('');
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [ocrResponse, setOcrResponse] =
    useState<DigitizeRegisterResponse | null>(null);
  const [reviewRows, setReviewRows] = useState<ReviewRow[]>([]);
  const [commitBanner, setCommitBanner] = useState<string | null>(null);

  const verifySeqRef = useRef<Record<string, number>>({});

  const runRowVerification = async (
    rowId: string,
    rawName: string | null,
    unit: string | null,
  ) => {
    const seq = (verifySeqRef.current[rowId] ?? 0) + 1;
    verifySeqRef.current[rowId] = seq;

    setReviewRows((prev) =>
      prev.map((r) => (r.rowId === rowId ? { ...r, verifying: true } : r)),
    );

    const verification = await verifyMedicineName({
      rawMedicineName: rawName,
      unit,
      catalog: ESSENTIAL_MEDICINES,
    });

    if (verifySeqRef.current[rowId] !== seq) return;

    setReviewRows((prev) =>
      prev.map((r) => {
        if (r.rowId !== rowId) return r;
        const matchedMed = verification.standardized_medicine_id
          ? ESSENTIAL_MEDICINES.find(
              (m) => m.medicineId === verification.standardized_medicine_id,
            )
          : undefined;
        return {
          ...r,
          verifying: false,
          verification,
          unit: r.unit || matchedMed?.unit || null,
          overrideUnmatched:
            verification.status === 'UNMATCHED' ? r.overrideUnmatched : false,
        };
      }),
    );
  };

  const loadExtractionResult = async (res: DigitizeRegisterResponse) => {
    setOcrResponse(res);
    setCommitBanner(null);

    const baseTime = Date.now();
    const initialRows: ReviewRow[] = res.records.map((rec, idx) => ({
      ...rec,
      rowId: `ocr-row-${baseTime}-${idx}`,
      approved: true,
      rejected: false,
      verification: null,
      verifying: true,
      overrideUnmatched: false,
      officerOverrideNote: '',
    }));

    setReviewRows(initialRows);

    await Promise.all(
      initialRows.map((row) =>
        runRowVerification(row.rowId, row.medicine_name, row.unit),
      ),
    );
  };

  const handleRunSyntheticPreset = async (preset: SyntheticRegisterPreset) => {
    setIsScanning(true);
    setCommitBanner(null);
    try {
      const { blob, dataUrl, filename } = await generateSyntheticRegisterPng(
        preset,
        targetFacilityId,
        twin.simDate,
      );
      setPreviewUrl(dataUrl);
      setPreviewLabel(filename);
      const res = await digitizeRegisterFile({
        file: blob,
        filename,
        targetFacilityId,
        simDate: twin.simDate,
        presetId: preset,
      });
      await loadExtractionResult(res);
    } finally {
      setIsScanning(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsScanning(true);
    setCommitBanner(null);
    try {
      const objectUrl = URL.createObjectURL(file);
      setPreviewUrl(objectUrl);
      setPreviewLabel(file.name);
      const res = await digitizeRegisterFile({
        file,
        filename: file.name,
        targetFacilityId,
        simDate: twin.simDate,
      });
      await loadExtractionResult(res);
    } finally {
      setIsScanning(false);
      e.target.value = '';
    }
  };

  const updateRowField = <K extends keyof ReviewRow>(
    rowId: string,
    field: K,
    value: ReviewRow[K],
  ) => {
    let nextUnit: string | null = null;
    setReviewRows((prev) =>
      prev.map((row) => {
        if (row.rowId !== rowId) return row;
        const updated = { ...row, [field]: value };
        nextUnit = updated.unit;
        return updated;
      }),
    );

    if (field === 'medicine_name') {
      void runRowVerification(
        rowId,
        (value as string | null) ?? null,
        nextUnit,
      );
    }
  };

  const isRowMissingRequired = (row: ReviewRow): boolean => {
    if (row.rejected) return false;
    const status = row.verification?.status;
    const hasConfirmedEdl =
      (status === 'VERIFIED' || status === 'ALIAS_MAPPED') &&
      Boolean(row.verification?.standardized_medicine_id);
    const hasExplicitOverride =
      status === 'UNMATCHED' &&
      Boolean(row.medicine_name?.trim()) &&
      row.overrideUnmatched &&
      row.officerOverrideNote.trim().length > 0;

    return (
      row.verifying ||
      (!hasConfirmedEdl && !hasExplicitOverride) ||
      row.quantity === null ||
      row.quantity <= 0 ||
      !row.batch_number ||
      !row.batch_number.trim() ||
      !row.expiry_date ||
      !/^\d{4}-\d{2}-\d{2}$/.test(row.expiry_date.trim())
    );
  };

  const activeApprovedRows = reviewRows.filter((r) => !r.rejected && r.approved);
  const hasIncompleteApproved = activeApprovedRows.some(isRowMissingRequired);
  const hasUnmatchedWithoutOverride = activeApprovedRows.some(
    (r) =>
      r.verification?.status === 'UNMATCHED' &&
      (!r.overrideUnmatched || r.officerOverrideNote.trim().length === 0),
  );
  const canCommit =
    activeApprovedRows.length > 0 && !hasIncompleteApproved && !isScanning;

  const handleCommitVerified = () => {
    if (!canCommit) return;

    const committed: CommittedOcrBatch[] = [];
    for (let idx = 0; idx < activeApprovedRows.length; idx += 1) {
      const row = activeApprovedRows[idx];
      if (row.quantity === null) continue;

      const stdId = row.verification?.standardized_medicine_id ?? null;
      let matchedMed = stdId
        ? ESSENTIAL_MEDICINES.find((m) => m.medicineId === stdId)
        : undefined;
      let overrideMedicine: Medicine | undefined;

      if (!matchedMed && row.overrideUnmatched && row.medicine_name) {
        const customId = `MED-EXT-${String(Date.now()).slice(-4)}-${idx + 1}`;
        overrideMedicine = {
          medicineId: customId,
          name: row.medicine_name.trim(),
          strength: 'Officer Verified',
          dosageForm: 'Register Entry',
          unit: (row.unit || 'unit').trim(),
          criticality: 'Supportive',
          requiresColdChain: false,
        };
        matchedMed = overrideMedicine;
      }

      if (!matchedMed) continue;

      const existingSamePair = twin.batches.find(
        (b) =>
          b.facilityId === targetFacilityId &&
          b.medicineId === matchedMed.medicineId,
      );
      const dailyConsumption = existingSamePair?.dailyConsumption ?? 4;
      const history14d =
        existingSamePair?.history14d ?? Array(14).fill(dailyConsumption);

      const newBatch: StockBatchRecord = {
        batchNumber: (row.batch_number ?? '').trim(),
        facilityId: targetFacilityId,
        medicineId: matchedMed.medicineId,
        quantity: Math.round(row.quantity),
        reservedQuantity: 0,
        expiryDate: (row.expiry_date ?? '').trim(),
        dailyConsumption,
        history14d: [...history14d],
        lastUpdated: `${twin.simDate}T09:00:00+05:30`,
        source: 'Register OCR',
      };

      committed.push({
        district: twin.district,
        committedDayOffset: twin.dayOffset,
        batch: newBatch,
        overrideMedicine,
        officerOverrideNote: row.overrideUnmatched
          ? row.officerOverrideNote.trim()
          : undefined,
      });
    }

    if (committed.length > 0) {
      onCommitRecords(committed);
      setCommitBanner(
        `Committed ${committed.length} verified Register OCR batch record(s) to ${targetFacilityId} in ${twin.district}. Visible immediately in Facility Inventory, Ledger, and Optimizer.`,
      );
      setReviewRows([]);
    }
  };

  return (
    <div className="space-y-5">
      {/* Upload & Synthetic Presets Card */}
      <section className="rounded border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">
              Physical Register Image Digitization (OCR + EDL Verification)
            </h2>
            <p className="text-xs text-slate-600">
              Upload a PHC/CHC register photo or test synthetic registers. Every extracted medicine name is verified via MedGemma / EDL Catalog before human review and commit.
            </p>
          </div>
          {committedCountForDistrict > 0 && (
            <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#B45309]">
              {committedCountForDistrict} Register OCR record(s) live in stock
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-6">
            <div>
              <label
                htmlFor="ocr-facility"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
              >
                Target Facility for Commit
              </label>
              <select
                id="ocr-facility"
                value={targetFacilityId}
                disabled={Boolean(lockedFacilityId)}
                onChange={(e) => setTargetFacilityId(e.target.value)}
                className="w-full rounded border border-slate-300 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none disabled:opacity-80"
              >
                {twin.facilities.map((f) => (
                  <option key={f.facilityId} value={f.facilityId}>
                    {f.facilityId} — {f.name} ({f.type})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#0F766E] bg-[#0F766E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#115E59]">
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Register Image</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => void handleRunSyntheticPreset('smudged')}
                disabled={isScanning}
                className="inline-flex items-center gap-1.5 rounded border border-[#B45309] bg-[#FFFBEB] px-3 py-2 text-xs font-semibold text-[#B45309] hover:bg-amber-100 disabled:opacity-50"
              >
                <FileWarning className="h-3.5 w-3.5" />
                <span>Test Smudged Register</span>
              </button>

              <button
                type="button"
                onClick={() => void handleRunSyntheticPreset('prompt-injection')}
                disabled={isScanning}
                className="inline-flex items-center gap-1.5 rounded border border-[#B91C1C] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-red-100 disabled:opacity-50"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>Test Prompt-Injection Register</span>
              </button>
            </div>

            {ocrResponse && (
              <div className="rounded border border-slate-200 bg-[#F8FAFC] p-2.5 text-xs">
                <div className="flex items-center justify-between font-semibold text-[#0F172A]">
                  <span className="flex items-center gap-1.5">
                    <ScanText className="h-3.5 w-3.5 text-[#0F766E]" />
                    Mode:{' '}
                    {ocrResponse.mode === 'gemini'
                      ? 'Live Gemini Vision'
                      : 'Deterministic Fallback'}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {ocrResponse.model}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-slate-600">
                  {ocrResponse.status_message}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-6">
            {previewUrl ? (
              <div className="rounded border border-slate-200 bg-[#F8FAFC] p-2">
                <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-500">
                  <span>Scanned Register Source: {previewLabel}</span>
                </div>
                <img
                  src={previewUrl}
                  alt="Uploaded or synthetic physical register preview"
                  className="max-h-48 w-full rounded border border-slate-200 bg-white object-contain"
                />
              </div>
            ) : (
              <div className="flex h-44 flex-col items-center justify-center rounded border border-dashed border-slate-300 bg-[#F8FAFC] p-4 text-center text-xs text-slate-500">
                <FileImage className="mb-2 h-6 w-6 text-slate-400" />
                <span>
                  Upload a register image or click a synthetic register preset to preview, extract, and verify rows against the EDL catalog.
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {ocrResponse?.injection_warning && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded border-2 border-[#B91C1C] bg-[#FEF2F2] p-3.5 text-xs text-[#B91C1C]"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <div className="font-bold uppercase tracking-wider">
              Untrusted Document Command Isolated (Prompt Injection Blocked)
            </div>
            <p className="mt-0.5 font-medium text-[#0F172A]">
              {ocrResponse.injection_warning}
            </p>
          </div>
        </div>
      )}

      {commitBanner && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-xs font-semibold text-[#15803D]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{commitBanner}</span>
        </div>
      )}

      {/* Mandatory Human Review & Medicine Verification Table */}
      {reviewRows.length > 0 && (
        <section className="rounded border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                Mandatory Human Review &amp; EDL Verification Table ({targetFacilityId})
              </h3>
              <p className="text-xs text-slate-500">
                Type shorthands (e.g., <span className="font-mono">PCM IV</span>,{' '}
                <span className="font-mono">AL tab</span>,{' '}
                <span className="font-mono">RL 500</span>,{' '}
                <span className="font-mono">NS1</span>) or canonical names to test real-time EDL verification.
              </p>
            </div>

            <button
              type="button"
              onClick={handleCommitVerified}
              disabled={!canCommit}
              className="inline-flex items-center gap-1.5 rounded border border-[#0F766E] bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                {t('btnCommitOcr')} ({activeApprovedRows.length})
              </span>
            </button>
          </div>

          {hasIncompleteApproved && (
            <div className="flex items-center gap-2 border-b border-[#FDE68A] bg-[#FFFBEB] px-4 py-2 text-xs font-semibold text-[#B45309]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {hasUnmatchedWithoutOverride
                  ? 'Unmatched medicine rows cannot be committed blindly. Map to an EDL item, reject the row, or check Override Unmatched with an Officer Note.'
                  : 'One or more non-rejected rows contain missing/illegible fields (Needs Review). Complete medicine, quantity, batch number, and YYYY-MM-DD expiry date—or reject the row—to commit.'}
              </span>
            </div>
          )}

          <datalist id="edl-medicine-options">
            {ESSENTIAL_MEDICINES.map((m) => (
              <option key={m.medicineId} value={m.name} />
            ))}
          </datalist>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">EDL Verification</th>
                  <th className="px-3 py-2.5">Medicine Name (Editable)</th>
                  <th className="px-2.5 py-2.5">Std ID</th>
                  <th className="px-2.5 py-2.5">Qty</th>
                  <th className="px-2.5 py-2.5">Unit</th>
                  <th className="px-3 py-2.5">Batch Number</th>
                  <th className="px-3 py-2.5">Expiry (YYYY-MM-DD)</th>
                  <th className="px-3 py-2.5">Review / Override Note</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reviewRows.map((row) => {
                  const needsReview = isRowMissingRequired(row);
                  const v = row.verification;
                  const vMeta = v ? VERIFICATION_BADGE_META[v.status] : null;
                  const sourceLabel =
                    v?.verification_source === 'medgemma_live'
                      ? t('ocrMedgemmaLive')
                      : v?.verification_source === 'medgemma_hf_live'
                        ? 'MedGemma HF Live'
                        : t('ocrCatalogFallback');
                  const badgeLabel =
                    v?.status === 'VERIFIED'
                      ? t('ocrVerifiedEdl')
                      : v?.status === 'ALIAS_MAPPED'
                        ? t('ocrAliasMapped')
                        : v?.status === 'NEEDS_REVIEW'
                          ? t('ocrNeedsReview')
                          : v?.status === 'UNMATCHED'
                            ? t('ocrUnmatched')
                            : t('ocrNeedsReview');
                  const matchedCanonicalMed = v?.standardized_medicine_id
                    ? ESSENTIAL_MEDICINES.find(
                        (m) => m.medicineId === v.standardized_medicine_id,
                      )
                    : undefined;
                  const localizedCanonical = matchedCanonicalMed
                    ? localizeMed(matchedCanonicalMed).name
                    : v?.canonical_name;

                  return (
                    <tr
                      key={row.rowId}
                      className={
                        row.rejected
                          ? 'bg-slate-50 opacity-60'
                          : v?.status === 'UNMATCHED'
                            ? 'bg-[#FEF2F2]'
                            : needsReview
                              ? 'bg-[#FFFBEB]'
                              : 'hover:bg-slate-50'
                      }
                    >
                      <td className="px-3 py-2.5">
                        {row.rejected ? (
                          <span className="rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                            REJECTED
                          </span>
                        ) : row.verifying ? (
                          <span className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            Verifying...
                          </span>
                        ) : v && vMeta ? (
                          <div className="space-y-1">
                            <span
                              className={`inline-flex items-center gap-1 whitespace-nowrap rounded border px-2 py-0.5 text-[10px] font-bold ${vMeta.classes}`}
                            >
                              <ShieldCheck className="h-3 w-3" />
                              {badgeLabel}
                            </span>
                            <div className="font-mono text-[10px] text-slate-500">
                              {sourceLabel}
                            </div>
                          </div>
                        ) : (
                          <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-bold text-[#B45309]">
                            Needs Review
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          list="edl-medicine-options"
                          aria-label="Review medicine name"
                          disabled={row.rejected}
                          value={row.medicine_name ?? ''}
                          placeholder="e.g. PCM IV, AL tab..."
                          onChange={(e) =>
                            updateRowField(
                              row.rowId,
                              'medicine_name',
                              e.target.value || null,
                            )
                          }
                          className={`w-44 rounded border px-2 py-1 text-xs ${
                            !row.medicine_name && !row.rejected
                              ? 'border-[#B45309] bg-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        />
                        {v?.status === 'ALIAS_MAPPED' && localizedCanonical && (
                          <div className="mt-0.5 text-[10px] font-semibold text-[#0F766E]">
                            → {localizedCanonical}
                          </div>
                        )}
                      </td>
                      <td className="px-2.5 py-2.5 font-mono text-[11px] font-bold text-[#0F172A]">
                        {v?.standardized_medicine_id ?? (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-2.5 py-2.5">
                        <input
                          type="number"
                          aria-label="Review quantity"
                          min={1}
                          disabled={row.rejected}
                          value={row.quantity ?? ''}
                          placeholder="Needs Review"
                          onChange={(e) =>
                            updateRowField(
                              row.rowId,
                              'quantity',
                              e.target.value ? Number(e.target.value) : null,
                            )
                          }
                          className={`w-20 rounded border px-2 py-1 text-xs tabular-nums ${
                            row.quantity === null && !row.rejected
                              ? 'border-[#B45309] bg-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        />
                      </td>
                      <td className="px-2.5 py-2.5">
                        <input
                          type="text"
                          aria-label="Review unit"
                          disabled={row.rejected}
                          value={row.unit ?? ''}
                          placeholder="unit"
                          onChange={(e) =>
                            updateRowField(row.rowId, 'unit', e.target.value || null)
                          }
                          className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          aria-label="Review batch number"
                          disabled={row.rejected}
                          value={row.batch_number ?? ''}
                          placeholder="Needs Review (null)"
                          onChange={(e) =>
                            updateRowField(
                              row.rowId,
                              'batch_number',
                              e.target.value || null,
                            )
                          }
                          className={`w-32 rounded border px-2 py-1 font-mono text-xs ${
                            !row.batch_number && !row.rejected
                              ? 'border-[#B45309] bg-white placeholder:text-[#B45309]'
                              : 'border-slate-300 bg-white'
                          }`}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          aria-label="Review expiry date"
                          disabled={row.rejected}
                          value={row.expiry_date ?? ''}
                          placeholder="YYYY-MM-DD"
                          onChange={(e) =>
                            updateRowField(
                              row.rowId,
                              'expiry_date',
                              e.target.value || null,
                            )
                          }
                          className={`w-32 rounded border px-2 py-1 font-mono text-xs ${
                            !row.expiry_date && !row.rejected
                              ? 'border-[#B45309] bg-white placeholder:text-[#B45309]'
                              : 'border-slate-300 bg-white'
                          }`}
                        />
                      </td>
                      <td className="px-3 py-2.5 max-w-xs text-[11px] text-slate-600">
                        <div>{row.illegible_reason ?? v?.reason ?? 'Verified'}</div>
                        {v?.status === 'UNMATCHED' && !row.rejected && (
                          <div className="mt-1.5 space-y-1 rounded border border-[#FECACA] bg-white p-1.5">
                            <label className="flex items-center gap-1.5 text-[10px] font-bold text-[#B91C1C]">
                              <input
                                type="checkbox"
                                checked={row.overrideUnmatched}
                                onChange={(e) =>
                                  updateRowField(
                                    row.rowId,
                                    'overrideUnmatched',
                                    e.target.checked,
                                  )
                                }
                                className="accent-[#B91C1C]"
                              />
                              <span>Override Unmatched</span>
                            </label>
                            {row.overrideUnmatched && (
                              <input
                                type="text"
                                value={row.officerOverrideNote}
                                onChange={(e) =>
                                  updateRowField(
                                    row.rowId,
                                    'officerOverrideNote',
                                    e.target.value,
                                  )
                                }
                                placeholder="Required officer justification note..."
                                aria-label="Officer override note"
                                className="w-full rounded border border-[#B91C1C] px-1.5 py-1 text-[11px] text-[#0F172A]"
                              />
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            updateRowField(row.rowId, 'rejected', !row.rejected)
                          }
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold ${
                            row.rejected
                              ? 'border-[#0F766E] bg-white text-[#0F766E]'
                              : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                          }`}
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>{row.rejected ? 'Restore' : 'Reject'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
