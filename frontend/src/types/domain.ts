export type SectionId = 'facility' | 'cmo' | 'transport' | 'audit' | 'gov';

export type RoleCode = 'USR-CMHO-01' | 'USR-WHC-02' | 'USR-PHC-04';

export interface RoleProfile {
  userId: RoleCode;
  roleTitle: string;
  canApprove: boolean;
  canDispatch: boolean;
  canReceive: boolean;
  canUploadCsv: boolean;
  canAdjustStock: boolean;
}

export const ROLE_PROFILES: Record<RoleCode, RoleProfile> = {
  'USR-CMHO-01': {
    userId: 'USR-CMHO-01',
    roleTitle: 'District Approving Officer (CMHO / CMO)',
    canApprove: true,
    canDispatch: false,
    canReceive: false,
    canUploadCsv: true,
    canAdjustStock: true,
  },
  'USR-WHC-02': {
    userId: 'USR-WHC-02',
    roleTitle: 'Warehouse Controller (DDW)',
    canApprove: false,
    canDispatch: true,
    canReceive: false,
    canUploadCsv: true,
    canAdjustStock: false,
  },
  'USR-PHC-04': {
    userId: 'USR-PHC-04',
    roleTitle: 'PHC / Facility Pharmacist',
    canApprove: false,
    canDispatch: false,
    canReceive: true,
    canUploadCsv: false,
    canAdjustStock: true,
  },
};

export interface StateUtEntry {
  name: string;
  entity_type: 'State' | 'Union Territory';
  code: string;
  lat: number;
  lng: number;
  districts: string[];
}

export interface IndiaDirectorySummary {
  total_states: number;
  total_union_territories: number;
  total_districts: number;
  facility_tiers: string[];
  states: StateUtEntry[];
  union_territories: StateUtEntry[];
}

export interface GeoFacility {
  id: number;
  code: string;
  name: string;
  facility_type: string;
  entity_type: string;
  state: string;
  district: string;
  block: string;
  lat: number;
  lng: number;
  cold_chain_capable: boolean;
  storage_capacity: number;
  parent_warehouse_id?: number | null;
  provenance: 'PUBLIC_FACILITY_LIST' | 'GOV_PORTAL_IMPORT' | string;
  coverage_days: number;
  coverage_status: string;
  total_usable_units: number;
  total_reserved_units: number;
}

export interface StockBatchItem {
  id: number;
  facility_id: number;
  facility_code: string;
  facility_name: string;
  facility_type: string;
  block: string;
  edl_code: string;
  medicine_name: string;
  storage_type: 'AMBIENT' | '2_TO_8C' | string;
  batch_no: string;
  mfg_date?: string | null;
  expiry_date: string;
  days_to_expiry: number;
  release_status: 'RELEASED' | 'QUARANTINE' | 'EXPIRED' | string;
  qc_status?: string;
  qc_lab_ref?: string;
  usable_units: number;
  reserved_units: number;
  free_usable_units: number;
  protected_reserve_units: number;
  daily_burn_rate: number;
  coverage_days: number;
  status: 'NORMAL' | 'LOW' | 'CRITICAL' | 'QUARANTINE' | 'EXPIRED' | string;
  provenance: 'DVDMS_EXPORT_IMPORT' | 'FIELD_VERIFIED_COUNT' | string;
}

export interface DistrictStockResponse {
  state: string;
  district: string;
  total_batches: number;
  total_usable_units: number;
  total_reserved_units: number;
  critical_batches: number;
  low_batches: number;
  held_or_expired_batches: number;
  medicines: {
    edl_code: string;
    name: string;
    storage_type: string;
    issue_unit: string;
  }[];
  batches: StockBatchItem[];
}

export interface MedGemmaCheckResult {
  raw_input: string;
  standardized_edl_code: string | null;
  canonical_name: string | null;
  storage_suitability: string;
  clinical_note: string;
  status: 'MATCHED' | 'ALIAS_MAPPED' | 'NEEDS_REVIEW' | string;
  verification_source: string;
  requires_human_confirmation: boolean;
}

export interface TransferRouteItem {
  id: number;
  transfer_code: string;
  event_id: string;
  donor_code: string;
  donor_name: string;
  donor_lat: number;
  donor_lng: number;
  recipient_code: string;
  recipient_name: string;
  recipient_lat: number;
  recipient_lng: number;
  batch_no: string;
  edl_code: string;
  medicine_name: string;
  storage_type: string;
  offered_units: number;
  approved_units: number;
  received_units: number;
  discrepancy_units: number;
  transport_mode: string;
  cold_chain_verified: boolean;
  distance_km: number;
  eta_minutes: number;
  challan_no?: string;
  carrier_name: string;
  status: string;
  hold_reason_code?: string | null;
  hold_reason: string | null;
  decision_reason: string | null;
  route_source?:string;
  route_coordinates: [number, number][];
}

export interface IndentRequestItem {
  id: number;
  indent_code: string;
  facility_code: string;
  facility_name: string;
  edl_code: string;
  medicine_name: string;
  requested_units: number;
  priority: string;
  remarks: string;
  status: string;
  requested_by: string;
  created_at: string;
}

export interface BenchmarkSummary {
  joint_allocated_units: number;
  joint_unmet_units: number;
  joint_unit_distance: number;
  sequential_allocated_units: number;
  sequential_unmet_units: number;
  sequential_unit_distance: number;
  improvement_units: number;
  solver_engine: string;
}

export interface CmoOverviewResponse {
  state: string;
  district: string;
  benchmark?: BenchmarkSummary;
  shortage_alerts: {
    facility_code: string;
    facility_name: string;
    edl_code: string;
    medicine_name: string;
    usable_units: number;
    daily_burn_rate: number;
    coverage_days: number;
    status: string;
  }[];
  near_expiry_alerts: {
    facility_code: string;
    edl_code: string;
    medicine_name: string;
    batch_no: string;
    expiry_date: string;
    usable_units: number;
    is_expired: boolean;
  }[];
  transfers: TransferRouteItem[];
}

export interface AuditRecordItem {
  id: number;
  audit_code: string;
  created_at: string;
  actor_id: string;
  actor_role: string;
  facility_scope?: string;
  action: string;
  voucher_no?: string;
  entity_type: string;
  entity_id: string;
  before_qty?: number | null;
  after_qty?: number | null;
  summary: string;
  payload_json: string;
}

export interface GovReadinessResponse {
  coverage: {
    states: number;
    union_territories: number;
    districts: number;
    facility_tiers: string[];
  };
  connectors: {
    name: string;
    mode: string;
    status: string;
    provenance_tag: string;
  }[];
  safeguards: string[];
  pilot_checklist: {
    item: string;
    owner: string;
    status: string;
  }[];
}
