import React from 'react';
import { Construction } from 'lucide-react';
import { DistrictName } from '../data/districtTwin';
import { NavModule } from '../types/navigation';

interface ModulePlaceholderProps {
  module: NavModule;
  district: DistrictName;
  simDate: string;
  onReturnToCommandCentre: () => void;
}

export const ModulePlaceholder: React.FC<ModulePlaceholderProps> = ({
  module,
  district,
  simDate,
  onReturnToCommandCentre,
}) => {
  return (
    <div className="rounded border border-slate-200 bg-white p-8">
      <div className="flex items-start gap-4">
        <div className="rounded border border-slate-200 bg-[#F8FAFC] p-3 text-[#0F766E]">
          <Construction className="h-6 w-6" />
        </div>
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            Module Shell Registered — {module.shortCode}
          </div>
          <h1 className="mt-1 text-xl font-bold text-[#0F172A]">
            {module.label}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            This module slot is wired to the Ayugrid console shell for{' '}
            <span className="font-semibold text-[#0F172A]">{district}</span> at
            simulation date{' '}
            <span className="font-mono font-semibold text-[#0F172A]">
              {simDate}
            </span>
            . Implementation is pending the next build phase.
          </p>
          <button
            type="button"
            onClick={onReturnToCommandCentre}
            className="mt-4 rounded border border-[#0F766E] bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#115E59]"
          >
            Return to District Command Centre
          </button>
        </div>
      </div>
    </div>
  );
};
