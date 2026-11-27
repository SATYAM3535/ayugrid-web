import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BASE_SIM_DATE,
  CommittedOcrBatch,
  DispensingEvent,
  DistrictName,
  MAX_SIM_DAY_OFFSET,
  TwinTransferInstruction,
  computeDistrictKPIs,
  computeFacilitySummaries,
  daysBetweenIsoDates,
  simulateDistrictTwin,
} from './data/districtTwin';
import {
  ApprovalRecommendation,
  ApprovalStatus,
  AuditActionType,
  AuditLogEntry,
  SIMULATED_ACTOR_ROLE,
  computeTotalPhysicalUnits,
  formatRecommendationReason,
} from './engine/approvalWorkflow';
import { AuthRoleId, buildOfficerSession } from './engine/authGovernance';
import { TransferPlanItem } from './engine/optimizerFallback';
import { LanguageCode } from './i18n/translations';
import { LanguageProvider } from './i18n/LanguageContext';
import {
  loadPersistedSession,
  savePersistedSession,
} from './utils/persistence';
import { ModuleId } from './types/navigation';
import { Sidebar } from './components/Sidebar';
import { ConsoleRole, TopBar } from './components/TopBar';
import { LoginModal } from './components/LoginModal';
import { DistrictCommandCentre } from './components/DistrictCommandCentre';
import { FacilityInventory } from './components/FacilityInventory';
import { StockoutRiskRadar } from './components/StockoutRiskRadar';
import { BatchExpiryLedger } from './components/BatchExpiryLedger';
import { RedistributionOptimizer } from './components/RedistributionOptimizer';
import { ColdChainRoutes } from './components/ColdChainRoutes';
import { OutbreakSurgePlanner } from './components/OutbreakSurgePlanner';
import { AiOperationsCopilot } from './components/AiOperationsCopilot';
import { DataFeedsAudit } from './components/DataFeedsAudit';
import { PhcFieldDesk } from './components/PhcFieldDesk';

const PHC_IDS = [
  'PHC-01',
  'PHC-02',
  'PHC-03',
  'PHC-04',
  'PHC-05',
  'PHC-06',
  'PHC-07',
  'PHC-08',
  'PHC-09',
  'PHC-10',
];

