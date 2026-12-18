import React, { useMemo, useState } from 'react';
import { ClipboardList, Download } from 'lucide-react';
import { getAuditCsvUrl } from '../api/client';
import { LocaleCode, t } from '../i18n/locales';
import { AuditRecordItem } from '../types/domain';

interface AuditSectionProps {
  logs: AuditRecordItem[];
  locale: LocaleCode;
  selectedDistrict: string;
  districtScope: 'DISTRICT' | 'ALL';
  onDistrictScopeChange: (scope: 'DISTRICT' | 'ALL') => void;
}

export const AuditSection: React.FC<AuditSectionProps> = ({
  logs,
  locale,
  selectedDistrict,
  districtScope,
  onDistrictScopeChange,
}) => {
  const [actionFilter, setActionFilter] = useState<string>('ALL');

  const actions = useMemo(
    () => Array.from(new Set(logs.map((l) => l.action))).sort(),
    [logs],
  );

  const effectiveActionFilter =
    actionFilter === 'ALL' || actions.includes(actionFilter) ? actionFilter : 'ALL';

  const filtered = useMemo(() => {
    if (effectiveActionFilter === 'ALL') return logs;
    return logs.filter((l) => l.action === effectiveActionFilter);
  }, [logs, effectiveActionFilter]);

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ayugrid_audit_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="rounded border border-slate-300 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-[#0F766E]" />
          <div>
            <h2 className="text-sm font-bold text-[#0F2942]">
              {t(locale, 'auditTitle')} ({filtered.length})
            </h2>
            <p className="text-xs text-slate-600">{t(locale, 'auditHint')}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Filter audit records by district scope"
            value={districtScope}
            onChange={(e) => onDistrictScopeChange(e.target.value as 'DISTRICT' | 'ALL')}
            className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-[#0F2942]"
          >
            <option value="DISTRICT">District: {selectedDistrict}</option>
            <option value="ALL">All Districts (Global Ledger)</option>
          </select>

          <select
            aria-label="Filter audit records by action"
            value={effectiveActionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-semibold"
          >
            <option value="ALL">All Actions ({logs.length})</option>
            {actions.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 font-semibold text-[#0F2942] hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t(locale, 'btnExportJson')}</span>
          </button>

          <a
            href={getAuditCsvUrl()}
            download="ayugrid_audit_trail.csv"
            className="inline-flex items-center gap-1.5 rounded border border-[#0F2942] bg-[#0F2942] px-3 py-1.5 font-semibold text-white hover:bg-[#1E3A5F]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t(locale, 'btnExportCsv')}</span>
          </a>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="bg-[#F4F6F9] text-left text-[11px] font-bold uppercase text-slate-600">
            <tr>
              <th className="px-4 py-2.5">Audit Code</th>
              <th className="px-4 py-2.5">Timestamp (UTC)</th>
              <th className="px-4 py-2.5">Actor</th>
              <th className="px-4 py-2.5">Action / Voucher</th>
              <th className="px-4 py-2.5">Entity</th>
              <th className="px-4 py-2.5 text-right">Before → After</th>
              <th className="px-4 py-2.5">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((log) => (
              <tr key={log.id} className="hover:bg-slate-50">
                <td className="px-4 py-2 font-mono font-bold text-[#0F2942]">
                  {log.audit_code}
                </td>
                <td className="px-4 py-2 font-mono text-[11px] text-slate-600">
                  {new Date(log.created_at).toISOString().replace('T', ' ').slice(0, 19)}
                </td>
                <td className="px-4 py-2">
                  <div className="font-mono font-semibold">{log.actor_id}</div>
                  <div className="text-[11px] text-slate-500">{log.actor_role}</div>
                </td>
                <td className="px-4 py-2">
                  <span className="rounded border border-slate-300 bg-[#F4F6F9] px-2 py-0.5 font-mono text-[10px] font-bold">
                    {log.action}
                  </span>
                  {log.voucher_no && (
                    <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                      {log.voucher_no}
                    </div>
                  )}
                </td>
                <td className="px-4 py-2 font-mono text-slate-700">
                  {log.entity_type}: {log.entity_id}
                </td>
                <td className="px-4 py-2 text-right font-mono text-[11px]">
                  {log.before_qty != null && log.after_qty != null
                    ? `${log.before_qty} → ${log.after_qty}`
                    : '—'}
                </td>
                <td className="px-4 py-2">{log.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
