import {DistrictStory, StaffAccess} from './DistrictStory';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Building2,
  ClipboardList,
  Globe2,
  Languages,
  RefreshCw,
  Shield,
  Truck,
} from 'lucide-react';
import {
  adjustFacilityStock,
  approveTransfer,
  dispatchTransport,
  fetchAuditRecords,
  fetchCmoOverview,
  fetchDistrictFacilities,
  fetchDistrictStock,
  fetchFacilityIndents,
  fetchGovReadiness,
  fetchIndiaDirectory,
  importFacilitiesFile,
  importStockSnapshot,
  loginFacilityUser,
  receiveTransport,
  rejectTransfer,
  runCmoOptimizer,
} from './api/client';
import { LocaleCode, SUPPORTED_LOCALES, t } from './i18n/locales';
import { AuditSection } from './sections/AuditSection';
import { CmoSection } from './sections/CmoSection';
import { FacilitySection } from './sections/FacilitySection';
import { GovInvolvementSection } from './sections/GovInvolvementSection';
import { TransportSection } from './sections/TransportSection';
import {
  AuditRecordItem,
  BenchmarkSummary,
  CmoOverviewResponse,
  DistrictStockResponse,
  GeoFacility,
  GovReadinessResponse,
  IndentRequestItem,
  IndiaDirectorySummary,
  ROLE_PROFILES,
  RoleCode,
  SectionId,
  StockBatchItem,
  TransferRouteItem,
} from './types/domain';

const LANG_KEY = 'ayugrid_lang_v3';

function readStoredLocale(): LocaleCode {
  try {
    return (localStorage.getItem(LANG_KEY) as LocaleCode) || 'en';
  } catch {
    return 'en';
  }
}

