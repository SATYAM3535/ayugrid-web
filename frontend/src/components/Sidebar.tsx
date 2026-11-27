import React from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  CalendarClock,
  Cpu,
  Database,
  LayoutDashboard,
  Route,
  Snowflake,
  TrendingUp,
} from 'lucide-react';
import { LanguageCode, TranslationKey, t } from '../i18n/translations';
import { ModuleId, NAV_MODULES } from '../types/navigation';

interface SidebarProps {
  activeModule: ModuleId;
  onSelectModule: (moduleId: ModuleId) => void;
  stateCode: string;
  language: LanguageCode;
}

const MODULE_ICONS: Record<ModuleId, React.ComponentType<{ className?: string }>> = {
  'command-centre': LayoutDashboard,
  'facility-network': Building2,
  'stockout-radar': AlertTriangle,
  'batch-expiry': CalendarClock,
  redistribution: Route,
  'cold-chain': Snowflake,
  'outbreak-surge': TrendingUp,
  'ai-copilot': Cpu,
  'audit-feeds': Database,
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  stateCode,
  language,
}) => {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-slate-200 bg-white">
      <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded border border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]">
          <Activity className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold tracking-tight text-[#0F172A]">
            AYUGRID
          </div>
          <div className="truncate text-[11px] font-medium uppercase tracking-wider text-slate-500">
            {t(language, 'appSubtitle')}
          </div>
        </div>
      </div>

      <div className="border-b border-slate-200 bg-[#F8FAFC] px-5 py-2.5">
        <div className="flex items-center justify-between text-[11px] font-medium text-slate-600">
          <span>{t(language, 'activeGridNode')}</span>
          <span className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0F172A]">
            {stateCode}
          </span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Operations modules">
        <div className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          {t(language, 'operationsModules')}
        </div>
        <ul className="space-y-1">
          {NAV_MODULES.map((mod) => {
            const Icon = MODULE_ICONS[mod.id];
            const isActive = activeModule === mod.id;
            const navKey = `nav_${mod.id}` as TranslationKey;
            return (
              <li key={mod.id}>
                <button
                  type="button"
                  onClick={() => onSelectModule(mod.id)}
                  className={`flex w-full items-center justify-between rounded px-2 py-2 text-left text-[12.5px] font-medium transition-colors ${
                    isActive
                      ? 'border-l-2 border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-[#0F172A]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-[#0F766E]' : 'text-slate-500'
                      }`}
                    />
                    <span className="truncate">{t(language, navKey)}</span>
                  </span>
                  {!mod.implemented && (
                    <span className="ml-1.5 shrink-0 rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-[10px] font-medium text-slate-400">
                      {mod.shortCode}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-slate-200 bg-[#F8FAFC] px-4 py-3 text-[11px] text-slate-600">
        <div className="font-semibold text-[#0F172A]">e-Aushadhi / DVDMS Link</div>
        <div className="mt-0.5 flex items-center gap-1.5 text-slate-500">
          <span className="inline-block h-2 w-2 rounded-full bg-[#15803D]" />
          <span>Deterministic Twin Active</span>
        </div>
      </div>
    </aside>
  );
};
