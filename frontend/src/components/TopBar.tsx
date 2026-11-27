import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Calendar,
  ChevronDown,
  Clock,
  Languages,
  LogIn,
  LogOut,
  MapPin,
  Radio,
  RotateCcw,
  Search,
  ShieldAlert,
  StepForward,
  UserCheck,
  UserCog,
} from 'lucide-react';
import {
  BASE_SIM_DATE,
  FacilityNodeSummary,
  MAX_SIM_DATE,
  MAX_SIM_DAY_OFFSET,
} from '../data/districtTwin';
import {
  ALL_DISTRICTS,
  INDIA_STATES_AND_UTS,
  findStateOrUtByDistrict,
  findStateOrUtByName,
} from '../data/indiaRegistry';
import { SignedInOfficer } from '../engine/authGovernance';
import {
  LanguageCode,
  SUPPORTED_LANGUAGES,
  t,
} from '../i18n/translations';
import { RISK_TIER_STYLES } from '../utils/riskStyles';

export type ConsoleRole = 'district-officer' | 'phc-pharmacist';

interface TopBarProps {
  selectedDistrict: string;
  onDistrictChange: (district: string) => void;
  blockOptions: string[];
  selectedBlock: string | null;
  onSelectBlock: (block: string | null) => void;
  facilitySummaries: FacilityNodeSummary[];
  selectedFacilityId: string | null;
  onSelectFacility: (facilityId: string | null) => void;
  currentOfficer: SignedInOfficer;
  onOpenLoginModal: () => void;
  onSignOut: () => void;
  simDate: string;
  dayOffset: number;
  onStepDay: () => void;
  onSelectSimDate: (isoDate: string) => void;
  onJumpDays: (delta: number) => void;
  onResetSimulation: () => void;
  canReset: boolean;
  userRole: ConsoleRole;
  onRoleChange: (role: ConsoleRole) => void;
  activePhcId: string;
  onChangePhcId: (phcId: string) => void;
  phcIds: string[];
  liveStreamEnabled: boolean;
  onToggleLiveStream: () => void;
  lastStreamPulse: string | null;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
}

function getFormattedIstTime(): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(11, 19);
  }
}