export const App: React.FC = () => {
  const [initialSession] = useState(() => loadPersistedSession());

  const [selectedDistrict, setSelectedDistrict] = useState<DistrictName>(
    initialSession?.selectedDistrict ?? 'Raichur, Karnataka',
  );
  const [dayOffset, setDayOffset] = useState<number>(
    typeof initialSession?.dayOffset === 'number'
      ? Math.max(0, Math.min(MAX_SIM_DAY_OFFSET, initialSession.dayOffset))
      : 0,
  );
  const [activeModule, setActiveModule] = useState<ModuleId>('command-centre');
  const [userRole, setUserRole] = useState<ConsoleRole>(
    initialSession?.userRole ?? 'district-officer',
  );
  const [authRoleId, setAuthRoleId] = useState<AuthRoleId>(
    initialSession?.authRoleId ??
      (initialSession?.userRole === 'phc-pharmacist'
        ? 'phc-pharmacist'
        : 'cmho-officer'),
  );
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(
    Boolean(initialSession?.isAuthenticated),
  );
  const [loginModalOpen, setLoginModalOpen] = useState<boolean>(false);
  const [activePhcId, setActivePhcId] = useState<string>(
    initialSession?.activePhcId ?? 'PHC-04',
  );
  const [selectedBlock, setSelectedBlock] = useState<string | null>(null);
  const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(
    null,
  );
  const [language, setLanguage] = useState<LanguageCode>(
    initialSession?.language ?? 'en',
  );
  const [liveStreamEnabled, setLiveStreamEnabled] = useState<boolean>(false);
  const [lastStreamPulse, setLastStreamPulse] = useState<string | null>(null);

  const [committedOcrRecords, setCommittedOcrRecords] = useState<
    CommittedOcrBatch[]
  >(initialSession?.committedOcrRecords ?? []);
  const [approvalQueue, setApprovalQueue] = useState<ApprovalRecommendation[]>(
    initialSession?.approvalQueue ?? [],
  );
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>(
    initialSession?.auditLog ?? [],
  );
  const [dispensingEvents, setDispensingEvents] = useState<DispensingEvent[]>(
    initialSession?.dispensingEvents ?? [],
  );
  const [feedbackMessage, setFeedbackMessage] = useState<{
    type: 'ok' | 'blocked';
    text: string;
  } | null>(null);

  const queueRef = useRef<ApprovalRecommendation[]>(
    initialSession?.approvalQueue ?? [],
  );
  const seqRef = useRef<number>(
    (initialSession?.auditLog?.length ?? 0) +
      (initialSession?.approvalQueue?.length ?? 0) +
      (initialSession?.dispensingEvents?.length ?? 0) +
      10,
  );
  const streamTickRef = useRef<number>(0);

  // Persist operational twin state to browser localStorage (synthetic demo continuity)
  useEffect(() => {
    savePersistedSession({
      isAuthenticated,
      selectedDistrict,
      dayOffset,
      language,
      userRole,
      authRoleId,
      activePhcId,
      committedOcrRecords,
      approvalQueue,
      auditLog,
      dispensingEvents,
      savedAtIso: new Date().toISOString(),
    });
  }, [
    isAuthenticated,
    selectedDistrict,
    dayOffset,
    language,
    userRole,
    authRoleId,
    activePhcId,
    committedOcrRecords,
    approvalQueue,
    auditLog,
    dispensingEvents,
  ]);

  const transferInstructions: TwinTransferInstruction[] = useMemo(
    () =>
      approvalQueue.map((q) => ({
        district: q.district,
        originFacilityId: q.originFacilityId,
        destinationFacilityId: q.destinationFacilityId,
        medicineId: q.medicineId,
        batchNumber: q.batchNumber,
        expiryDate: q.expiryDate,
        quantity: q.quantity,
        status: q.status,
        approvedDayOffset: q.approvedDayOffset,
        receivedDayOffset: q.receivedDayOffset,
      })),
    [approvalQueue],
  );

  const twin = useMemo(
    () =>
      simulateDistrictTwin(
        selectedDistrict,
        dayOffset,
        committedOcrRecords,
        transferInstructions,
        dispensingEvents,
      ),
    [
      selectedDistrict,
      dayOffset,
      committedOcrRecords,
      transferInstructions,
      dispensingEvents,
    ],
  );

  const kpis = useMemo(() => computeDistrictKPIs(twin), [twin]);

  const facilitySummaries = useMemo(
    () => computeFacilitySummaries(twin, kpis),
    [twin, kpis],
  );

  const blockOptions = useMemo(
    () => Array.from(new Set(twin.facilities.map((f) => f.block))),
    [twin.facilities],
  );

  const currentOfficer = useMemo(
    () => buildOfficerSession(authRoleId, activePhcId),
    [authRoleId, activePhcId],
  );

  const committedCountForDistrict = useMemo(
    () =>
      committedOcrRecords.filter((c) => c.district === selectedDistrict).length,
    [committedOcrRecords, selectedDistrict],
  );

  // Live telemetry stream (OFF by default; ticks micro-dispensing every 4s when ON)
  useEffect(() => {
    if (!liveStreamEnabled) return undefined;

    const timer = window.setInterval(() => {
      streamTickRef.current += 1;
      const tick = streamTickRef.current;
      const phcId = PHC_IDS[tick % PHC_IDS.length];
      const candidates = kpis.facilityMedicineStatuses.filter(
        (s) => s.facilityId === phcId && s.usableStock >= 3,
      );
      if (candidates.length === 0) return;
      const target = candidates[tick % candidates.length];
      const qty = (tick % 3) + 1;
      const nowTime = new Date().toTimeString().slice(0, 8);

      setDispensingEvents((prev) => [
        {
          id: `STR-${tick}`,
          district: selectedDistrict,
          dayOffset,
          facilityId: phcId,
          medicineId: target.medicineId,
          quantity: qty,
          source: 'Live Stream',
          timestamp: `${twin.simDate} ${nowTime}`,
        },
        ...prev,
      ]);
      setLastStreamPulse(`${phcId} ${target.medicineId} -${qty} (${nowTime})`);
    }, 4000);

    return () => window.clearInterval(timer);
  }, [liveStreamEnabled, selectedDistrict, dayOffset, twin.simDate, kpis]);

  const appendAuditEntry = (params: {
    action: AuditActionType;
    rec: ApprovalRecommendation;
    beforeUnits: number;
    afterUnits: number;
    note: string;
  }) => {
    seqRef.current += 1;
    const delta = params.afterUnits - params.beforeUnits;
    const entry: AuditLogEntry = {
      eventId: `AUD-${String(seqRef.current).padStart(4, '0')}`,
      simTimestamp: `${twin.simDate}T10:${String(10 + (seqRef.current % 49)).padStart(2, '0')}:00+05:30`,
      district: selectedDistrict,
      actorRole: SIMULATED_ACTOR_ROLE,
      actorUserId: currentOfficer.userId,
      actorRoleTitle: currentOfficer.roleTitle,
      facilityScope: currentOfficer.facilityScope,
      action: params.action,
      recommendationId: params.rec.id,
      transferId: params.rec.transferId,
      originFacilityId: params.rec.originFacilityId,
      destinationFacilityId: params.rec.destinationFacilityId,
      medicineName: params.rec.medicineName,
      batchNumber: params.rec.batchNumber,
      quantity: params.rec.quantity,
      totalPhysicalBefore: params.beforeUnits,
      totalPhysicalAfter: params.afterUnits,
      conservationDelta: delta,
      conservationCheck:
        delta === 0
          ? 'CONSERVED (Δ 0 units)'
          : `DISCREPANCY (${delta > 0 ? '+' : ''}${delta})`,
      note: params.note,
    };
    setAuditLog((prev) => [entry, ...prev]);
  };

  const handleDistrictChange = (district: DistrictName) => {
    setSelectedDistrict(district);
    setSelectedBlock(null);
    setSelectedFacilityId(null);
    setFeedbackMessage(null);
  };

  const handleSelectBlock = (block: string | null) => {
    setSelectedBlock(block);
    setSelectedFacilityId(null);
  };

  const handleSignIn = (roleId: AuthRoleId, phcId?: string) => {
    setIsAuthenticated(true);
    setAuthRoleId(roleId);
    if (roleId === 'phc-pharmacist') {
      const targetPhc = phcId ?? activePhcId;
      setActivePhcId(targetPhc);
      setSelectedFacilityId(targetPhc);
      setUserRole('phc-pharmacist');
    } else {
      setUserRole('district-officer');
    }
    setFeedbackMessage(null);
  };

  const handleSignOut = () => {
    setIsAuthenticated(false);
    setLoginModalOpen(false);
  };

  const handleRoleChange = (role: ConsoleRole) => {
    setUserRole(role);
    if (role === 'phc-pharmacist') {
      setAuthRoleId('phc-pharmacist');
    } else if (authRoleId === 'phc-pharmacist') {
      setAuthRoleId('cmho-officer');
    }
  };

  const handleSelectHealthCentre = (facilityId: string | null) => {
    setSelectedFacilityId(facilityId);
    if (facilityId === null) {
      return;
    }
    if (facilityId.startsWith('PHC-')) {
      setActivePhcId(facilityId);
      if (userRole === 'district-officer') {
        setActiveModule('command-centre');
      }
      return;
    }
    setUserRole('district-officer');
    setActiveModule('command-centre');
  };

  const handleStepDay = () => {
    setDayOffset((prev) => Math.min(MAX_SIM_DAY_OFFSET, prev + 1));
  };

  const handleSelectSimDate = (isoDate: string) => {
    const delta = daysBetweenIsoDates(BASE_SIM_DATE, isoDate);
    setDayOffset(Math.max(0, Math.min(MAX_SIM_DAY_OFFSET, delta)));
  };

  const handleJumpDays = (delta: number) => {
    setDayOffset((prev) => Math.max(0, Math.min(MAX_SIM_DAY_OFFSET, prev + delta)));
  };

  const handleResetSimulation = () => {
    setDayOffset(0);
    setCommittedOcrRecords([]);
    setDispensingEvents([]);
    setLiveStreamEnabled(false);
    setLastStreamPulse(null);
    queueRef.current = [];
    setApprovalQueue([]);
    setAuditLog([]);
    setFeedbackMessage(null);
  };

  const canReset =
    dayOffset > 0 ||
    committedOcrRecords.length > 0 ||
    approvalQueue.length > 0 ||
    auditLog.length > 0 ||
    dispensingEvents.length > 0;

  const handleCommitOcrRecords = (records: CommittedOcrBatch[]) => {
    setCommittedOcrRecords((prev) => [...prev, ...records]);
  };

  const handleRecordDispensing = (
    facilityId: string,
    medicineId: string,
    quantity: number,
  ) => {
    seqRef.current += 1;
    const nowTime = new Date().toTimeString().slice(0, 8);
    setDispensingEvents((prev) => [
      {
        id: `DSP-${seqRef.current}`,
        district: selectedDistrict,
        dayOffset,
        facilityId,
        medicineId,
        quantity,
        source: 'PHC Field Desk',
        timestamp: `${twin.simDate} ${nowTime}`,
      },
      ...prev,
    ]);
  };

  const handleQueueTransfers = (transfers: TransferPlanItem[]) => {
    const beforeUnits = computeTotalPhysicalUnits(twin);
    const currentQueue = [...queueRef.current];
    let queuedCount = 0;
    let duplicateCount = 0;

    for (const trf of transfers) {
      const existing = currentQueue.find(
        (q) =>
          q.district === selectedDistrict &&
          q.originFacilityId === trf.fromFacilityId &&
          q.destinationFacilityId === trf.toFacilityId &&
          q.batchNumber === trf.batchNumber &&
          q.status !== 'Rejected',
      );

      if (existing) {
        duplicateCount += 1;
        appendAuditEntry({
          action: 'DUPLICATE_BLOCKED',
          rec: existing,
          beforeUnits,
          afterUnits: beforeUnits,
          note: `Duplicate queue blocked for ${trf.transferId} (${existing.id} already ${existing.status}).`,
        });
        continue;
      }

      seqRef.current += 1;
      const newRec: ApprovalRecommendation = {
        id: `REC-${String(seqRef.current).padStart(3, '0')}`,
        transferId: trf.transferId,
        district: selectedDistrict,
        originFacilityId: trf.fromFacilityId,
        originFacilityName: trf.fromFacilityName,
        destinationFacilityId: trf.toFacilityId,
        destinationFacilityName: trf.toFacilityName,
        medicineId: trf.medicineId,
        medicineName: trf.medicineName,
        strength: trf.strength,
        dosageForm: trf.dosageForm,
        unit: trf.unit,
        batchNumber: trf.batchNumber,
        expiryDate: trf.expiryDate,
        quantity: trf.quantity,
        distanceKm: trf.distanceKm,
        isNearExpiryRescue: trf.isNearExpiryRescue,
        reason: formatRecommendationReason(trf),
        status: 'Pending',
        queuedDayOffset: dayOffset,
      };
      currentQueue.push(newRec);
      queuedCount += 1;

      appendAuditEntry({
        action: 'QUEUED',
        rec: newRec,
        beforeUnits,
        afterUnits: beforeUnits,
        note: `Queued ${newRec.quantity} ${newRec.unit} (${newRec.reason}) for simulated nodal approval.`,
      });
    }

    queueRef.current = currentQueue;
    setApprovalQueue(currentQueue);

    if (duplicateCount > 0 && queuedCount === 0) {
      setFeedbackMessage({
        type: 'blocked',
        text: `Duplicate queue blocked: ${duplicateCount} recommendation(s) already active in Approval Queue (logged as DUPLICATE_BLOCKED).`,
      });
    } else if (queuedCount > 0) {
      setFeedbackMessage({
        type: 'ok',
        text: `Queued ${queuedCount} recommendation(s) in Pending status with zero stock movement.`,
      });
    }
  };

  const handleTransitionRecommendation = (
    recommendationId: string,
    targetStatus: ApprovalStatus,
  ) => {
    const currentQueue = [...queueRef.current];
    const targetIdx = currentQueue.findIndex((q) => q.id === recommendationId);
    if (targetIdx === -1) return;

    const current = currentQueue[targetIdx];
    const beforeTwin = simulateDistrictTwin(
      selectedDistrict,
      dayOffset,
      committedOcrRecords,
      currentQueue.map((q) => ({
        district: q.district,
        originFacilityId: q.originFacilityId,
        destinationFacilityId: q.destinationFacilityId,
        medicineId: q.medicineId,
        batchNumber: q.batchNumber,
        expiryDate: q.expiryDate,
        quantity: q.quantity,
        status: q.status,
        approvedDayOffset: q.approvedDayOffset,
        receivedDayOffset: q.receivedDayOffset,
      })),
      dispensingEvents,
    );
    const beforeUnits = computeTotalPhysicalUnits(beforeTwin);

    const isValidTransition =
      (current.status === 'Pending' &&
        (targetStatus === 'Approved' || targetStatus === 'Rejected')) ||
      (current.status === 'Approved' && targetStatus === 'Dispatched') ||
      (current.status === 'Dispatched' && targetStatus === 'Received');

    if (!isValidTransition) {
      appendAuditEntry({
        action: 'DUPLICATE_BLOCKED',
        rec: current,
        beforeUnits,
        afterUnits: beforeUnits,
        note: `Blocked invalid/duplicate transition ${current.status} -> ${targetStatus} for ${current.id}.`,
      });
      setFeedbackMessage({
        type: 'blocked',
        text: `Duplicate/invalid transition blocked for ${current.id}: already in ${current.status} state (logged as DUPLICATE_BLOCKED).`,
      });
      return;
    }

    const updated: ApprovalRecommendation = {
      ...current,
      status: targetStatus,
      approvedDayOffset:
        targetStatus === 'Approved' ? dayOffset : current.approvedDayOffset,
      receivedDayOffset:
        targetStatus === 'Received' ? dayOffset : current.receivedDayOffset,
    };

    currentQueue[targetIdx] = updated;
    queueRef.current = currentQueue;
    setApprovalQueue(currentQueue);

    const afterTwin = simulateDistrictTwin(
      selectedDistrict,
      dayOffset,
      committedOcrRecords,
      currentQueue.map((q) => ({
        district: q.district,
        originFacilityId: q.originFacilityId,
        destinationFacilityId: q.destinationFacilityId,
        medicineId: q.medicineId,
        batchNumber: q.batchNumber,
        expiryDate: q.expiryDate,
        quantity: q.quantity,
        status: q.status,
        approvedDayOffset: q.approvedDayOffset,
        receivedDayOffset: q.receivedDayOffset,
      })),
      dispensingEvents,
    );
    const afterUnits = computeTotalPhysicalUnits(afterTwin);

    const actionMap: Record<
      Exclude<ApprovalStatus, 'Pending'>,
      AuditActionType
    > = {
      Approved: 'APPROVED_RESERVED',
      Rejected: 'REJECTED',
      Dispatched: 'DISPATCHED',
      Received: 'RECEIVED_CONFIRMED',
    };

    const noteMap: Record<Exclude<ApprovalStatus, 'Pending'>, string> = {
      Approved: `Reserved ${updated.quantity} ${updated.unit} at donor ${updated.originFacilityId}; destination stock unchanged.`,
      Rejected: `Rejected recommendation ${updated.id}; zero stock reserved or moved.`,
      Dispatched: `Dispatched in-transit from ${updated.originFacilityId} to ${updated.destinationFacilityId}; donor reservation remains locked.`,
      Received: `Confirmed receipt at ${updated.destinationFacilityId} (tagged AyuGrid Transfer); donor physical & reserved debited by ${updated.quantity} ${updated.unit}.`,
    };

    const action =
      actionMap[targetStatus as Exclude<ApprovalStatus, 'Pending'>];
    const note = noteMap[targetStatus as Exclude<ApprovalStatus, 'Pending'>];

    appendAuditEntry({
      action,
      rec: updated,
      beforeUnits,
      afterUnits,
      note,
    });
    setFeedbackMessage({
      type: 'ok',
      text: `${updated.id} transitioned to ${targetStatus}. ${note} Physical stock conserved (${beforeUnits.toLocaleString()} → ${afterUnits.toLocaleString()}).`,
    });
  };

  if (!isAuthenticated) {
    return (
      <LanguageProvider language={language}>
        <LoginModal
          isOpen
          isFullScreen
          currentOfficer={currentOfficer}
          activePhcId={activePhcId}
          phcIds={PHC_IDS}
          onSignIn={handleSignIn}
        />
      </LanguageProvider>
    );
  }

  return (
    <LanguageProvider language={language}>
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <Sidebar
        activeModule={activeModule}
        onSelectModule={(modId) => {
          setUserRole('district-officer');
          setActiveModule(modId);
        }}
        stateCode={twin.stateCode}
        language={language}
      />

      <div className="min-w-0 pl-64">
        <TopBar
          selectedDistrict={selectedDistrict}
          onDistrictChange={handleDistrictChange}
          blockOptions={blockOptions}
          selectedBlock={selectedBlock}
          onSelectBlock={handleSelectBlock}
          facilitySummaries={facilitySummaries}
          selectedFacilityId={selectedFacilityId}
          onSelectFacility={handleSelectHealthCentre}
          currentOfficer={currentOfficer}
          onOpenLoginModal={() => setLoginModalOpen(true)}
          onSignOut={handleSignOut}
          simDate={twin.simDate}
          dayOffset={dayOffset}
          onStepDay={handleStepDay}
          onSelectSimDate={handleSelectSimDate}
          onJumpDays={handleJumpDays}
          onResetSimulation={handleResetSimulation}
          canReset={canReset}
          userRole={userRole}
          onRoleChange={handleRoleChange}
          activePhcId={activePhcId}
          onChangePhcId={(phcId) => {
            setActivePhcId(phcId);
            setSelectedFacilityId(phcId);
          }}
          phcIds={PHC_IDS}
          liveStreamEnabled={liveStreamEnabled}
          onToggleLiveStream={() => setLiveStreamEnabled((prev) => !prev)}
          lastStreamPulse={lastStreamPulse}
          language={language}
          onLanguageChange={setLanguage}
        />

        <main className="mx-auto max-w-7xl p-6">
          {userRole === 'phc-pharmacist' ? (
            <PhcFieldDesk
              twin={twin}
              kpis={kpis}
              activePhcId={activePhcId}
              onChangePhcId={(phcId) => {
                setActivePhcId(phcId);
                setSelectedFacilityId(phcId);
              }}
              onRecordDispensing={handleRecordDispensing}
              recentDispensingEvents={dispensingEvents}
              approvalQueue={approvalQueue}
              onTransitionRecommendation={handleTransitionRecommendation}
              onCommitOcrRecords={handleCommitOcrRecords}
              committedCountForDistrict={committedCountForDistrict}
              language={language}
              onSwitchToDistrictOfficer={() => setUserRole('district-officer')}
            />
          ) : activeModule === 'command-centre' ? (
            <DistrictCommandCentre
              twin={twin}
              kpis={kpis}
              language={language}
              onSelectDistrict={handleDistrictChange}
              selectedBlock={selectedBlock}
              selectedFacilityId={selectedFacilityId}
              onSelectFacility={setSelectedFacilityId}
            />
          ) : activeModule === 'facility-network' ? (
            <FacilityInventory
              twin={twin}
              kpis={kpis}
              selectedBlock={selectedBlock}
              selectedFacilityId={selectedFacilityId}
            />
          ) : activeModule === 'stockout-radar' ? (
            <StockoutRiskRadar twin={twin} kpis={kpis} />
          ) : activeModule === 'batch-expiry' ? (
            <BatchExpiryLedger twin={twin} kpis={kpis} />
          ) : activeModule === 'redistribution' ? (
            <RedistributionOptimizer
              twin={twin}
              kpis={kpis}
              approvalQueue={approvalQueue}
              onQueueTransfers={handleQueueTransfers}
              onTransitionRecommendation={handleTransitionRecommendation}
              lastFeedbackMessage={feedbackMessage}
              currentOfficer={currentOfficer}
            />
          ) : activeModule === 'cold-chain' ? (
            <ColdChainRoutes twin={twin} kpis={kpis} />
          ) : activeModule === 'outbreak-surge' ? (
            <OutbreakSurgePlanner twin={twin} kpis={kpis} />
          ) : activeModule === 'ai-copilot' ? (
            <AiOperationsCopilot
              twin={twin}
              kpis={kpis}
              onCommitOcrRecords={handleCommitOcrRecords}
              committedCountForDistrict={committedCountForDistrict}
            />
          ) : (
            <DataFeedsAudit
              twin={twin}
              kpis={kpis}
              committedRecords={committedOcrRecords}
              onCommitOcrRecords={handleCommitOcrRecords}
              auditLog={auditLog}
              dispensingEvents={dispensingEvents}
              currentOfficer={currentOfficer}
            />
          )}
        </main>
      </div>

      <LoginModal
        isOpen={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        currentOfficer={currentOfficer}
        activePhcId={activePhcId}
        phcIds={PHC_IDS}
        onSignIn={handleSignIn}
      />
    </div>
    </LanguageProvider>
  );
};

export default App;
