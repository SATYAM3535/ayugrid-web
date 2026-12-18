/**
 * Database-backed REST API client for AyuGrid FastAPI endpoints.
 * Uses same-origin `/api/...` paths so Vite dev proxy and Cloud Run Nginx both work seamlessly.
 */

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(
  /\/$/,
  '',
);

export interface ApiFacility {
  facility_code: string;
  district: string;
  name: string;
  facility_type: string;
  block: string;
  has_cold_chain: boolean;
  road_restricted: boolean;
  distance_from_warehouse_km: number;
  population_served: number;
  daily_opd_footfall: number;
}

export interface ApiMedicine {
  medicine_id: string;
  name: string;
  strength: string;
  dosage_form: string;
  unit: string;
  criticality: string;
  requires_cold_chain: boolean;
}

export interface ApiBatchInventory {
  id: number;
  district: string;
  facility_code: string;
  medicine_id: string;
  batch_number: string;
  quantity: number;
  reserved_quantity: number;
  usable_quantity: number;
  expiry_date: string;
  days_to_expiry: number;
  is_expired: boolean;
  is_near_expiry: boolean;
  daily_consumption: number;
  source: string;
  last_updated: string;
}

export interface ApiDistrictSnapshot {
  district: string;
  as_of_date: string;
  total_facilities: number;
  total_active_batches: number;
  total_usable_units: number;
  total_reserved_units: number;
  expired_batches_excluded: number;
  expired_units_excluded: number;
  near_expiry_batch_count: number;
  facilities: ApiFacility[];
  medicines: ApiMedicine[];
  batches: ApiBatchInventory[];
}

export interface ApiTransferOrder {
  order_code: string;
  transfer_ref: string;
  district: string;
  origin_facility_code: string;
  origin_facility_name: string;
  destination_facility_code: string;
  destination_facility_name: string;
  medicine_id: string;
  medicine_name: string;
  unit: string;
  batch_number: string;
  expiry_date: string;
  quantity: number;
  distance_km: number;
  is_near_expiry_rescue: boolean;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Dispatched' | 'Received';
  created_by: string;
  approved_by?: string | null;
  dispatched_by?: string | null;
  received_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiAuditLog {
  event_id: string;
  district: string;
  sim_date: string;
  action: string;
  actor_user_id: string;
  actor_role_title: string;
  facility_scope: string;
  reference_id: string;
  origin_facility_code: string;
  destination_facility_code: string;
  medicine_name: string;
  batch_number: string;
  quantity: number;
  physical_before: number;
  physical_after: number;
  conservation_delta: number;
  note: string;
  created_at: string;
}

export interface IngestionRowError {
  row_number: number;
  facility_code: string;
  medicine_id: string;
  batch_number: string;
  error: string;
}

export interface ApiIngestionReport {
  district: string;
  filename: string;
  total_rows: number;
  valid_rows: number;
  committed_batches: number;
  committed_units: number;
  rejected_rows: number;
  errors: IngestionRowError[];
  message: string;
}

export async function fetchInventorySnapshot(
  district: string,
  asOfDate: string,
): Promise<ApiDistrictSnapshot | null> {
  try {
    const qs = new URLSearchParams({ district, as_of_date: asOfDate });
    const res = await fetch(`${API_BASE_URL}/api/inventory/snapshot?${qs}`);
    if (!res.ok) return null;
    return (await res.json()) as ApiDistrictSnapshot;
  } catch {
    return null;
  }
}

export async function dispenseStockToDb(payload: {
  district: string;
  facility_code: string;
  medicine_id: string;
  quantity: number;
  as_of_date: string;
  actor_user_id: string;
  actor_role_title: string;
  facility_scope: string;
}): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/inventory/dispense`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function commitBatchesToDb(payload: {
  district: string;
  as_of_date: string;
  actor_user_id: string;
  actor_role_title: string;
  facility_scope: string;
  records: Array<{
    facility_code: string;
    medicine_id: string;
    batch_number: string;
    expiry_date: string;
    quantity: number;
    reserved_quantity: number;
    daily_consumption: number;
    source: string;
    note?: string;
  }>;
}): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/inventory/commit-batches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function uploadEaushadhiFile(
  file: File,
  params: {
    district: string;
    as_of_date: string;
    actor_user_id: string;
    actor_role_title: string;
    facility_scope: string;
  },
): Promise<ApiIngestionReport> {
  const form = new FormData();
  form.append('file', file);
  form.append('district', params.district);
  form.append('as_of_date', params.as_of_date);
  form.append('actor_user_id', params.actor_user_id);
  form.append('actor_role_title', params.actor_role_title);
  form.append('facility_scope', params.facility_scope);

  const res = await fetch(`${API_BASE_URL}/api/inventory/upload`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Upload failed with status ${res.status}`);
  }
  return (await res.json()) as ApiIngestionReport;
}

export async function fetchTransferOrdersFromDb(
  district: string,
): Promise<ApiTransferOrder[] | null> {
  try {
    const qs = new URLSearchParams({ district });
    const res = await fetch(`${API_BASE_URL}/api/redistribution/orders?${qs}`);
    if (!res.ok) return null;
    return (await res.json()) as ApiTransferOrder[];
  } catch {
    return null;
  }
}

export async function queueTransfersToDb(payload: {
  district: string;
  as_of_date: string;
  actor_user_id: string;
  actor_role_title: string;
  facility_scope: string;
  items: Array<{
    transfer_ref: string;
    origin_facility_code: string;
    origin_facility_name: string;
    destination_facility_code: string;
    destination_facility_name: string;
    medicine_id: string;
    medicine_name: string;
    unit: string;
    batch_number: string;
    expiry_date: string;
    quantity: number;
    distance_km: number;
    is_near_expiry_rescue: boolean;
    reason: string;
  }>;
}): Promise<ApiTransferOrder[] | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/redistribution/queue`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return (await res.json()) as ApiTransferOrder[];
  } catch {
    return null;
  }
}

export async function transitionOrderInDb(
  orderCode: string,
  payload: {
    target_status: 'Pending' | 'Approved' | 'Rejected' | 'Dispatched' | 'Received';
    as_of_date: string;
    actor_user_id: string;
    actor_role_title: string;
    facility_scope: string;
  },
): Promise<ApiTransferOrder | null> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/api/redistribution/orders/${encodeURIComponent(orderCode)}/transition`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    );
    if (!res.ok) return null;
    return (await res.json()) as ApiTransferOrder;
  } catch {
    return null;
  }
}

export async function fetchAuditLogsFromDb(
  district: string,
): Promise<ApiAuditLog[] | null> {
  try {
    const qs = new URLSearchParams({ district });
    const res = await fetch(`${API_BASE_URL}/api/audit/logs?${qs}`);
    if (!res.ok) return null;
    return (await res.json()) as ApiAuditLog[];
  } catch {
    return null;
  }
}

export function getAuditCsvExportUrl(district: string): string {
  const qs = new URLSearchParams({ district });
  return `${API_BASE_URL}/api/audit/export.csv?${qs}`;
}

export async function clearDistrictLedgerInDb(params: {
  district: string;
  as_of_date: string;
  actor_user_id: string;
  actor_role_title: string;
  facility_scope: string;
}): Promise<boolean> {
  try {
    const qs = new URLSearchParams(params);
    const res = await fetch(`${API_BASE_URL}/api/inventory/clear?${qs}`, {
      method: 'POST',
    });
    return res.ok;
  } catch {
    return false;
  }
}
