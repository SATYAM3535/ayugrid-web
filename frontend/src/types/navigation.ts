export type ModuleId =
  | 'command-centre'
  | 'facility-network'
  | 'stockout-radar'
  | 'batch-expiry'
  | 'redistribution'
  | 'cold-chain'
  | 'outbreak-surge'
  | 'ai-copilot'
  | 'audit-feeds';

export interface NavModule {
  id: ModuleId;
  label: string;
  shortCode: string;
  implemented: boolean;
}

export const NAV_MODULES: NavModule[] = [
  {
    id: 'command-centre',
    label: 'District Command Centre',
    shortCode: 'DCC',
    implemented: true,
  },
  {
    id: 'facility-network',
    label: 'Facility Inventory',
    shortCode: 'FIN',
    implemented: true,
  },
  {
    id: 'stockout-radar',
    label: 'Stockout & Risk Radar',
    shortCode: 'SRR',
    implemented: true,
  },
  {
    id: 'batch-expiry',
    label: 'Batch & Expiry Ledger',
    shortCode: 'BEL',
    implemented: true,
  },
  {
    id: 'redistribution',
    label: 'Redistribution Optimizer',
    shortCode: 'ROP',
    implemented: true,
  },
  {
    id: 'cold-chain',
    label: 'Cold-Chain & Routes',
    shortCode: 'CCR',
    implemented: true,
  },
  {
    id: 'outbreak-surge',
    label: 'Outbreak Surge Planner',
    shortCode: 'OSP',
    implemented: true,
  },
  {
    id: 'ai-copilot',
    label: 'AI Operations Copilot',
    shortCode: 'AIC',
    implemented: true,
  },
  {
    id: 'audit-feeds',
    label: 'Data Feeds & Audit',
    shortCode: 'DFA',
    implemented: true,
  },
];
