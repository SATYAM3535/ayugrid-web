import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Globe, MapPin, Search } from 'lucide-react';
import {
  ALL_DISTRICTS,
  INDIA_STATES_AND_UTS,
  StateOrUtEntry,
  findStateOrUtByDistrict,
} from '../data/indiaRegistry';

interface AllIndiaExplorerProps {
  activeDistrict: string;
  onSelectDistrict: (districtId: string) => void;
}

type EntityFilter = 'ALL' | 'State' | 'Union Territory' | 'BENCHMARK';

export const AllIndiaExplorer: React.FC<AllIndiaExplorerProps> = ({
  activeDistrict,
  onSelectDistrict,
}) => {
  const activeState = findStateOrUtByDistrict(activeDistrict);
  const [entityFilter, setEntityFilter] = useState<EntityFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [districtFilter, setDistrictFilter] = useState<string>('');
  const [inspectedStateCode, setInspectedStateCode] = useState<string>(
    activeState.code,
  );

  const filteredStates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return INDIA_STATES_AND_UTS.filter((entry) => {
      if (entityFilter === 'State' && entry.entityType !== 'State') return false;
      if (
        entityFilter === 'Union Territory' &&
        entry.entityType !== 'Union Territory'
      ) {
        return false;
      }
      if (
        entityFilter === 'BENCHMARK' &&
        !entry.districts.some((d) => d.isFlagshipBenchmark)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.code.toLowerCase().includes(q) ||
        entry.governanceProfile.procurementAgency.toLowerCase().includes(q) ||
        entry.districts.some((d) => d.name.toLowerCase().includes(q))
      );
    });
  }, [entityFilter, searchQuery]);

  const directDistrictMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return ALL_DISTRICTS.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.stateOrUt.toLowerCase().includes(q),
    ).slice(0, 12);
  }, [searchQuery]);

  const inspectedState: StateOrUtEntry =
    INDIA_STATES_AND_UTS.find((s) => s.code === inspectedStateCode) ??
    activeState;

  const filteredStateDistricts = useMemo(() => {
    const q = districtFilter.trim().toLowerCase();
    if (!q) return inspectedState.districts;
    return inspectedState.districts.filter((d) =>
      d.name.toLowerCase().includes(q),
    );
  }, [inspectedState.districts, districtFilter]);

  const handleStateClick = (entry: StateOrUtEntry) => {
    setInspectedStateCode(entry.code);
    setDistrictFilter('');
  };

  return (
    <section
      aria-label="All-India State and UT Explorer"
      className="space-y-5"
    >
      <div className="rounded border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#0F766E]" />
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                All-India Digital Twin Registry (28 States + 8 Union Territories ·{' '}
                {ALL_DISTRICTS.length} Districts)
              </h2>
              <p className="text-xs text-slate-500">
                Select any State or UT tile on the schematic grid or search across {ALL_DISTRICTS.length} official districts to switch active digital twins.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {(
              [
                { id: 'ALL', label: 'All (36)' },
                { id: 'State', label: 'States (28)' },
                { id: 'Union Territory', label: 'Union Territories (8)' },
                { id: 'BENCHMARK', label: 'Flagship Benchmarks (3)' },
              ] as { id: EntityFilter; label: string }[]
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setEntityFilter(btn.id)}
                className={`rounded border px-2.5 py-1 font-semibold ${
                  entityFilter === btn.id
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-slate-300 bg-white text-[#0F172A] hover:bg-slate-50'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Left: Interactive SVG Schematic India State/UT Grid */}
          <div className="space-y-3 xl:col-span-7">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search State, UT, procurement agency (KSMSCL, DHS Ladakh...), or district..."
                aria-label="Search All-India Registry"
                className="w-full rounded border border-slate-300 bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#0F766E] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="rounded border border-slate-200 bg-[#F8FAFC] p-3">
              <svg
                viewBox="0 0 760 440"
                className="w-full"
                role="img"
                aria-label="All-India 28 States and 8 Union Territories schematic tile map"
              >
                {INDIA_STATES_AND_UTS.map((entry) => {
                  const isVisible = filteredStates.some(
                    (f) => f.code === entry.code,
                  );
                  const isInspected = inspectedState.code === entry.code;
                  const isActiveDistrictState = activeState.code === entry.code;
                  const isBenchmark = entry.districts.some(
                    (d) => d.isFlagshipBenchmark,
                  );
                  const isUt = entry.entityType === 'Union Territory';

                  const x = 14 + entry.svgGridCol * 92;
                  const y = 14 + entry.svgGridRow * 60;

                  const fill = !isVisible
                    ? '#F1F5F9'
                    : isActiveDistrictState
                      ? '#0F766E'
                      : isInspected
                        ? '#CCFBF1'
                        : isUt
                          ? '#FFFBEB'
                          : '#FFFFFF';

                  const stroke = !isVisible
                    ? '#E2E8F0'
                    : isInspected || isActiveDistrictState
                      ? '#0F172A'
                      : isUt
                        ? '#B45309'
                        : '#CBD5E1';

                  const textColor = !isVisible
                    ? '#94A3B8'
                    : isActiveDistrictState
                      ? '#FFFFFF'
                      : '#0F172A';

                  return (
                    <g
                      key={entry.code}
                      onClick={() => handleStateClick(entry)}
                      className="cursor-pointer"
                      role="button"
                      tabIndex={0}
                      aria-label={`${entry.name} (${entry.entityType})`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleStateClick(entry);
                        }
                      }}
                    >
                      <rect
                        x={x}
                        y={y}
                        width="84"
                        height="52"
                        rx="4"
                        fill={fill}
                        stroke={stroke}
                        strokeWidth={isInspected || isActiveDistrictState ? 2 : 1}
                      />
                      <text
                        x={x + 8}
                        y={y + 18}
                        fontSize="12"
                        fontWeight="700"
                        fill={textColor}
                      >
                        {entry.code}
                      </text>
                      <text
                        x={x + 76}
                        y={y + 16}
                        textAnchor="end"
                        fontSize="8.5"
                        fontWeight="700"
                        fill={
                          isActiveDistrictState
                            ? '#CCFBF1'
                            : isUt
                              ? '#B45309'
                              : '#64748B'
                        }
                      >
                        {isUt ? 'UT' : 'ST'}
                      </text>
                      <text
                        x={x + 8}
                        y={y + 34}
                        fontSize="9"
                        fontWeight="600"
                        fill={textColor}
                      >
                        {entry.name.length > 13
                          ? `${entry.name.slice(0, 12)}…`
                          : entry.name}
                      </text>
                      <text
                        x={x + 8}
                        y={y + 45}
                        fontSize="8"
                        fill={isActiveDistrictState ? '#E2E8F0' : '#64748B'}
                      >
                        {isBenchmark ? '★ Benchmark' : entry.terrainProfile}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2 text-[11px] text-slate-600">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-3 w-3 rounded-sm border border-[#0F172A] bg-[#0F766E]" />
                    Active Twin
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-3 w-3 rounded-sm border border-slate-300 bg-white" />
                    State (ST)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-3 w-3 rounded-sm border border-[#B45309] bg-[#FFFBEB]" />
                    Union Territory (UT)
                  </span>
                </div>
                <span className="font-mono text-[10px] text-slate-500">
                  {filteredStates.length} of 36 shown · {ALL_DISTRICTS.length} districts
                </span>
              </div>

              {directDistrictMatches.length > 0 && (
                <div className="mt-2.5 border-t border-slate-200 pt-2">
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#0F766E]">
                    Matching Districts Across India (Click to Load Twin)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {directDistrictMatches.map((dist) => (
                      <button
                        key={dist.id}
                        type="button"
                        onClick={() => onSelectDistrict(dist.id)}
                        className={`rounded border px-2 py-1 text-[11px] font-semibold transition-colors ${
                          activeDistrict === dist.id
                            ? 'border-[#0F766E] bg-[#0F766E] text-white'
                            : 'border-slate-300 bg-white text-[#0F172A] hover:bg-slate-100'
                        }`}
                      >
                        {dist.name} · {dist.stateOrUt}
                        {dist.isFlagshipBenchmark ? ' ★' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Selected State/UT Governance & District Switcher */}
          <div className="space-y-4 xl:col-span-5">
            <div className="rounded border border-slate-200 bg-[#F8FAFC] p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                      inspectedState.entityType === 'Union Territory'
                        ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                        : 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
                    }`}
                  >
                    {inspectedState.entityType}
                  </span>
                  <h3 className="mt-1.5 text-lg font-bold text-[#0F172A]">
                    {inspectedState.name} ({inspectedState.code})
                  </h3>
                </div>
                <span className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                  {inspectedState.terrainProfile}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded border border-slate-200 bg-white p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-slate-500">
                    Executive Authority
                  </div>
                  <div className="mt-0.5 font-bold text-[#0F172A]">
                    {inspectedState.governanceProfile.executiveAuthority}
                  </div>
                </div>
                <div className="rounded border border-slate-200 bg-white p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-slate-500">
                    Procurement Agency
                  </div>
                  <div className="mt-0.5 font-bold text-[#0F766E]">
                    {inspectedState.governanceProfile.procurementAgency}
                  </div>
                </div>
                <div className="rounded border border-slate-200 bg-white p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-slate-500">
                    Approving Officer
                  </div>
                  <div className="mt-0.5 font-bold text-[#0F172A]">
                    {inspectedState.governanceProfile.districtApprovingOfficer}
                  </div>
                </div>
                <div className="rounded border border-slate-200 bg-white p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-slate-500">
                    Region Zone
                  </div>
                  <div className="mt-0.5 font-bold text-[#0F172A]">
                    {inspectedState.regionZone}
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Select District Digital Twin ({filteredStateDistricts.length} /{' '}
                    {inspectedState.districts.length})
                  </div>
                  {inspectedState.districts.length > 5 && (
                    <input
                      type="text"
                      value={districtFilter}
                      onChange={(e) => setDistrictFilter(e.target.value)}
                      placeholder={`Filter ${inspectedState.code} districts...`}
                      aria-label="Filter districts in selected State or UT"
                      className="w-44 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
                    />
                  )}
                </div>
                <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                  {filteredStateDistricts.map((dist) => {
                    const isSelected = activeDistrict === dist.id;
                    return (
                      <button
                        key={dist.id}
                        type="button"
                        onClick={() => onSelectDistrict(dist.id)}
                        className={`flex w-full items-center justify-between rounded border px-3 py-2.5 text-left text-xs transition-colors ${
                          isSelected
                            ? 'border-[#0F766E] bg-[#0F766E] text-white'
                            : 'border-slate-300 bg-white text-[#0F172A] hover:bg-slate-50'
                        }`}
                      >
                        <span className="flex items-center gap-2 font-semibold">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          <span>{dist.id}</span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          {dist.isFlagshipBenchmark && (
                            <span
                              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                                isSelected
                                  ? 'border-white/40 bg-white/15 text-white'
                                  : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                              }`}
                            >
                              <Award className="h-3 w-3" />
                              Benchmark
                            </span>
                          )}
                          {isSelected && <CheckCircle2 className="h-4 w-4" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
