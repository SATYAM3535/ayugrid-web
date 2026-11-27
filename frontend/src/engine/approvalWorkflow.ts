import { DistrictName, DistrictTwin } from '../data/districtTwin';
import { TransferPlanItem } from './optimizerFallback';

export type ApprovalStatus =
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Dispatched'
  | 'Received';

export type AuditActionType =
  | 'QUEUED'
  | 'APPROVED_RESERVED'
  | 'REJECTED'
  | 'DISPATCHED'
  | 'RECEIVED_CONFIRMED'
  | 'DUPLICATE_BLOCKED';

export const SIMULATED_APPROVAL_BANNER =
  'SIMULATED OFFICIAL APPROVAL WORKFLOW — For operational demonstration only; does not constitute actual statutory government authorization.';

export const SIMULATED_ACTOR_ROLE = 'District Nodal Officer (Simulated)' as const;

export interface ApprovalRecommendation {
  id: string;
  transferId: string;
  district: DistrictName;
  originFacilityId: string;
  originFacilityName: string;
  destinationFacilityId: string;
  destinationFacilityName: string;
  medicineId: string;
  medicineName: string;
  strength: string;
  dosageForm: string;
  unit: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  distanceKm: number;
  isNearExpiryRescue: boolean;
  reason: string;
  status: ApprovalStatus;
  queuedDayOffset: number;
  approvedDayOffset?: number;
  receivedDayOffset?: number;
}

export interface AuditLogEntry {
  eventId: string;
  simTimestamp: string;
  district: DistrictName;
  actorRole: typeof SIMULATED_ACTOR_ROLE;
  actorUserId?: string;
  actorRoleTitle?: string;
  facilityScope?: string;
  action: AuditActionType;
  recommendationId: string;
  transferId: string;
  originFacilityId: string;
  destinationFacilityId: string;
  medicineName: string;
  batchNumber: string;
  quantity: number;
  totalPhysicalBefore: number;
  totalPhysicalAfter: number;
  conservationDelta: number;
  conservationCheck: string;
  note: string;
}

export function computeTotalPhysicalUnits(twin: DistrictTwin): number {
  return twin.batches.reduce((sum, b) => sum + b.quantity, 0);
}

export function formatRecommendationReason(trf: TransferPlanItem): string {
  const parts = [`${trf.criticality} replenishment`];
  if (trf.isNearExpiryRescue) {
    parts.push(`FEFO near-expiry rescue (${trf.daysToExpiry}d left)`);
  }
  parts.push(`${trf.distanceKm} km route`);
  return parts.join(' · ');
}
