import React from 'react';
import { Building2, ShieldCheck, UserCheck } from 'lucide-react';
import { findStateOrUtByDistrict } from '../data/indiaRegistry';
import { useLanguage } from '../i18n/LanguageContext';
import { LanguageCode, t as translate } from '../i18n/translations';

interface ResponsibleFacilitatorsStripProps {
  district: string;
  language?: LanguageCode;
}

export const ResponsibleFacilitatorsStrip: React.FC<
  ResponsibleFacilitatorsStripProps
> = ({ district, language }) => {
  const ctx = useLanguage();
  const activeLang = language ?? ctx.language;
  const tt = (key: Parameters<typeof translate>[1]) => translate(activeLang, key);
  const stateEntry = findStateOrUtByDistrict(district);
  const gov = stateEntry.governanceProfile;

  return (
    <section
      aria-label="Responsible Facilitators and Chain of Custody"
      className="rounded border border-slate-200 bg-white px-4 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
          <UserCheck className="h-4 w-4 text-[#0F766E]" />
          <span>
            {tt('responsibleFacilitatorsTitle')} — {stateEntry.name} ({stateEntry.code})
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#B45309]">
          <ShieldCheck className="h-3 w-3" />
          {tt('simulatedRoleMapping')}
        </span>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-3 text-xs md:grid-cols-3 lg:grid-cols-6">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {tt('entityType')}
          </div>
          <div className="mt-0.5 font-semibold text-[#0F172A]">
            {gov.entityType}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {tt('executiveAuthority')}
          </div>
          <div className="mt-0.5 font-semibold text-[#0F172A]">
            {gov.executiveAuthority}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {tt('procurementAgency')}
          </div>
          <div className="mt-0.5 inline-flex items-center gap-1 font-bold text-[#0F766E]">
            <Building2 className="h-3 w-3 shrink-0" />
            <span>{gov.procurementAgency}</span>
          </div>
        </div>
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {tt('districtApprovingOfficer')}
          </div>
          <div className="mt-0.5 font-semibold text-[#0F766E]">
            {gov.districtApprovingOfficer}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {tt('warehouseController')}
          </div>
          <div className="mt-0.5 font-semibold text-[#0F172A]">
            {gov.warehouseController}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {tt('phcCustodian')}
          </div>
          <div className="mt-0.5 font-semibold text-[#0F172A]">
            {gov.phcCustodian}
          </div>
        </div>
      </div>
    </section>
  );
};
