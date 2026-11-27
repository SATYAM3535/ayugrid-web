import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  AuthRoleId,
  SANDBOX_ACCOUNTS,
  SignedInOfficer,
} from '../engine/authGovernance';

interface LoginModalProps {
  isOpen: boolean;
  isFullScreen?: boolean;
  onClose?: () => void;
  currentOfficer: SignedInOfficer;
  activePhcId: string;
  phcIds: string[];
  onSignIn: (roleId: AuthRoleId, phcId?: string) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  isFullScreen = false,
  onClose,
  currentOfficer,
  activePhcId,
  phcIds,
  onSignIn,
}) => {
  const [selectedPhc, setSelectedPhc] = useState<string>(activePhcId);

  if (!isOpen) return null;

  const card = (
    <div className="w-full max-w-4xl overflow-hidden rounded border-2 border-[#0F766E] bg-white shadow-xl">
      {/* Government-Grade NIC / e-Aushadhi / ABDM Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-[#0F172A] px-6 py-4 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-teal-400/40 bg-[#0F766E] text-white">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-teal-300">
              NIC / e-Aushadhi · ABDM HPR Sandbox Operations Portal
            </div>
            <h1 className="mt-0.5 text-lg font-bold tracking-tight text-white">
              AyuGrid — District Medicine Supply Digital Twin
            </h1>
            <p className="text-xs text-slate-300">
              28 States + 8 UTs · 789 Districts · OR-Tools Constrained Optimizer · Gemini Vision + MedGemma EDL
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded border border-amber-400/60 bg-amber-950/60 px-2.5 py-1 text-[10px] font-bold tracking-wider text-amber-200">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            SYNTHETIC DATA — DIGITAL TWIN
          </span>
          {!isFullScreen && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close login modal"
              className="rounded border border-slate-600 bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="border-b border-amber-200 bg-[#FFFBEB] px-6 py-2 text-[11px] font-semibold text-[#B45309]">
        SIMULATED SANDBOX CREDENTIALS — Operational role-access demonstration only; not connected to live production NIC e-Aushadhi SSO.
      </div>

      {/* 3-Step Live Evaluation Guide for Government Reviewers */}
      <div className="border-b border-slate-200 bg-[#F8FAFC] px-6 py-3.5">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
          <ClipboardCheck className="h-3.5 w-3.5" />
          <span>3-Step Live Evaluation Guide for Government Reviewers</span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 text-xs md:grid-cols-3">
          <div className="rounded border border-slate-200 bg-white p-2.5">
            <div className="font-bold text-[#0F172A]">1. Select Verified Role</div>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Sign in as CMHO/CDMO for full district approvals &amp; CSV imports, or PHC Pharmacist for scoped dispensing.
            </p>
          </div>
          <div className="rounded border border-slate-200 bg-white p-2.5">
            <div className="font-bold text-[#0F172A]">2. Inspect Any India District</div>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Use TopBar State/UT → District → City/Block → Health Centre cascade and step the Sim Clock (+1d / +7d / +14d).
            </p>
          </div>
          <div className="rounded border border-slate-200 bg-white p-2.5">
            <div className="font-bold text-[#0F172A]">3. Audit Conservation &amp; AI</div>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Run OR-Tools redistribution, test stock-conserving approval transitions, OPD variance, and Audit JSON export.
            </p>
          </div>
        </div>
      </div>

      {/* 1-Click Verified Sandbox Accounts */}
      <div className="space-y-3 p-6">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
          <span>Select 1-Click Verified Sandbox Credential</span>
        </div>

        {SANDBOX_ACCOUNTS.map((acct) => {
          const isCurrent = !isFullScreen && currentOfficer.roleId === acct.roleId;
          return (
            <div
              key={acct.roleId}
              className={`rounded border-2 p-4 transition-colors ${
                isCurrent
                  ? 'border-[#0F766E] bg-[#F0FDFA]'
                  : 'border-slate-200 bg-white hover:border-[#0F766E]/60'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-slate-300 bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0F172A]">
                      {acct.userId}
                    </span>
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      {acct.roleTitle}
                    </h2>
                    {isCurrent && (
                      <span className="inline-flex items-center gap-1 rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                        <CheckCircle2 className="h-3 w-3" />
                        Active Session
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="font-semibold text-[#0F172A]">
                      {acct.displayName}
                    </span>
                    <span>·</span>
                    <span className="font-mono text-[11px] text-[#0F766E]">
                      {acct.abdmHprId}
                    </span>
                    <span>·</span>
                    <span>Scope: {acct.defaultScope}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {acct.roleId === 'phc-pharmacist' && (
                    <select
                      aria-label="PHC assignment for Pharmacist login"
                      value={selectedPhc}
                      onChange={(e) => setSelectedPhc(e.target.value)}
                      className="rounded border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs font-bold text-[#0F172A]"
                    >
                      {phcIds.map((id) => (
                        <option key={id} value={id}>
                          {id}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onSignIn(
                        acct.roleId,
                        acct.roleId === 'phc-pharmacist' ? selectedPhc : undefined,
                      );
                      onClose?.();
                    }}
                    className="inline-flex items-center gap-1.5 rounded border border-[#0F766E] bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#115E59]"
                  >
                    {acct.roleId === 'cmho-officer' ? (
                      <UserCheck className="h-3.5 w-3.5" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isCurrent ? 'Continue as Active Role' : '1-Click Sign In'}
                    </span>
                  </button>
                </div>
              </div>

              <ul className="mt-2.5 grid grid-cols-1 gap-1 border-t border-slate-200/70 pt-2 text-[11px] text-slate-600">
                {acct.permissionsSummary.map((line) => (
                  <li key={line} className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#0F766E]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );

  if (isFullScreen) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-4 sm:p-6"
        role="main"
        aria-label="e-Aushadhi and ABDM Institutional Login Gate"
      >
        {card}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="e-Aushadhi and ABDM Sandbox Login"
    >
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto">{card}</div>
    </div>
  );
};