export function App() {
  const [journey,setJourney]=useState('');
  const [activeSection, setActiveSection] = useState<SectionId>('cmo');
  const [locale, setLocale] = useState<LocaleCode>(() => readStoredLocale());
  const [selectedState, setSelectedState] = useState<string>('Karnataka');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('Raichur');
  const [activeFacilityCode, setActiveFacilityCode] = useState<string>('ALL');
  const [staff,setStaff] = useState<RoleCode|null>(null);
  useEffect(()=>{
    const refresh=()=>fetch('/api/session',{cache:'no-store'}).then(r=>r.json()).then(x=>setStaff(x.role)).catch(()=>setStaff(null));
    void refresh();
    window.addEventListener('focus',refresh);
    const timer=setInterval(refresh,60000);
    return ()=>{window.removeEventListener('focus',refresh);clearInterval(timer)};
  },[]);

  const [directory, setDirectory] = useState<IndiaDirectorySummary | null>(null);
  const [readiness, setReadiness] = useState<GovReadinessResponse | null>(null);
  const [facilities, setFacilities] = useState<GeoFacility[]>([]);
  const [stockData, setStockData] = useState<DistrictStockResponse | null>(null);
  const [indents, setIndents] = useState<IndentRequestItem[]>([]);
  const [cmoOverview, setCmoOverview] = useState<CmoOverviewResponse | null>(null);
  const [benchmark, setBenchmark] = useState<BenchmarkSummary | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditRecordItem[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isOptimizing, setIsOptimizing] = useState<boolean>(false);
  const [uploadReport, setUploadReport] = useState<{
    filename: string;
    message: string;
    rejected_rows: number;
    duplicate_upload: boolean;
    errors: { row_number: number; reason: string }[];
  } | null>(null);
  const [facilityImportMsg, setFacilityImportMsg] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);

  const [auditDistrictScope, setAuditDistrictScope] = useState<'DISTRICT' | 'ALL'>('DISTRICT');
  const [sseConnected, setSseConnected] = useState<boolean>(false);
  const [liveToast, setLiveToast] = useState<string | null>(null);
  const loadReqIdRef = useRef<number>(0);

  const role = staff ? ROLE_PROFILES[staff] : {...ROLE_PROFILES['USR-PHC-04'],roleTitle:'Visitor',canReceive:false,canAdjustStock:false};

  const loadDirectoryAndGov = useCallback(async () => {
    const [dir, gov] = await Promise.all([fetchIndiaDirectory(), fetchGovReadiness()]);
    setDirectory(dir);
    setReadiness(gov);
  }, []);

  const loadWorkspace = useCallback(async () => {
    const reqId = ++loadReqIdRef.current;
    setIsLoading(true);
    try {
      const districtQuery = auditDistrictScope === 'DISTRICT' ? selectedDistrict : 'ALL';
      const [facs, stock, indList, cmo, logs] = await Promise.all([
        fetchDistrictFacilities(selectedState, selectedDistrict),
        fetchDistrictStock(selectedState, selectedDistrict),
        fetchFacilityIndents(selectedState, selectedDistrict),
        fetchCmoOverview(selectedState, selectedDistrict),
        fetchAuditRecords('ALL', districtQuery),
      ]);
      if (reqId !== loadReqIdRef.current) return;
      setFacilities(facs);
      setStockData(stock);
      setIndents(indList);
      setCmoOverview(cmo);
      setAuditLogs(logs);
      setBanner((prev) => (prev?.kind === 'error' ? null : prev));
    } catch (err) {
      if (reqId !== loadReqIdRef.current) return;
      setBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to load district workspace',
      });
    } finally {
      if (reqId === loadReqIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [selectedState, selectedDistrict, auditDistrictScope]);

  const loadWorkspaceRef = useRef(loadWorkspace);
  loadWorkspaceRef.current = loadWorkspace;
  const selectedDistrictRef = useRef(selectedDistrict);
  selectedDistrictRef.current = selectedDistrict;

  useEffect(() => {
    void loadDirectoryAndGov();
  }, [loadDirectoryAndGov]);

  useEffect(() => {
    void loadWorkspace();
    const timer = window.setInterval(() => {
      void loadWorkspace();
    }, 45000);
    return () => window.clearInterval(timer);
  }, [loadWorkspace]);

  useEffect(() => {
    const isLocalHost =
      window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';

    if (isLocalHost) {
      const es = new EventSource('/api/events/stream');
      es.onopen = () => setSseConnected(true);
      es.onerror = () => setSseConnected(false);
      es.onmessage = (event) => {
        setSseConnected(true);
        try {
          const data = JSON.parse(event.data) as {
            event_type?: string;
            district?: string;
            summary?: string;
          };
          if (data.event_type && data.event_type !== 'CONNECTED') {
            const activeDist = selectedDistrictRef.current.toLowerCase();
            const evtDist = (data.district || '').toLowerCase();
            if (!evtDist || evtDist === 'all' || evtDist.includes(activeDist)) {
              setLiveToast(`${data.event_type}: ${data.summary ?? 'Ledger updated'}`);
              void loadWorkspaceRef.current();
            }
          }
        } catch {
          // Ignore malformed SSE packets
        }
      };
      return () => {
        es.close();
        setSseConnected(false);
      };
    }

    // Public tunnel / edge proxy mode: poll O(1) sequence endpoint to avoid 5-minute SSE idle drops
    let cancelled = false;
    let lastSeq: number | null = null;
    const pollStatus = async () => {
      try {
        const res = await fetch('/api/events/status', { cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          seq?: number;
          event_type?: string;
          district?: string;
          summary?: string;
        };
        setSseConnected(true);
        const seq = typeof data.seq === 'number' ? data.seq : 0;
        if (lastSeq !== null && seq > lastSeq && data.event_type && data.event_type !== 'CONNECTED') {
          const activeDist = selectedDistrictRef.current.toLowerCase();
          const evtDist = (data.district || '').toLowerCase();
          if (!evtDist || evtDist === 'all' || evtDist.includes(activeDist)) {
            setLiveToast(`${data.event_type}: ${data.summary ?? 'Ledger updated'}`);
            void loadWorkspaceRef.current();
          }
        }
        lastSeq = seq;
      } catch {
        if (!cancelled) setSseConnected(false);
      }
    };
    void pollStatus();
    const statusTimer = window.setInterval(() => void pollStatus(), 5000);
    return () => {
      cancelled = true;
      window.clearInterval(statusTimer);
      setSseConnected(false);
    };
  }, []);

  useEffect(() => {
    if (!liveToast) return;
    const timer = window.setTimeout(() => setLiveToast(null), 7000);
    return () => window.clearTimeout(timer);
  }, [liveToast]);

  const allStatesAndUts = useMemo(
    () => [...(directory?.states ?? []), ...(directory?.union_territories ?? [])],
    [directory],
  );

  const districtsForState = useMemo(() => {
    const found = allStatesAndUts.find((s) => s.name === selectedState);
    return found?.districts ?? ['Raichur'];
  }, [allStatesAndUts, selectedState]);

  const handleSelectLocale = (next: LocaleCode) => {
    setLocale(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // ignore
    }
  };

  const handleStateChange = (nextState: string) => {
    setSelectedState(nextState);
    const found = allStatesAndUts.find((s) => s.name === nextState);
    setSelectedDistrict(found?.districts[0] ?? 'Raichur');
    setActiveFacilityCode('ALL');
    setBenchmark(null);
  };

  const handleDirectLogin = async (
    facilityCode: string,
    nextRole: RoleCode,
    officerName?: string,
  ) => {
    try {
      const res = await loginFacilityUser({
        state: selectedState,
        district: selectedDistrict,
        facility_code: facilityCode,
        role_code: nextRole,
        officer_name: officerName,
      });

      setActiveFacilityCode(res.facility_code);
      setBanner({
        kind: 'info',
        text: `Signed in: ${res.officer_name} (${res.role_code} · ${res.facility_code})`,
      });
      await loadWorkspace();
    } catch (err) {
      setBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Login failed',
      });
    }
  };

  const handleAdjustStock = async (
    batch: StockBatchItem,
    delta: number,
    reason: string,
  ) => {
    try {
      await adjustFacilityStock({
        state: selectedState,
        district: selectedDistrict,
        facility_code: batch.facility_code,
        edl_code: batch.edl_code,
        batch_no: batch.batch_no,
        delta_units: delta,
        actor_id: role.userId,
        actor_role: role.roleTitle,
        reason,
      });
      await loadWorkspace();
    } catch (err) {
      setBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Stock adjustment failed',
      });
    }
  };

  const handleUploadStockCsv = async (file: File) => {
    try {
      const res = await importStockSnapshot(file, selectedState, selectedDistrict, role);
      setUploadReport(res);
      setBanner({
        kind: res.duplicate_upload || res.rejected_rows > 0 ? 'error' : 'info',
        text: res.message,
      });
      await loadWorkspace();
    } catch (err) {
      setBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Stock import failed',
      });
    }
  };

  const handleUploadFacilitiesFile = async (file: File) => {
    try {
      const res = await importFacilitiesFile(file, selectedState, selectedDistrict, role);
      setFacilityImportMsg(res.message);
      await loadWorkspace();
    } catch (err) {
      setBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Facility import failed',
      });
    }
  };

  const handleRunOptimizer = async () => {
    setIsOptimizing(true);
    try {
      const res = await runCmoOptimizer(selectedState, selectedDistrict, role);
      setBenchmark(res.benchmark);
      setBanner({
        kind: 'info',
        text: `OR-Tools planned ${res.benchmark.joint_allocated_units} units across ${res.eligible_count} route(s) (${res.held_count} held).`,
      });
      await loadWorkspace();
    } catch (err) {
      setBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Optimization failed',
      });
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleApprove = async (order: TransferRouteItem) => {
    try {
      await approveTransfer(order.id, order.offered_units, role);
      await loadWorkspace();
    } catch (err) {
      setBanner({ kind: 'error', text: err instanceof Error ? err.message : 'Approve failed' });
    }
  };

  const handleReject = async (order: TransferRouteItem) => {
    try {
      await rejectTransfer(order.id, role);
      await loadWorkspace();
    } catch (err) {
      setBanner({ kind: 'error', text: err instanceof Error ? err.message : 'Reject failed' });
    }
  };

  const handleDispatch = async (order: TransferRouteItem) => {
    try {
      const carrier =
        order.transport_mode === 'COLD_CHAIN_VAN'
          ? 'Cold-Chain Van 2-8C (KA-36-G-0114)'
          : 'District Supply Van (KA-36-G-0208)';
      await dispatchTransport(order.id, carrier, role);
      await loadWorkspace();
    } catch (err) {
      setBanner({ kind: 'error', text: err instanceof Error ? err.message : 'Dispatch failed' });
    }
  };

  const handleReceive = async (order: TransferRouteItem, units: number) => {
    try {
      await receiveTransport(order.id, units, role);
      await loadWorkspace();
    } catch (err) {
      setBanner({ kind: 'error', text: err instanceof Error ? err.message : 'Receipt failed' });
    }
  };

  const sections: {
    id: SectionId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'facility', label: t(locale, 'tabFacility'), icon: Building2 },
    { id: 'cmo', label: t(locale, 'tabCmo'), icon: Shield },
    { id: 'transport', label: t(locale, 'tabTransport'), icon: Truck },
    { id: 'audit', label: t(locale, 'tabAudit'), icon: ClipboardList },
    { id: 'gov', label: t(locale, 'tabGov'), icon: Globe2 },
  ];

  return (
    <div className="console min-h-screen">
      {/* Top Navy Bar + 5 Dedicated Section Tabs */}
      <header className="sticky top-0 z-20 border-b border-slate-300 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0F2942] px-6 py-2.5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded border border-teal-400/50 bg-[#0F766E]">
              <Activity className="h-4 w-4 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white">
                AyuGrid <span>{locale==='en'?'District medicine network':t(locale, 'appTitle')}</span>
              </h1>
              <p className="text-[11px] text-slate-300">{t(locale, 'appSubtitle')}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div
              className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 font-mono text-[10px] font-bold ${
                sseConnected
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border-amber-400/50 bg-amber-500/20 text-amber-200'
              }`}
              title="Real-Time Server-Sent Events (SSE) Ledger Stream"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  sseConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              <span>{sseConnected ? 'CONNECTED' : 'SYNCING'}</span>
            </div>

            <StaffAccess role={staff} change={r=>{setStaff(r);setActiveFacilityCode('ALL');setBanner(null)}}/>
            <div className="inline-flex items-center gap-1.5 rounded border border-white/25 bg-white/10 px-2 py-1">
              <Languages className="h-3.5 w-3.5 text-teal-300" />
              <select
                aria-label="Select regional language"
                value={locale}
                onChange={(e) => handleSelectLocale(e.target.value as LocaleCode)}
                className="rounded bg-[#0F2942] px-1.5 py-0.5 text-[11px] font-semibold text-white focus:outline-none"
              >
                {SUPPORTED_LOCALES.map((loc) => (
                  <option key={loc.code} value={loc.code}>
                    {loc.nativeLabel} ({loc.label})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Location Cascade + 5 Section Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F4F6F9] px-6 py-2">
          <nav className="flex flex-wrap items-center gap-1.5" aria-label="Primary sections">
            {sections.map((sec) => {
              const Icon = sec.icon;
              const active = activeSection === sec.id;
              return (
                <button
                  key={sec.id} aria-current={active?'page':undefined}
                  type="button"
                  onClick={() => {setActiveSection(sec.id);window.scrollTo(0,0)}}
                  className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold transition-colors ${
                    active
                      ? 'border-[#0F2942] bg-[#0F2942] text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{sec.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label="Select State or UT"
              value={selectedState}
              onChange={(e) => handleStateChange(e.target.value)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-[#0F172A]"
            >
              {allStatesAndUts.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name} ({s.entity_type === 'Union Territory' ? 'UT' : 'State'})
                </option>
              ))}
            </select>

            <select
              aria-label="Select District"
              value={selectedDistrict}
              onChange={(e) => {
                setSelectedDistrict(e.target.value);
                setActiveFacilityCode('ALL');
                setBenchmark(null);
              }}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-[#0F172A]"
            >
              {districtsForState.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void loadWorkspace()}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{t(locale, 'btnRefresh')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 p-6">
        {liveToast && (
          <div className="flex items-center justify-between rounded border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-950">
            <span>Live SSE Sync: {liveToast}</span>
            <button
              type="button"
              onClick={() => setLiveToast(null)}
              className="ml-4 font-bold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {banner && (
          <div
            className={`flex items-center justify-between rounded border px-4 py-2.5 text-xs font-semibold ${
              banner.kind === 'error'
                ? 'border-rose-300 bg-rose-50 text-rose-900'
                : 'border-teal-300 bg-teal-50 text-teal-900'
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="ml-4 font-bold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="text-xs font-semibold text-slate-600">Synthetic data only · {staff ? role.roleTitle : 'Visitor access · Sign in to change records.'}</div>
        {activeSection==='cmo' && <DistrictStory choice={journey} select={setJourney} district={selectedDistrict} data={cmoOverview?.district===selectedDistrict?cmoOverview:null} open={setActiveSection}/>}
        {/* Live KPI Strip */}
        <section className="totals grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" hidden={activeSection==='transport'}>
          <div className="rounded border border-slate-300 bg-white p-3">
            <div className="text-[11px] font-bold uppercase text-slate-500">
              {t(locale, 'kpiFacilities')}
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-[#0F2942]">
              {facilities.length}
            </div>
          </div>
          <div className="rounded border border-slate-300 bg-white p-3">
            <div className="text-[11px] font-bold uppercase text-slate-500">
              {t(locale, 'kpiUsable')}
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-[#0F2942]">
              {stockData?.total_usable_units ?? 0}
            </div>
          </div>
          <div className="rounded border border-slate-300 bg-white p-3">
            <div className="text-[11px] font-bold uppercase text-slate-500">
              {t(locale, 'kpiReserved')}
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-teal-700">
              {stockData?.total_reserved_units ?? 0}
            </div>
          </div>
          <div className="rounded border border-slate-300 bg-white p-3">
            <div className="text-[11px] font-bold uppercase text-slate-500">
              {t(locale, 'kpiCritical')}
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-rose-700">
              {stockData?.critical_batches ?? 0}
            </div>
          </div>
          <div className="rounded border border-slate-300 bg-white p-3">
            <div className="text-[11px] font-bold uppercase text-slate-500">
              {t(locale, 'kpiHeld')}
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-amber-700">
              {stockData?.held_or_expired_batches ?? 0}
            </div>
          </div>
          <div className="rounded border border-slate-300 bg-white p-3">
            <div className="text-[11px] font-bold uppercase text-slate-500">
              {t(locale, 'kpiPlans')}
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-[#0F2942]">
              {(cmoOverview?.transfers ?? []).filter((o) => o.status !== 'HELD').length} /{' '}
              {(cmoOverview?.transfers ?? []).filter((o) => o.status === 'HELD').length}
            </div>
          </div>
        </section>

        {activeSection === 'facility' && (
          <FacilitySection key={staff??"visitor"}
            stateName={selectedState}
            districtName={selectedDistrict}
            facilities={facilities}
            batches={stockData?.batches ?? []}
            indents={indents}
            medicines={stockData?.medicines ?? []}
            activeFacilityCode={activeFacilityCode}
            role={role}
            locale={locale}
            onDirectLogin={(f, r, n) => void handleDirectLogin(f, r, n)}
            onAdjustStock={(b, d, r) => void handleAdjustStock(b, d, r)}
            onUploadStockCsv={(f) => void handleUploadStockCsv(f)}
            onDataCommitted={() => void loadWorkspace()}
            uploadReport={uploadReport}
          />
        )}

        {activeSection === 'cmo' && (
          <CmoSection
            overview={cmoOverview}
            benchmark={benchmark}
            role={role}
            locale={locale}
            isOptimizing={isOptimizing}
            onRunOptimizer={() => void handleRunOptimizer()}
            onApprove={(o) => void handleApprove(o)}
            onReject={(o) => void handleReject(o)}
          />
        )}

        {activeSection === 'transport' && (
          <TransportSection choice={journey} select={setJourney} key={selectedState+selectedDistrict}
            facilities={facilities}
            transfers={cmoOverview?.district===selectedDistrict?cmoOverview.transfers:[]}
            role={role}
            activeFacilityCode={activeFacilityCode}
            locale={locale}
            onDispatch={(o) => void handleDispatch(o)}
            onReceive={(o, u) => void handleReceive(o, u)}
          />
        )}

        {activeSection === 'audit' && (
          <AuditSection
            logs={auditLogs}
            locale={locale}
            selectedDistrict={selectedDistrict}
            districtScope={auditDistrictScope}
            onDistrictScopeChange={setAuditDistrictScope}
          />
        )}

        {activeSection === 'gov' && (
          <GovInvolvementSection
            directory={directory}
            readiness={readiness}
            facilities={facilities}
            selectedState={selectedState}
            selectedDistrict={selectedDistrict}
            role={role}
            onSelectLocation={(st, dist) => {
              setSelectedState(st);
              setSelectedDistrict(dist);
              setActiveFacilityCode('ALL');
              setActiveSection('facility');
            }}
            onUploadFacilitiesFile={(f) => void handleUploadFacilitiesFile(f)}
            facilityImportMsg={facilityImportMsg}
          />
        )}
      </main>
    </div>
  );
}

export default App;
