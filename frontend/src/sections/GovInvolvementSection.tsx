import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  Globe2,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { getSampleFacilitiesCsvUrl } from '../api/client';
import {
  GeoFacility,
  GovReadinessResponse,
  IndiaDirectorySummary,
  RoleProfile,
} from '../types/domain';

interface GovInvolvementSectionProps {
  directory: IndiaDirectorySummary | null;
  readiness: GovReadinessResponse | null;
  facilities: GeoFacility[];
  selectedState: string;
  selectedDistrict: string;
  role: RoleProfile;
  onSelectLocation: (stateName: string, districtName: string) => void;
  onUploadFacilitiesFile: (file: File) => void;
  facilityImportMsg: string | null;
}

export const GovInvolvementSection: React.FC<GovInvolvementSectionProps> = ({
  directory,
  readiness,
  facilities,
  selectedState,
  selectedDistrict,
  role,
  onSelectLocation,
  onUploadFacilitiesFile,
  facilityImportMsg,
}) => {
  const [tierFilter, setTierFilter] = useState<'ALL' | 'State' | 'Union Territory'>('ALL');
  const allEntries = [
    ...(directory?.states ?? []),
    ...(directory?.union_territories ?? []),
  ].filter((e) => tierFilter === 'ALL' || e.entity_type === tierFilter);

  return (
    <div className="space-y-5">
      {/* All-India Coverage Banner */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded border border-slate-300 bg-white p-4">
          <div className="text-[11px] font-bold uppercase text-slate-500">States Covered</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F2942]">
            {readiness?.coverage.states ?? 28}
          </div>
        </div>
        <div className="rounded border border-slate-300 bg-white p-4">
          <div className="text-[11px] font-bold uppercase text-slate-500">Union Territories</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F2942]">
            {readiness?.coverage.union_territories ?? 8}
          </div>
        </div>
        <div className="rounded border border-slate-300 bg-white p-4">
          <div className="text-[11px] font-bold uppercase text-slate-500">Directory Districts</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F766E]">
            {readiness?.coverage.districts ?? 0}
          </div>
        </div>
        <div className="rounded border border-slate-300 bg-white p-4">
          <div className="text-[11px] font-bold uppercase text-slate-500">Facility Tiers</div>
          <div className="mt-1 font-mono text-xs font-bold text-[#0F2942]">
            {(readiness?.coverage.facility_tiers ?? ['DDW', 'DH', 'SDH', 'CHC', 'PHC', 'HWC']).join(' · ')}
          </div>
        </div>
      </section>

      {/* Facility Registry Importer + Provenance */}
      <section className="rounded border border-slate-300 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[#0F766E]" />
            <div>
              <h2 className="text-sm font-bold text-[#0F2942]">
                Facility Registry Importer &amp; Provenance ({selectedDistrict}, {selectedState})
              </h2>
              <p className="text-xs text-slate-600">
                Upload a CSV, XLSX, or JSON facility list (facility_code, facility_name, facility_tier [DDW/DH/SDH/CHC/PHC/HWC], lat, lng, cold_chain_capable). Imported rows are tagged <code>GOV_PORTAL_IMPORT</code>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <a
              href={getSampleFacilitiesCsvUrl()}
              download="ayugrid_sample_facilities.csv"
              className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 font-semibold text-[#0F2942] hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download Sample Facility CSV</span>
            </a>

            <label
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-3 py-1.5 font-semibold ${
                role.canUploadCsv
                  ? 'border-[#0F2942] bg-[#0F2942] text-white hover:bg-[#1E3A5F]'
                  : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import Facility CSV / XLSX / JSON</span>
              <input
                type="file"
                accept=".csv,.xlsx,.json"
                disabled={!role.canUploadCsv}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadFacilitiesFile(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>

        {facilityImportMsg && (
          <div className="mt-3 rounded border border-teal-300 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-900">
            {facilityImportMsg}
          </div>
        )}

        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-[#F4F6F9] text-left text-[10px] font-bold uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Facility Name</th>
                <th className="px-3 py-2">Tier</th>
                <th className="px-3 py-2">Block</th>
                <th className="px-3 py-2">Cold-Chain</th>
                <th className="px-3 py-2">Provenance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {facilities.map((f) => (
                <tr key={f.id}>
                  <td className="px-3 py-1.5 font-mono font-bold text-[#0F2942]">{f.code}</td>
                  <td className="px-3 py-1.5">{f.name}</td>
                  <td className="px-3 py-1.5 font-mono">{f.facility_type}</td>
                  <td className="px-3 py-1.5">{f.block}</td>
                  <td className="px-3 py-1.5">{f.cold_chain_capable ? '2–8°C Ready' : 'Ambient'}</td>
                  <td className="px-3 py-1.5">
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                        f.provenance === 'GOV_PORTAL_IMPORT'
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          : 'border-slate-300 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {f.provenance}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* All 28 States + 8 UTs Interactive Directory */}
      <section className="rounded border border-slate-300 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe2 className="h-4 w-4 text-[#0F766E]" />
            <div>
              <h2 className="text-sm font-bold text-[#0F2942]">
                All-India 28 States &amp; 8 Union Territories Directory
              </h2>
              <p className="text-xs text-slate-600">
                Click any district below to switch the live database workspace to that State/UT and District.
              </p>
            </div>
          </div>

          <div className="flex gap-1 text-xs">
            {(['ALL', 'State', 'Union Territory'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`rounded border px-2.5 py-1 font-semibold ${
                  tierFilter === tier
                    ? 'border-[#0F2942] bg-[#0F2942] text-white'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                {tier === 'ALL' ? 'All (36)' : tier === 'State' ? 'States (28)' : 'UTs (8)'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid max-h-72 grid-cols-1 gap-2.5 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
          {allEntries.map((entry) => (
            <div
              key={entry.name}
              className={`rounded border p-3 text-xs ${
                entry.name === selectedState
                  ? 'border-[#0F766E] bg-[#F0FDFA]'
                  : 'border-slate-200 bg-[#F8FAFC]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F2942]">
                  {entry.name} ({entry.code})
                </span>
                <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                  {entry.entity_type}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {entry.districts.map((dist) => {
                  const active = entry.name === selectedState && dist === selectedDistrict;
                  return (
                    <button
                      key={dist}
                      type="button"
                      onClick={() => onSelectLocation(entry.name, dist)}
                      className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                        active
                          ? 'border-[#0F766E] bg-[#0F766E] text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:border-[#0F2942]'
                      }`}
                    >
                      {dist}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Portal Interoperability, Safeguards & Pilot Checklist */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded border border-slate-300 bg-white p-4">
          <h3 className="text-sm font-bold text-[#0F2942]">
            Portal Interoperability &amp; NHM / MoHFW Alignment
          </h3>
          <div className="mt-3 space-y-2 text-xs">
            {(readiness?.connectors ?? []).map((c) => (
              <div
                key={c.name}
                className="flex items-center justify-between rounded border border-slate-200 bg-[#F8FAFC] p-2.5"
              >
                <div>
                  <div className="font-bold text-[#0F172A]">{c.name}</div>
                  <div className="text-[11px] text-slate-600">{c.mode}</div>
                </div>
                <span className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded border border-slate-300 bg-white p-4">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
            <h3 className="text-sm font-bold text-[#0F2942]">
              Privacy Safeguards &amp; Pilot Governance Checklist
            </h3>
          </div>
          <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700">
            {(readiness?.safeguards ?? []).map((s) => (
              <li key={s} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t border-slate-200 pt-3">
            <div className="mb-1.5 text-[11px] font-bold uppercase text-slate-500">
              District Pilot Readiness Checklist
            </div>
            <div className="space-y-1 text-xs">
              {(readiness?.pilot_checklist ?? []).map((p) => (
                <div key={p.item} className="flex items-center justify-between">
                  <span>{p.item}</span>
                  <span className="font-mono text-[11px] font-semibold text-[#0F766E]">
                    {p.owner} · {p.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