export const TopBar: React.FC<TopBarProps> = ({
  selectedDistrict,
  onDistrictChange,
  blockOptions,
  selectedBlock,
  onSelectBlock,
  facilitySummaries,
  selectedFacilityId,
  onSelectFacility,
  currentOfficer,
  onOpenLoginModal,
  onSignOut,
  simDate,
  dayOffset,
  onStepDay,
  onSelectSimDate,
  onJumpDays,
  onResetSimulation,
  canReset,
  userRole,
  onRoleChange,
  activePhcId,
  onChangePhcId,
  phcIds,
  liveStreamEnabled,
  onToggleLiveStream,
  lastStreamPulse,
  language,
  onLanguageChange,
}) => {
  const [istTime, setIstTime] = useState<string>(() => getFormattedIstTime());
  const [districtMenuOpen, setDistrictMenuOpen] = useState<boolean>(false);
  const [districtSearch, setDistrictSearch] = useState<string>('');
  const [hcMenuOpen, setHcMenuOpen] = useState<boolean>(false);
  const [hcSearch, setHcSearch] = useState<string>('');

  const districtBoxRef = useRef<HTMLDivElement>(null);
  const hcBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIstTime(getFormattedIstTime());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (districtBoxRef.current && !districtBoxRef.current.contains(target)) {
        setDistrictMenuOpen(false);
      }
      if (hcBoxRef.current && !hcBoxRef.current.contains(target)) {
        setHcMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDistrictMenuOpen(false);
        setHcMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const activeState = findStateOrUtByDistrict(selectedDistrict);
  const activeDistrictName = selectedDistrict.split(',')[0].trim();
  const isActiveBenchmark = activeState.districts.some(
    (d) => d.id === selectedDistrict && d.isFlagshipBenchmark,
  );

  const districtOptions = useMemo(() => {
    const q = districtSearch.trim().toLowerCase();
    if (!q) {
      return activeState.districts;
    }
    return ALL_DISTRICTS.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.stateOrUt.toLowerCase().includes(q),
    ).slice(0, 40);
  }, [activeState.districts, districtSearch]);

  const effectiveHcId =
    selectedFacilityId ??
    (userRole === 'phc-pharmacist' ? activePhcId : null);

  const selectedHcSummary = useMemo(
    () =>
      effectiveHcId
        ? facilitySummaries.find((s) => s.facility.facilityId === effectiveHcId) ??
          null
        : null,
    [effectiveHcId, facilitySummaries],
  );

  const filteredFacilities = useMemo(() => {
    const q = hcSearch.trim().toLowerCase();
    return facilitySummaries.filter((s) => {
      if (selectedBlock && s.facility.block !== selectedBlock) {
        return false;
      }
      if (!q) return true;
      return (
        s.facility.facilityId.toLowerCase().includes(q) ||
        s.facility.name.toLowerCase().includes(q) ||
        s.facility.type.toLowerCase().includes(q) ||
        s.facility.block.toLowerCase().includes(q)
      );
    });
  }, [hcSearch, facilitySummaries, selectedBlock]);

  const handleStateChange = (stateName: string) => {
    const entry = findStateOrUtByName(stateName);
    if (entry.districts.length > 0) {
      onDistrictChange(entry.districts[0].id);
    }
  };

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
      {/* Institutional e-Aushadhi / DVDMS Portal Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#F8FAFC] px-6 py-1.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-2 font-semibold text-[#0F172A]">
          <span className="inline-block h-2 w-2 rounded-full bg-[#0F766E]" />
          <span>{t(language, 'portalTitle')}</span>
          <span className="text-slate-400">/</span>
          <span className="text-[#0F766E]">{activeState.name}</span>
          <span className="text-slate-400">/</span>
          <span>{activeDistrictName}</span>
          {selectedHcSummary && (
            <>
              <span className="text-slate-400">/</span>
              <span className="font-mono text-[#0F766E]">
                {selectedHcSummary.facility.facilityId} ({selectedHcSummary.facility.name})
              </span>
            </>
          )}
        </div>
        <div className="font-mono text-[10px] font-semibold text-slate-500">
          {activeState.governanceProfile.procurementAgency} ·{' '}
          {activeState.governanceProfile.districtApprovingOfficer}
        </div>
      </div>

      {/* Row 1: State/UT -> District -> Health Centre + Sim Clock + Synthetic Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-6 pt-2">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
          {/* State / UT Selector */}
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
            <label
              htmlFor="state-ut-selector"
              className="text-[11px] font-semibold uppercase tracking-wider text-slate-500"
            >
              {t(language, 'stateUtLabel')}
            </label>
            <select
              id="state-ut-selector"
              value={activeState.name}
              onChange={(e) => handleStateChange(e.target.value)}
              className="max-w-[165px] rounded border border-slate-300 bg-[#F8FAFC] px-2 py-1 text-xs font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            >
              <optgroup label="States (28)">
                {INDIA_STATES_AND_UTS.filter(
                  (s) => s.entityType === 'State',
                ).map((s) => (
                  <option key={s.code} value={s.name}>
                    {s.name} ({s.districts.length})
                  </option>
                ))}
              </optgroup>
              <optgroup label="Union Territories (8)">
                {INDIA_STATES_AND_UTS.filter(
                  (s) => s.entityType === 'Union Territory',
                ).map((s) => (
                  <option key={s.code} value={s.name}>
                    {s.name} (UT · {s.districts.length})
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {/* Searchable District Combobox */}
          <div ref={districtBoxRef} className="relative flex items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {t(language, 'districtLabel')}
            </span>
            <button
              type="button"
              id="district-selector"
              aria-haspopup="listbox"
              aria-expanded={districtMenuOpen}
              onClick={() => {
                setDistrictMenuOpen((prev) => !prev);
                setHcMenuOpen(false);
              }}
              className="inline-flex max-w-[180px] items-center justify-between gap-1.5 rounded border border-slate-300 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#0F172A] hover:bg-slate-100 focus:border-[#0F766E] focus:outline-none"
            >
              <span className="truncate">
                {activeDistrictName}
                {isActiveBenchmark ? ' ★' : ''}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            </button>

            {districtMenuOpen && (
              <div className="absolute left-0 top-full z-30 mt-1 w-72 rounded border border-slate-300 bg-white shadow-lg">
                <div className="border-b border-slate-200 p-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      autoFocus
                      value={districtSearch}
                      onChange={(e) => setDistrictSearch(e.target.value)}
                      placeholder={t(language, 'searchDistrictsPlaceholder')}
                      aria-label="Search districts across India"
                      className="w-full rounded border border-slate-300 bg-[#F8FAFC] py-1 pl-7 pr-2 text-xs text-[#0F172A] focus:border-[#0F766E] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="mt-1 text-[10px] text-slate-500">
                    {districtSearch.trim()
                      ? `All-India matches (${districtOptions.length} of ${ALL_DISTRICTS.length})`
                      : `${activeState.name} (${activeState.districts.length} districts)`}
                  </div>
                </div>
                <ul
                  role="listbox"
                  aria-label="District options"
                  className="max-h-60 overflow-y-auto divide-y divide-slate-100 py-1 text-xs"
                >
                  {districtOptions.length === 0 ? (
                    <li className="px-3 py-2 text-slate-500">
                      No matching district found.
                    </li>
                  ) : (
                    districtOptions.map((d) => {
                      const isSel = d.id === selectedDistrict;
                      return (
                        <li key={d.id}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={isSel}
                            onClick={() => {
                              onDistrictChange(d.id);
                              setDistrictMenuOpen(false);
                              setDistrictSearch('');
                            }}
                            className={`flex w-full items-center justify-between px-3 py-1.5 text-left hover:bg-slate-50 ${
                              isSel
                                ? 'bg-[#F0FDFA] font-bold text-[#0F766E]'
                                : 'text-[#0F172A]'
                            }`}
                          >
                            <span className="truncate">
                              {d.name}
                              {districtSearch.trim() ? (
                                <span className="ml-1 text-[10px] font-normal text-slate-500">
                                  · {d.stateOrUt}
                                </span>
                              ) : null}
                            </span>
                            {d.isFlagshipBenchmark && (
                              <span className="ml-1.5 shrink-0 rounded border border-[#BBF7D0] bg-[#F0FDF4] px-1 py-0.5 text-[9px] font-bold text-[#15803D]">
                                Benchmark
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })
                  )}
                </ul>
              </div>
            )}
          </div>

          {/* City / Block Selector */}
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="block-selector"
              className="text-[11px] font-semibold uppercase tracking-wider text-slate-500"
            >
              City / Block
            </label>
            <select
              id="block-selector"
              value={selectedBlock ?? ''}
              onChange={(e) =>
                onSelectBlock(e.target.value ? e.target.value : null)
              }
              className="max-w-[155px] rounded border border-slate-300 bg-[#F8FAFC] px-2 py-1 text-xs font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            >
              <option value="">All Cities / Blocks ({blockOptions.length})</option>
              {blockOptions.map((blk) => (
                <option key={blk} value={blk}>
                  {blk}
                </option>
              ))}
            </select>
          </div>

          {/* Searchable Health Centre (HC) Selector */}
          <div ref={hcBoxRef} className="relative flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {t(language, 'healthCentreLabel')}
            </span>
            <button
              type="button"
              id="health-centre-selector"
              aria-haspopup="listbox"
              aria-expanded={hcMenuOpen}
              onClick={() => {
                setHcMenuOpen((prev) => !prev);
                setDistrictMenuOpen(false);
              }}
              className={`inline-flex max-w-[215px] items-center justify-between gap-1.5 rounded border px-2.5 py-1 text-xs font-semibold focus:border-[#0F766E] focus:outline-none ${
                selectedHcSummary
                  ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                  : 'border-slate-300 bg-[#F8FAFC] text-[#0F172A] hover:bg-slate-100'
              }`}
            >
              <span className="truncate">
                {selectedHcSummary
                  ? `${selectedHcSummary.facility.facilityId} · ${selectedHcSummary.facility.name} (${selectedHcSummary.daysOfCover}d)`
                  : t(language, 'allDistrictFacilities')}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0" />
            </button>

            {hcMenuOpen && (
              <div className="absolute left-0 top-full z-30 mt-1 w-80 rounded border border-slate-300 bg-white shadow-lg">
                <div className="border-b border-slate-200 p-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      autoFocus
                      value={hcSearch}
                      onChange={(e) => setHcSearch(e.target.value)}
                      placeholder={t(language, 'searchHealthCentresPlaceholder')}
                      aria-label="Search health centres in active district"
                      className="w-full rounded border border-slate-300 bg-[#F8FAFC] py-1 pl-7 pr-2 text-xs text-[#0F172A] focus:border-[#0F766E] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
                <ul
                  role="listbox"
                  aria-label="Health Centre options"
                  className="max-h-64 overflow-y-auto divide-y divide-slate-100 py-1 text-xs"
                >
                  <li>
                    <button
                      type="button"
                      role="option"
                      aria-selected={effectiveHcId === null}
                      onClick={() => {
                        onSelectFacility(null);
                        setHcMenuOpen(false);
                        setHcSearch('');
                      }}
                      className={`flex w-full items-center justify-between px-3 py-2 text-left hover:bg-slate-50 ${
                        effectiveHcId === null
                          ? 'bg-[#F0FDFA] font-bold text-[#0F766E]'
                          : 'font-semibold text-[#0F172A]'
                      }`}
                    >
                      <span>{t(language, 'allDistrictFacilities')}</span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {facilitySummaries.length} nodes
                      </span>
                    </button>
                  </li>
                  {filteredFacilities.map((summary) => {
                    const isSel = effectiveHcId === summary.facility.facilityId;
                    const style = RISK_TIER_STYLES[summary.riskTier];
                    return (
                      <li key={summary.facility.facilityId}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={isSel}
                          onClick={() => {
                            onSelectFacility(summary.facility.facilityId);
                            setHcMenuOpen(false);
                            setHcSearch('');
                          }}
                          className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-slate-50 ${
                            isSel ? 'bg-[#F0FDFA]' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[11px] font-bold text-[#0F172A]">
                                {summary.facility.facilityId}
                              </span>
                              <span className="truncate font-semibold text-[#0F172A]">
                                {summary.facility.name}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {summary.facility.type} ·{' '}
                              {summary.usableUnits.toLocaleString()} usable
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${style.badgeClasses}`}
                          >
                            {summary.daysOfCover}d
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          <div className="hidden h-5 w-px bg-slate-200 xl:block" />

          {/* Compact Sim Clock with YYYY-MM-DD + Calendar + Live IST */}
          <div className="flex flex-wrap items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {t(language, 'simClockLabel')}
            </span>

            <div className="relative flex items-center gap-1.5 rounded border border-slate-300 bg-[#F8FAFC] px-2 py-1 hover:bg-slate-100">
              <span className="font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                {simDate}
              </span>
              <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-700">
                T+{dayOffset}d
              </span>
              <input
                type="date"
                aria-label={t(language, 'simCalendarLabel')}
                min={BASE_SIM_DATE}
                max={MAX_SIM_DATE}
                value={simDate}
                onClick={(e) => {
                  try {
                    (
                      e.currentTarget as HTMLInputElement & {
                        showPicker?: () => void;
                      }
                    ).showPicker?.();
                  } catch {
                    // Fallback when browser blocks programmatic picker
                  }
                }}
                onChange={(e) => {
                  if (e.target.value) onSelectSimDate(e.target.value);
                }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>

            <button
              type="button"
              onClick={onStepDay}
              disabled={dayOffset >= MAX_SIM_DAY_OFFSET}
              className="inline-flex items-center gap-1 rounded border border-[#0F766E] bg-[#0F766E] px-2 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <StepForward className="h-3.5 w-3.5" />
              <span>{t(language, 'stepDayBtn')}</span>
            </button>

            <div className="inline-flex items-center overflow-hidden rounded border border-slate-300 bg-white">
              <button
                type="button"
                onClick={() => onJumpDays(7)}
                disabled={dayOffset >= MAX_SIM_DAY_OFFSET}
                title="Advance simulation clock by +7 days"
                className="border-r border-slate-200 px-2 py-1 text-[11px] font-semibold tabular-nums text-[#0F172A] transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                +7d
              </button>
              <button
                type="button"
                onClick={() => onJumpDays(14)}
                disabled={dayOffset >= MAX_SIM_DAY_OFFSET}
                title="Advance simulation clock by +14 days"
                className="px-2 py-1 text-[11px] font-semibold tabular-nums text-[#0F172A] transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                +14d
              </button>
            </div>

            <button
              type="button"
              onClick={onResetSimulation}
              disabled={!canReset && dayOffset === 0}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t(language, 'resetSimBtn')}</span>
            </button>

            <div
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-[#F8FAFC] px-2 py-1 font-mono text-[11px] tabular-nums text-slate-600"
              title="Live Indian Standard Time (Asia/Kolkata)"
            >
              <Clock className="h-3 w-3 text-[#0F766E]" />
              <span className="font-semibold text-slate-500">
                {t(language, 'istClockLabel')}:
              </span>
              <span className="font-semibold text-[#0F172A]">{istTime} IST</span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center">
          <div
            className="inline-flex items-center gap-1.5 rounded border-2 border-[#B45309] bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-bold tracking-wider text-[#B45309]"
            role="status"
            aria-label="Synthetic Data Digital Twin Active"
          >
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            <span>{t(language, 'syntheticBadge')}</span>
          </div>
        </div>
      </div>

      {/* Row 2: Role Switch + Live Stream Telemetry + 11-Language Switcher */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 py-2">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <UserCog className="h-3.5 w-3.5 text-[#0F766E]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {t(language, 'roleLabel')}
            </span>
            <select
              aria-label="Active Console Role"
              value={userRole}
              onChange={(e) => onRoleChange(e.target.value as ConsoleRole)}
              className="rounded border border-slate-300 bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            >
              <option value="district-officer">
                {t(language, 'roleDistrictOfficer')}
              </option>
              <option value="phc-pharmacist">
                {t(language, 'rolePhcPharmacist')}
              </option>
            </select>
          </div>

          {userRole === 'phc-pharmacist' && (
            <select
              aria-label="Active PHC Selector"
              value={activePhcId}
              onChange={(e) => onChangePhcId(e.target.value)}
              className="rounded border border-[#0F766E] bg-[#F0FDFA] px-2 py-1 font-mono text-xs font-bold text-[#0F766E] focus:outline-none"
            >
              {phcIds.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          )}

          <div className="hidden h-4 w-px bg-slate-200 sm:block" />

          <button
            type="button"
            onClick={onOpenLoginModal}
            className="inline-flex items-center gap-1.5 rounded border border-[#0F766E] bg-[#F0FDFA] px-2.5 py-1 text-xs font-semibold text-[#0F766E] transition-colors hover:bg-[#CCFBF1]"
            title={`${currentOfficer.displayName} (${currentOfficer.abdmHprId})`}
          >
            <UserCheck className="h-3.5 w-3.5 shrink-0" />
            <span className="font-mono font-bold">{currentOfficer.userId}</span>
            <span className="hidden text-slate-500 md:inline">
              · {currentOfficer.facilityScope}
            </span>
            <LogIn className="h-3 w-3 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50"
            title="Sign out to Institutional Login Gate"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0 text-slate-600" />
            <span>Sign Out / Switch</span>
          </button>

          <div className="hidden h-4 w-px bg-slate-200 sm:block" />

          <button
            type="button"
            onClick={onToggleLiveStream}
            aria-pressed={liveStreamEnabled}
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-semibold transition-colors ${
              liveStreamEnabled
                ? 'border-[#15803D] bg-[#F0FDF4] text-[#15803D]'
                : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Radio
              className={`h-3.5 w-3.5 ${
                liveStreamEnabled ? 'animate-pulse text-[#15803D]' : 'text-slate-400'
              }`}
            />
            <span>
              {t(language, 'liveStreamLabel')}:{' '}
              {liveStreamEnabled
                ? t(language, 'liveStreamOn')
                : t(language, 'liveStreamOff')}
            </span>
          </button>

          {liveStreamEnabled && lastStreamPulse && (
            <span className="font-mono text-[10px] text-[#15803D]">
              Sync: {lastStreamPulse}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <Languages className="h-3.5 w-3.5 text-[#0F766E]" />
          <label
            htmlFor="language-switcher"
            className="text-[11px] font-semibold uppercase tracking-wider text-slate-500"
          >
            {t(language, 'langLabel')}
          </label>
          <select
            id="language-switcher"
            value={language}
            onChange={(e) => onLanguageChange(e.target.value as LanguageCode)}
            className="rounded border border-slate-300 bg-[#F8FAFC] px-2 py-1 text-xs font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.nativeLabel} ({lang.englishName})
              </option>
            ))}
          </select>
        </div>
      </div>
    </header>
  );
};
