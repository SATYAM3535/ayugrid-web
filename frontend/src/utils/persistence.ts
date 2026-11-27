import { CommittedOcrBatch, DispensingEvent } from '../data/districtTwin';
import {
  ApprovalRecommendation,
  AuditLogEntry,
} from '../engine/approvalWorkflow';
import { AuthRoleId } from '../engine/authGovernance';
import { LanguageCode } from '../i18n/translations';

export const SESSION_STORAGE_KEY = 'ayugrid_digital_twin_session_v1';

export type PersistedRole = 'district-officer' | 'phc-pharmacist';

export interface PersistedSessionState {
  isAuthenticated?: boolean;
  selectedDistrict: string;
  dayOffset: number;
  language: LanguageCode;
  userRole: PersistedRole;
  authRoleId?: AuthRoleId;
  activePhcId: string;
  committedOcrRecords: CommittedOcrBatch[];
  approvalQueue: ApprovalRecommendation[];
  auditLog: AuditLogEntry[];
  dispensingEvents: DispensingEvent[];
  savedAtIso: string;
}

export function loadPersistedSession(): Partial<PersistedSessionState> | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSessionState>;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function savePersistedSession(state: PersistedSessionState): void {
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private-mode errors gracefully
  }
}
