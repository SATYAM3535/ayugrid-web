export type AuthRoleId =
  | 'cmho-officer'
  | 'warehouse-controller'
  | 'phc-pharmacist';

export interface RolePermissions {
  canApproveDistrictTransfers: boolean;
  canDispatchFromWarehouse: boolean;
  canImportCsv: boolean;
  canExportAudit: boolean;
  canRecordPhcDispensing: boolean;
  canConfirmPhcReceipt: boolean;
}

export interface SignedInOfficer {
  userId: string;
  displayName: string;
  roleId: AuthRoleId;
  roleTitle: string;
  facilityScope: string;
  permissions: RolePermissions;
}

export interface SandboxAccountSpec {
  userId: string;
  displayName: string;
  roleId: AuthRoleId;
  roleTitle: string;
  defaultScope: string;
  permissionsSummary: string[];
  permissions: RolePermissions;
}

export const SANDBOX_ACCOUNTS: SandboxAccountSpec[] = [
  {
    userId: 'USR-CMHO-01',
    displayName: 'Dr. Aravind Deshmukh',
    roleId: 'cmho-officer',
    roleTitle: 'District Approving Officer (CMHO / CDMO)',
    defaultScope: 'District-Wide (15 Nodes)',
    permissionsSummary: [
      'Approve & Reserve district-wide OR-Tools transfers',
      'Dispatch stock across Warehouse / CHC / PHC network',
      'Import CSV / XLSX stock snapshots & export Audit JSON',
    ],
    permissions: {
      canApproveDistrictTransfers: true,
      canDispatchFromWarehouse: true,
      canImportCsv: true,
      canExportAudit: true,
      canRecordPhcDispensing: true,
      canConfirmPhcReceipt: true,
    },
  },
  {
    userId: 'USR-WHC-02',
    displayName: 'Raghavendra Kulkarni',
    roleId: 'warehouse-controller',
    roleTitle: 'District Drug Warehouse Controller',
    defaultScope: 'WH-01 (District Drug Warehouse)',
    permissionsSummary: [
      'Execute physical dispatches & FEFO expiry quarantine from WH-01',
      'Import warehouse CSV / XLSX snapshots & export audit bundles',
      'Requires CMHO authorization for district-wide transfer approvals',
    ],
    permissions: {
      canApproveDistrictTransfers: false,
      canDispatchFromWarehouse: true,
      canImportCsv: true,
      canExportAudit: true,
      canRecordPhcDispensing: false,
      canConfirmPhcReceipt: false,
    },
  },
  {
    userId: 'USR-PHC-04',
    displayName: 'Kavita Sharma (Pharmacist)',
    roleId: 'phc-pharmacist',
    roleTitle: 'PHC Field Pharmacist',
    defaultScope: 'PHC-04',
    permissionsSummary: [
      'Record real-time FEFO dispensing & digital register OCR at assigned PHC',
      'Confirm receipt of incoming dispatched transfers to assigned PHC',
      'Blocked from district-wide transfer approvals & CSV master imports',
    ],
    permissions: {
      canApproveDistrictTransfers: false,
      canDispatchFromWarehouse: false,
      canImportCsv: false,
      canExportAudit: false,
      canRecordPhcDispensing: true,
      canConfirmPhcReceipt: true,
    },
  },
];

export function buildOfficerSession(
  roleId: AuthRoleId,
  activePhcId = 'PHC-04',
): SignedInOfficer {
  const spec =
    SANDBOX_ACCOUNTS.find((a) => a.roleId === roleId) ?? SANDBOX_ACCOUNTS[0];

  const isPhc = roleId === 'phc-pharmacist';
  const facilityScope = isPhc ? `${activePhcId} (PHC Desk)` : spec.defaultScope;
  const userId = isPhc ? `USR-${activePhcId}` : spec.userId;

  return {
    userId,
    displayName: spec.displayName,
    roleId: spec.roleId,
    roleTitle: spec.roleTitle,
    facilityScope,
    permissions: { ...spec.permissions },
  };
}
