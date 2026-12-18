import {
  AuditRecordItem,
  BenchmarkSummary,
  CmoOverviewResponse,
  DistrictStockResponse,
  GeoFacility,
  GovReadinessResponse,
  IndentRequestItem,
  IndiaDirectorySummary,
  MedGemmaCheckResult,
  RoleProfile,
  TransferRouteItem,
} from '../types/domain';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, init);
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = String(body.detail);
    } catch {
      // ignore non-json error
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

// Geography & Directory
export function fetchIndiaDirectory(): Promise<IndiaDirectorySummary> {
  return requestJson('/api/geography/directory');
}

export async function fetchDistrictFacilities(
  state: string,
  district: string,
): Promise<GeoFacility[]> {
  const res = await requestJson<{ facilities: GeoFacility[] }>(
    `/api/geography/facilities?state=${encodeURIComponent(state)}&district=${encodeURIComponent(district)}`,
  );
  return res.facilities;
}

export function getSampleFacilitiesCsvUrl(): string {
  return `${API_BASE}/api/geography/facilities/sample-csv`;
}

export function importFacilitiesFile(
  file: File,
  state: string,
  district: string,
  role: RoleProfile,
): Promise<{ message: string; accepted_rows: number; rejected_rows: number; errors: { row_number: number; reason: string }[] }> {
  const form = new FormData();
  form.append('file', file);
  form.append('state', state);
  form.append('district', district);
  form.append('actor_id', role.userId);
  form.append('actor_role', role.roleTitle);
  return requestJson('/api/geography/facilities/import', { method: 'POST', body: form });
}

// Facility Operations
export function loginFacilityUser(payload: {
  state: string;
  district: string;
  facility_code: string;
  role_code: string;
  officer_name?: string;
}): Promise<{
  session_id: string;
  state: string;
  district: string;
  facility_code: string;
  facility_name: string;
  role_code: string;
  role_title: string;
  officer_name: string;
  signed_in_at: string;
}> {
  return requestJson('/api/facility/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function fetchDistrictStock(
  state: string,
  district: string,
  facilityCode = 'ALL',
): Promise<DistrictStockResponse> {
  return requestJson(
    `/api/facility/stock?state=${encodeURIComponent(state)}&district=${encodeURIComponent(district)}&facility_code=${encodeURIComponent(facilityCode)}`,
  );
}

export function adjustFacilityStock(payload: {
  state: string;
  district: string;
  facility_code: string;
  edl_code: string;
  batch_no: string;
  delta_units: number;
  actor_id: string;
  actor_role: string;
  reason: string;
}): Promise<{ status: string; usable_units: number }> {
  return requestJson('/api/facility/stock/adjust', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function importStockSnapshot(
  file: File,
  state: string,
  district: string,
  role: RoleProfile,
): Promise<{
  filename: string;
  duplicate_upload: boolean;
  accepted_rows: number;
  rejected_rows: number;
  errors: { row_number: number; reason: string }[];
  message: string;
}> {
  const form = new FormData();
  form.append('file', file);
  form.append('state', state);
  form.append('district', district);
  form.append('actor_id', role.userId);
  form.append('actor_role', role.roleTitle);
  return requestJson('/api/facility/stock/import', { method: 'POST', body: form });
}

export function getSampleStockCsvUrl(): string {
  return `${API_BASE}/api/facility/stock/sample-csv`;
}

export function receiveSupplierPo(payload: {
  state: string;
  district: string;
  facility_code: string;
  po_no: string;
  supplier_name: string;
  edl_code: string;
  batch_no: string;
  mfg_date: string;
  expiry_date: string;
  units: number;
  daily_burn_rate: number;
  qc_status: 'QUARANTINE' | 'RELEASED';
  qc_lab_ref: string;
  actor_id: string;
  actor_role: string;
}): Promise<{ status: string; po_no: string; batch_no: string; qc_status: string }> {
  return requestJson('/api/facility/po-receipt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function ddcFefoDispense(payload: {
  state: string;
  district: string;
  facility_code: string;
  edl_code: string;
  quantity: number;
  opd_token: string;
  actor_id: string;
  actor_role: string;
}): Promise<{ status: string; ddc_voucher: string; batches_used: string[] }> {
  return requestJson('/api/facility/ddc-dispense', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function condemnBatchStock(payload: {
  batch_id: number;
  reason: string;
  actor_id: string;
  actor_role: string;
}): Promise<{ status: string; condemn_voucher: string }> {
  return requestJson('/api/facility/stock/condemn', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function issueAgainstIndent(
  indentId: number,
  payload: { donor_facility_code: string; actor_id: string; actor_role: string },
): Promise<{ status: string; voucher_no: string; challan_no: string; issued_units: number }> {
  return requestJson(`/api/facility/indents/${indentId}/issue`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function updateBatchQcStatus(payload: {
  batch_id: number;
  qc_status: 'RELEASED' | 'QUARANTINE';
  qc_lab_ref?: string;
  actor_id: string;
  actor_role: string;
}): Promise<{ status: string; qc_status: string }> {
  return requestJson('/api/facility/stock/qc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function fetchFacilityIndents(
  state: string,
  district: string,
): Promise<IndentRequestItem[]> {
  const res = await requestJson<{ indents: IndentRequestItem[] }>(
    `/api/facility/indents?state=${encodeURIComponent(state)}&district=${encodeURIComponent(district)}`,
  );
  return res.indents;
}

export function submitFacilityIndent(payload: {
  state: string;
  district: string;
  facility_code: string;
  edl_code: string;
  requested_units: number;
  priority: string;
  remarks: string;
  requested_by: string;
}): Promise<{ status: string; indent_code: string }> {
  return requestJson('/api/facility/indents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function runMedGemmaCheck(rawMedicineName: string): Promise<MedGemmaCheckResult> {
  return requestJson('/api/facility/medgemma-check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw_medicine_name: rawMedicineName }),
  });
}

export function commitMedGemmaStock(payload: {
  state: string;
  district: string;
  facility_code: string;
  edl_code: string;
  batch_no: string;
  expiry_date: string;
  usable_units: number;
  daily_burn_rate: number;
  verification_source: string;
  actor_id: string;
  actor_role: string;
}): Promise<{ status: string }> {
  return requestJson('/api/facility/medgemma-commit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

// CMO Operations
export function fetchCmoOverview(
  state: string,
  district: string,
): Promise<CmoOverviewResponse> {
  return requestJson(
    `/api/cmo/overview?state=${encodeURIComponent(state)}&district=${encodeURIComponent(district)}`,
  );
}

export function runCmoOptimizer(
  state: string,
  district: string,
  role: RoleProfile,
): Promise<{
  benchmark: BenchmarkSummary;
  transfers: TransferRouteItem[];
  eligible_count: number;
  held_count: number;
}> {
  return requestJson('/api/cmo/optimize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      state,
      district,
      horizon_days: 7.0,
      actor_id: role.userId,
      actor_role: role.roleTitle,
    }),
  });
}

export function approveTransfer(
  id: number,
  approvedUnits: number,
  role: RoleProfile,
): Promise<TransferRouteItem> {
  return requestJson(`/api/cmo/transfers/${id}/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      approved_units: approvedUnits,
      event_id: `EVT-APP-${id}-${Date.now()}`,
      actor_id: role.userId,
      actor_role: role.roleTitle,
      decision_reason: 'Approved by CMO',
    }),
  });
}

export function rejectTransfer(id: number, role: RoleProfile): Promise<TransferRouteItem> {
  return requestJson(`/api/cmo/transfers/${id}/reject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event_id: `EVT-REJ-${id}-${Date.now()}`,
      actor_id: role.userId,
      actor_role: role.roleTitle,
      decision_reason: 'Rejected by CMO',
    }),
  });
}

// Transportation Operations
export function dispatchTransport(
  id: number,
  carrierName: string,
  role: RoleProfile,
): Promise<TransferRouteItem> {
  return requestJson(`/api/transport/routes/${id}/dispatch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      carrier_name: carrierName,
      event_id: `EVT-DISP-${id}-${Date.now()}`,
      actor_id: role.userId,
      actor_role: role.roleTitle,
    }),
  });
}

export function receiveTransport(
  id: number,
  receivedUnits: number,
  role: RoleProfile,
): Promise<TransferRouteItem> {
  return requestJson(`/api/transport/routes/${id}/receive`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      received_units: receivedUnits,
      event_id: `EVT-REC-${id}-${Date.now()}`,
      actor_id: role.userId,
      actor_role: role.roleTitle,
      decision_reason: 'Physical receipt confirmed',
    }),
  });
}

// Audit & Gov Integration
export async function fetchAuditRecords(
  action = 'ALL',
  district = 'ALL',
): Promise<AuditRecordItem[]> {
  const res = await requestJson<{ logs: AuditRecordItem[] }>(
    `/api/audit/logs?action=${encodeURIComponent(action)}&district=${encodeURIComponent(district)}&limit=200`,
  );
  return res.logs;
}

export function getAuditCsvUrl(): string {
  return `${API_BASE}/api/audit/export.csv`;
}

export function fetchGovReadiness(): Promise<GovReadinessResponse> {
  return requestJson('/api/gov/readiness');
}
