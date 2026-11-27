import {
  DistrictGeography,
  TerrainProfile,
  findStateOrUtByDistrict,
  getDistrictGeography,
} from './indiaRegistry';
import { getDistrictBlockDirectory } from './indiaAllDistricts';

export type DistrictName = string;

export const DISTRICT_NAMES: DistrictName[] = [
  'Raichur, Karnataka',
  'Ganjam, Odisha',
  'Sitapur, Uttar Pradesh',
];

export const BASE_SIM_DATE = '2026-11-27';
export const NEAR_EXPIRY_THRESHOLD_DAYS = 35;
export const ACUTE_STOCKOUT_THRESHOLD_DAYS = 3;
export const DONOR_SURPLUS_THRESHOLD_DAYS = 25;

export type FacilityType = 'Warehouse' | 'District Hospital' | 'CHC' | 'PHC';

export type Criticality =
  | 'Essential-LifeSaving'
  | 'Essential-Standard'
  | 'Supportive';

export type DataFeedSource =
  | 'e-Aushadhi Sync'
  | 'DVMS Feed'
  | 'Register OCR'
  | 'AyuGrid Transfer';

export type FacilityRiskTier = 'Critical' | 'Watch' | 'Healthy' | 'Surplus';

export const WATCH_COVERAGE_THRESHOLD_DAYS = 7;

export function getFacilityReserveThresholdDays(type: FacilityType): number {
  switch (type) {
    case 'Warehouse':
      return 15;
    case 'District Hospital':
      return 10;
    case 'CHC':
      return 7;
    case 'PHC':
      return 5;
  }
}

export const MAX_SIM_DATE = '2027-05-27';
export const MAX_SIM_DAY_OFFSET = 181;

export interface Facility {
  facilityId: string;
  name: string;
  type: FacilityType;
  block: string;
  hasColdChain: boolean;
  roadRestricted: boolean;
  distanceFromWarehouseKm: number;
  populationServed: number;
  dailyOpdFootfall: number;
}

export interface Medicine {
  medicineId: string;
  name: string;
  strength: string;
  dosageForm: string;
  unit: string;
  criticality: Criticality;
  requiresColdChain: boolean;
}

export interface StockBatchRecord {
  batchNumber: string;
  facilityId: string;
  medicineId: string;
  quantity: number;
  reservedQuantity: number;
  expiryDate: string;
  dailyConsumption: number;
  history14d: number[];
  lastUpdated: string;
  source: DataFeedSource;
}

export interface OutbreakSurgeDefinition {
  surgeId: string;
  label: string;
  medicineId: string;
  surgeMultiplier: number;
  horizonDays: number;
  rationale: string;
}

export interface DistrictTwin {
  district: DistrictName;
  stateCode: string;
  simDate: string;
  dayOffset: number;
  facilities: Facility[];
  medicines: Medicine[];
  batches: StockBatchRecord[];
  outbreakSurges: OutbreakSurgeDefinition[];
}

export interface BatchEvaluation {
  batch: StockBatchRecord;
  daysToExpiry: number;
  isExpired: boolean;
  isNearExpiry: boolean;
  availableQuantity: number;
  usableQuantity: number;
}

export interface FacilityMedicineStatus {
  facilityId: string;
  facilityName: string;
  facilityType: FacilityType;
  medicineId: string;
  medicineName: string;
  criticality: Criticality;
  requiresColdChain: boolean;
  hasColdChain: boolean;
  roadRestricted: boolean;
  dailyConsumption: number;
  usableStock: number;
  reservedStock: number;
  expiredExcludedStock: number;
  coverageDays: number;
  isAcuteStockoutRisk: boolean;
  isDonorSurplus: boolean;
  coldChainViolationRisk: boolean;
  nearExpiryBatchCount: number;
  expiredBatchCount: number;
}

export interface OutbreakSurgeStatus {
  surgeId: string;
  label: string;
  medicineId: string;
  medicineName: string;
  unit: string;
  horizonDays: number;
  surgeMultiplier: number;
  baselineDailyDemand: number;
  surgeDailyDemand: number;
  totalSurgeDemand: number;
  totalUsableDistrictStock: number;
  expiredExcludedDistrictStock: number;
  deficitUnits: number;
  coveragePercent: number;
  isInsufficient: boolean;
  rationale: string;
}

export interface DistrictKPIs {
  simDate: string;
  totalFacilities: number;
  remoteNonColdChainPhcs: number;
  roadRestrictedPhcs: number;
  totalMedicinesTracked: number;
  totalActiveBatches: number;
  totalUsableUnits: number;
  totalReservedUnits: number;
  expiredBatchesExcludedCount: number;
  expiredUnitsExcluded: number;
  nearExpiryBatchCount: number;
  nearExpiryUnits: number;
  acuteStockoutPhcCount: number;
  acuteStockoutPhcIds: string[];
  acuteStockoutPairsCount: number;
  donorSurplusFacilitiesCount: number;
  donorSurplusFacilityIds: string[];
  insufficientSurgeMedicinesCount: number;
  surgeEvaluations: OutbreakSurgeStatus[];
  facilityMedicineStatuses: FacilityMedicineStatus[];
  evaluatedBatches: BatchEvaluation[];
  averageDistrictCoverageDays: number;
  coldChainCompliantFacilities: number;
}

export const ESSENTIAL_MEDICINES: Medicine[] = [
  {
    medicineId: 'MED-01',
    name: 'Artemether-Lumefantrine',
    strength: '20mg/120mg',
    dosageForm: 'Tablet',
    unit: 'blister',
    criticality: 'Essential-LifeSaving',
    requiresColdChain: false,
  },
  {
    medicineId: 'MED-02',
    name: 'Paracetamol IV',
    strength: '10mg/mL (100mL)',
    dosageForm: 'IV Infusion',
    unit: 'vial',
    criticality: 'Essential-Standard',
    requiresColdChain: false,
  },
  {
    medicineId: 'MED-03',
    name: 'ORS Packets',
    strength: '20.5g WHO Formula',
    dosageForm: 'Oral Powder',
    unit: 'sachet',
    criticality: 'Essential-LifeSaving',
    requiresColdChain: false,
  },
  {
    medicineId: 'MED-04',
    name: 'Oxytocin Injection',
    strength: '10 IU/mL',
    dosageForm: 'Ampoule',
    unit: 'ampoule',
    criticality: 'Essential-LifeSaving',
    requiresColdChain: true,
  },
  {
    medicineId: 'MED-05',
    name: 'Insulin Human',
    strength: '40 IU/mL (10mL)',
    dosageForm: 'Injectable Vial',
    unit: 'vial',
    criticality: 'Essential-LifeSaving',
    requiresColdChain: true,
  },
  {
    medicineId: 'MED-06',
    name: 'Ceftriaxone 1g',
    strength: '1g',
    dosageForm: 'Dry Powder Vial',
    unit: 'vial',
    criticality: 'Essential-LifeSaving',
    requiresColdChain: false,
  },
  {
    medicineId: 'MED-07',
    name: 'Amoxicillin 500mg',
    strength: '500mg',
    dosageForm: 'Capsule',
    unit: 'capsule',
    criticality: 'Essential-Standard',
    requiresColdChain: false,
  },
  {
    medicineId: 'MED-08',
    name: 'Ringers Lactate',
    strength: '500mL',
    dosageForm: 'IV Fluid Bag',
    unit: 'bag',
    criticality: 'Essential-LifeSaving',
    requiresColdChain: false,
  },
  {
    medicineId: 'MED-09',
    name: 'Dengue NS1 Antigen Kits',
    strength: 'Single-Test Cassette',
    dosageForm: 'Diagnostic Kit',
    unit: 'kit',
    criticality: 'Essential-LifeSaving',
    requiresColdChain: false,
  },
  {
    medicineId: 'MED-10',
    name: 'Tetanus Toxoid',
    strength: '0.5mL (>=40 IU)',
    dosageForm: 'Injectable Vial',
    unit: 'dose',
    criticality: 'Essential-Standard',
    requiresColdChain: true,
  },
  {
    medicineId: 'MED-11',
    name: 'Metformin 500mg',
    strength: '500mg',
    dosageForm: 'Tablet',
    unit: 'tablet',
    criticality: 'Supportive',
    requiresColdChain: false,
  },
  {
    medicineId: 'MED-12',
    name: 'Adrenaline Bitartrate',
    strength: '1mg/mL (1mL)',
    dosageForm: 'Ampoule',
    unit: 'ampoule',
    criticality: 'Essential-LifeSaving',
    requiresColdChain: false,
  },
];

interface DistrictSeedProfile {
  stateCode: string;
  seedOffset: number;
  warehouseName: string;
  hospitalName: string;
  chcNames: [string, string, string];
  phcNames: [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ];
  blocks: string[];
  outbreakSurges: OutbreakSurgeDefinition[];
}

const DISTRICT_PROFILES: Record<DistrictName, DistrictSeedProfile> = {
  'Raichur, Karnataka': {
    stateCode: 'KA-RCR',
    seedOffset: 101,
    warehouseName: 'District Drug Warehouse — Raichur',
    hospitalName: 'RIMS District Hospital — Raichur',
    chcNames: ['CHC Sindhanur', 'CHC Manvi', 'CHC Devadurga'],
    phcNames: [
      'PHC Maski',
      'PHC Lingasugur Rural',
      'PHC Sirwar',
      'PHC Kavital',
      'PHC Turvihal',
      'PHC Mudgal',
      'PHC Hatti',
      'PHC Gabbur Remote',
      'PHC Jalahalli Riverbank',
      'PHC Arakera Remote',
    ],
    blocks: ['Raichur', 'Sindhanur', 'Manvi', 'Devadurga', 'Lingasugur'],
    outbreakSurges: [
      {
        surgeId: 'SURGE-KA-01',
        label: 'Post-Monsoon Dengue Cluster',
        medicineId: 'MED-09',
        surgeMultiplier: 3.1,
        horizonDays: 14,
        rationale:
          'Elevated vector density in Tungabhadra canal blocks requires rapid NS1 antigen screening across CHCs and PHCs.',
      },
      {
        surgeId: 'SURGE-KA-02',
        label: 'Acute Febrile Fluid Support',
        medicineId: 'MED-08',
        surgeMultiplier: 2.2,
        horizonDays: 14,
        rationale:
          'Projected IV rehydration demand across Manvi and Sindhanur inpatient wards during fever surge.',
      },
    ],
  },
  'Ganjam, Odisha': {
    stateCode: 'OD-GNJ',
    seedOffset: 202,
    warehouseName: 'District Drug Warehouse — Berhampur',
    hospitalName: 'MKCG District Referral Hospital — Ganjam',
    chcNames: ['CHC Aska', 'CHC Bhanjanagar', 'CHC Chhatrapur'],
    phcNames: [
      'PHC Polasara',
      'PHC Kodala',
      'PHC Khallikote',
      'PHC Hinjilicut',
      'PHC Digapahandi',
      'PHC Purushottampur',
      'PHC Buguda',
      'PHC Sorada Remote',
      'PHC Patrapur Foothill',
      'PHC Jagannathprasad Remote',
    ],
    blocks: ['Chhatrapur', 'Aska', 'Bhanjanagar', 'Hinjilicut', 'Digapahandi'],
    outbreakSurges: [
      {
        surgeId: 'SURGE-OD-01',
        label: 'Coastal Acute Diarrheal Surge',
        medicineId: 'MED-03',
        surgeMultiplier: 3.2,
        horizonDays: 14,
        rationale:
          'Seasonal waterlogging in coastal blocks increases pediatric and adult ORS packet demand beyond district buffer.',
      },
      {
        surgeId: 'SURGE-OD-02',
        label: 'Dengue Vector Surveillance Surge',
        medicineId: 'MED-09',
        surgeMultiplier: 2.4,
        horizonDays: 14,
        rationale:
          'Active fever surveillance across Aska and Chhatrapur requires sustained diagnostic kit availability.',
      },
    ],
  },
  'Sitapur, Uttar Pradesh': {
    stateCode: 'UP-STP',
    seedOffset: 303,
    warehouseName: 'District Drug Store — Sitapur',
    hospitalName: 'District Combined Hospital — Sitapur',
    chcNames: ['CHC Biswan', 'CHC Mahmudabad', 'CHC Misrikh'],
    phcNames: [
      'PHC Laharpur',
      'PHC Sidhauli',
      'PHC Hargaon',
      'PHC Khairabad',
      'PHC Tambaur',
      'PHC Pisawan',
      'PHC Maholi',
      'PHC Reusa Remote',
      'PHC Rampur Mathura',
      'PHC Sakran Remote',
    ],
    blocks: ['Sitapur', 'Biswan', 'Mahmudabad', 'Misrikh', 'Laharpur'],
    outbreakSurges: [
      {
        surgeId: 'SURGE-UP-01',
        label: 'Acute Febrile & AES Surge',
        medicineId: 'MED-02',
        surgeMultiplier: 3.0,
        horizonDays: 14,
        rationale:
          'Inpatient antipyretic infusion demand in Sharda-Ghaghara flood plain blocks outpaces current district IV stock.',
      },
      {
        surgeId: 'SURGE-UP-02',
        label: 'Vector Screening Expansion',
        medicineId: 'MED-09',
        surgeMultiplier: 2.3,
        horizonDays: 14,
        rationale:
          'Expanded fever clinic screening across Biswan and Tambaur blocks.',
      },
    ],
  },
};

const BASE_CONSUMPTION_BY_MED: Record<string, number> = {
  'MED-01': 18,
  'MED-02': 14,
  'MED-03': 45,
  'MED-04': 8,
  'MED-05': 6,
  'MED-06': 16,
  'MED-07': 40,
  'MED-08': 20,
  'MED-09': 9,
  'MED-10': 12,
  'MED-11': 35,
  'MED-12': 5,
};

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return dt.toISOString().slice(0, 10);
}

export function daysBetweenIsoDates(fromDate: string, toDate: string): number {
  const [fy, fm, fd] = fromDate.split('-').map(Number);
  const [ty, tm, td] = toDate.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86400000);
}

function buildHistory14d(dailyConsumption: number, rng: () => number): number[] {
  const history: number[] = [];
  for (let i = 0; i < 14; i += 1) {
    const variance = 0.8 + rng() * 0.4;
    history.push(Math.max(1, Math.round(dailyConsumption * variance)));
  }
  return history;
}

function hashStringSeed(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash % 9000) + 400;
}

function buildFacilityNamesByGeography(
  shortDistrict: string,
  geography: DistrictGeography,
): {
  chcNames: [string, string, string];
  phcNames: [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ];
} {
  switch (geography) {
    case 'Island':
      return {
        chcNames: [
          `CHC ${shortDistrict} Harbour`,
          `CHC ${shortDistrict} Central`,
          `CHC ${shortDistrict} Outer Atoll`,
        ],
        phcNames: [
          `PHC ${shortDistrict} North Cove`,
          `PHC ${shortDistrict} Central Ward`,
          `PHC ${shortDistrict} East Point`,
          `PHC ${shortDistrict} South Bay`,
          `PHC ${shortDistrict} Reef Block`,
          `PHC ${shortDistrict} Lagoon Sector`,
          `PHC ${shortDistrict} Channel Link`,
          `PHC ${shortDistrict} Outer Island-A`,
          `PHC ${shortDistrict} Ferry Jetty`,
          `PHC ${shortDistrict} Outer Island-B`,
        ],
      };
    case 'High-Altitude':
      return {
        chcNames: [
          `CHC ${shortDistrict} Lower Valley`,
          `CHC ${shortDistrict} Central`,
          `CHC ${shortDistrict} Upper Reach`,
        ],
        phcNames: [
          `PHC ${shortDistrict} Base Block`,
          `PHC ${shortDistrict} East Slope`,
          `PHC ${shortDistrict} South Meadow`,
          `PHC ${shortDistrict} River Terrace`,
          `PHC ${shortDistrict} North Sector`,
          `PHC ${shortDistrict} Pine Ridge`,
          `PHC ${shortDistrict} Glacier Stream`,
          `PHC ${shortDistrict} Alpine Outpost`,
          `PHC ${shortDistrict} High Pass`,
          `PHC ${shortDistrict} Border Hamlets`,
        ],
      };
    case 'Hilly-NE':
      return {
        chcNames: [
          `CHC ${shortDistrict} Foothills`,
          `CHC ${shortDistrict} Central`,
          `CHC ${shortDistrict} Upper Range`,
        ],
        phcNames: [
          `PHC ${shortDistrict} Circle-1`,
          `PHC ${shortDistrict} Circle-2`,
          `PHC ${shortDistrict} Circle-3`,
          `PHC ${shortDistrict} Circle-4`,
          `PHC ${shortDistrict} Valley Bazar`,
          `PHC ${shortDistrict} Hillock`,
          `PHC ${shortDistrict} Tea Estate`,
          `PHC ${shortDistrict} Remote Hills-A`,
          `PHC ${shortDistrict} Ridge Link`,
          `PHC ${shortDistrict} Remote Hills-B`,
        ],
      };
    case 'Coastal':
      return {
        chcNames: [
          `CHC ${shortDistrict} Coastline`,
          `CHC ${shortDistrict} Central`,
          `CHC ${shortDistrict} Delta`,
        ],
        phcNames: [
          `PHC ${shortDistrict} North Block`,
          `PHC ${shortDistrict} Market Town`,
          `PHC ${shortDistrict} East Ward`,
          `PHC ${shortDistrict} Canal Sector`,
          `PHC ${shortDistrict} West Block`,
          `PHC ${shortDistrict} Coastal Zone`,
          `PHC ${shortDistrict} Estuary`,
          `PHC ${shortDistrict} Creek Side`,
          `PHC ${shortDistrict} Delta Ferry`,
          `PHC ${shortDistrict} Saltpan Remote`,
        ],
      };
    case 'Urban-Metro':
      return {
        chcNames: [
          `CHC ${shortDistrict} North Zone`,
          `CHC ${shortDistrict} Central Polyclinic`,
          `CHC ${shortDistrict} Outer Ward`,
        ],
        phcNames: [
          `UPHC ${shortDistrict} Sector-1`,
          `UPHC ${shortDistrict} Sector-2`,
          `UPHC ${shortDistrict} Market Ward`,
          `UPHC ${shortDistrict} Colony East`,
          `UPHC ${shortDistrict} Transit Hub`,
          `UPHC ${shortDistrict} Industrial Zone`,
          `UPHC ${shortDistrict} South Extension`,
          `UPHC ${shortDistrict} Peripheral-A`,
          `UPHC ${shortDistrict} Metro Fringe`,
          `UPHC ${shortDistrict} Peripheral-B`,
        ],
      };
    case 'Inland-Plains':
    default:
      return {
        chcNames: [
          `CHC ${shortDistrict} North`,
          `CHC ${shortDistrict} Sadar`,
          `CHC ${shortDistrict} East`,
        ],
        phcNames: [
          `PHC ${shortDistrict} Tehsil-1`,
          `PHC ${shortDistrict} Tehsil-2`,
          `PHC ${shortDistrict} Market Block`,
          `PHC ${shortDistrict} West Block`,
          `PHC ${shortDistrict} South Block`,
          `PHC ${shortDistrict} Gramin`,
          `PHC ${shortDistrict} Basin`,
          `PHC ${shortDistrict} Outer Village-A`,
          `PHC ${shortDistrict} Riverbank Link`,
          `PHC ${shortDistrict} Outer Village-B`,
        ],
      };
  }
}

function buildDynamicDistrictProfile(districtId: string): DistrictSeedProfile {
  const stateEntry = findStateOrUtByDistrict(districtId);
  const shortDistrict = districtId.split(',')[0].trim() || districtId;
  const terrain: TerrainProfile = stateEntry.terrainProfile;
  const geography = getDistrictGeography(districtId);
  const { chcNames, phcNames } = buildFacilityNamesByGeography(
    shortDistrict,
    geography,
  );

  const surgesByTerrain: Record<TerrainProfile, OutbreakSurgeDefinition[]> = {
    'High-Altitude': [
      {
        surgeId: `SURGE-${stateEntry.code}-01`,
        label: 'High-Altitude Acute Respiratory & Febrile Surge',
        medicineId: 'MED-02',
        surgeMultiplier: 3.0,
        horizonDays: 14,
        rationale:
          'Winter pass closures and elevated acute febrile admissions increase IV antipyretic demand across remote PHCs.',
      },
      {
        surgeId: `SURGE-${stateEntry.code}-02`,
        label: 'Severe Sepsis & Pneumonia Antibiotic Surge',
        medicineId: 'MED-06',
        surgeMultiplier: 2.3,
        horizonDays: 14,
        rationale:
          'Extended cold-weather inpatient stays strain Ceftriaxone 1g district buffer stock.',
      },
    ],
    Island: [
      {
        surgeId: `SURGE-${stateEntry.code}-01`,
        label: 'Maritime Vector & Malaria Cluster',
        medicineId: 'MED-01',
        surgeMultiplier: 3.1,
        horizonDays: 14,
        rationale:
          'Inter-island ferry scheduling constraints and monsoon humidity raise antimalarial demand beyond local reserves.',
      },
      {
        surgeId: `SURGE-${stateEntry.code}-02`,
        label: 'Dengue NS1 Surveillance Surge',
        medicineId: 'MED-09',
        surgeMultiplier: 2.5,
        horizonDays: 14,
        rationale:
          'Rapid fever clinic screening across outer island PHCs requires additional diagnostic kits.',
      },
    ],
    'Hilly-NE': [
      {
        surgeId: `SURGE-${stateEntry.code}-01`,
        label: 'Hill-Block Malaria & Febrile Surge',
        medicineId: 'MED-01',
        surgeMultiplier: 3.0,
        horizonDays: 14,
        rationale:
          'Forested hill blocks require elevated Artemether-Lumefantrine stocks during vector peak.',
      },
      {
        surgeId: `SURGE-${stateEntry.code}-02`,
        label: 'Vector Screening Expansion',
        medicineId: 'MED-09',
        surgeMultiplier: 2.4,
        horizonDays: 14,
        rationale:
          'Expanded rapid diagnostic testing at border and hill CHCs.',
      },
    ],
    Coastal: [
      {
        surgeId: `SURGE-${stateEntry.code}-01`,
        label: 'Coastal Hydration & Diarrheal Surge',
        medicineId: 'MED-03',
        surgeMultiplier: 3.1,
        horizonDays: 14,
        rationale:
          'Coastal waterlogging drives elevated ORS sachet demand across primary care centres.',
      },
      {
        surgeId: `SURGE-${stateEntry.code}-02`,
        label: 'Vector Fever Screening Surge',
        medicineId: 'MED-09',
        surgeMultiplier: 2.4,
        horizonDays: 14,
        rationale:
          'Elevated dengue surveillance testing across coastal blocks.',
      },
    ],
    'Urban-Metro': [
      {
        surgeId: `SURGE-${stateEntry.code}-01`,
        label: 'Dense Urban Dengue Cluster',
        medicineId: 'MED-09',
        surgeMultiplier: 3.2,
        horizonDays: 14,
        rationale:
          'High outpatient fever clinic throughput outpaces standing district diagnostic inventory.',
      },
      {
        surgeId: `SURGE-${stateEntry.code}-02`,
        label: 'IV Hydration Surge',
        medicineId: 'MED-08',
        surgeMultiplier: 2.3,
        horizonDays: 14,
        rationale:
          'Elevated ward fluid support across urban polyclinics and hospitals.',
      },
    ],
    Plains: [
      {
        surgeId: `SURGE-${stateEntry.code}-01`,
        label: 'Seasonal Vector & Febrile Surge',
        medicineId: 'MED-09',
        surgeMultiplier: 3.1,
        horizonDays: 14,
        rationale:
          'Post-monsoon fever cluster across rural blocks exceeds standing district NS1 inventory.',
      },
      {
        surgeId: `SURGE-${stateEntry.code}-02`,
        label: 'Acute Febrile IV Support',
        medicineId: 'MED-08',
        surgeMultiplier: 2.2,
        horizonDays: 14,
        rationale:
          'Projected inpatient rehydration demand across CHC and PHC wards.',
      },
    ],
  };

  const blockDir = getDistrictBlockDirectory(districtId);

  return {
    stateCode: `${stateEntry.code}-${shortDistrict.slice(0, 3).toUpperCase()}`,
    seedOffset: hashStringSeed(districtId),
    warehouseName: `District Drug Warehouse — ${blockDir.hqCity}`,
    hospitalName: `District Hospital — ${blockDir.hqCity}`,
    chcNames,
    phcNames,
    blocks: blockDir.ruralClusters,
    outbreakSurges: surgesByTerrain[terrain],
  };
}

function buildFacilities(
  profile: DistrictSeedProfile,
  terrain: TerrainProfile,
): Facility[] {
  const facilities: Facility[] = [
    {
      facilityId: 'WH-01',
      name: profile.warehouseName,
      type: 'Warehouse',
      block: profile.blocks[0],
      hasColdChain: true,
      roadRestricted: false,
      distanceFromWarehouseKm: 0,
      populationServed: 2150000,
      dailyOpdFootfall: 0,
    },
    {
      facilityId: 'DH-01',
      name: profile.hospitalName,
      type: 'District Hospital',
      block: profile.blocks[0],
      hasColdChain: true,
      roadRestricted: false,
      distanceFromWarehouseKm: 4,
      populationServed: 420000,
      dailyOpdFootfall: 410,
    },
  ];

  profile.chcNames.forEach((name, idx) => {
    facilities.push({
      facilityId: `CHC-0${idx + 1}`,
      name,
      type: 'CHC',
      block: profile.blocks[(idx + 1) % profile.blocks.length],
      hasColdChain: true,
      roadRestricted: false,
      distanceFromWarehouseKm: 28 + idx * 14,
      populationServed: 145000 + idx * 12000,
      dailyOpdFootfall: 235 - idx * 8,
    });
  });

  const isToughTerrain =
    terrain === 'High-Altitude' ||
    terrain === 'Island' ||
    terrain === 'Hilly-NE';

  profile.phcNames.forEach((name, idx) => {
    const num = idx + 1;
    const facilityId = num < 10 ? `PHC-0${num}` : `PHC-${num}`;
    const isNonColdChainRemote =
      num === 8 || num === 10 || (isToughTerrain && num === 6);
    const isRoadRestricted =
      num === 9 ||
      ((terrain === 'High-Altitude' || terrain === 'Island') && num === 7);
    const dailyOpdFootfall =
      num === 6 ? 76 : isNonColdChainRemote ? 90 : 102 + (idx % 3) * 4;
    facilities.push({
      facilityId,
      name,
      type: 'PHC',
      block: profile.blocks[idx % profile.blocks.length],
      hasColdChain: !isNonColdChainRemote,
      roadRestricted: isRoadRestricted,
      distanceFromWarehouseKm:
        isNonColdChainRemote || isRoadRestricted ? 62 + idx * 4 : 18 + idx * 5,
      populationServed: 32000 + idx * 1800,
      dailyOpdFootfall,
    });
  });

  return facilities;
}

function facilityConsumptionScale(type: FacilityType): number {
  switch (type) {
    case 'Warehouse':
      return 2.4;
    case 'District Hospital':
      return 1.8;
    case 'CHC':
      return 1.0;
    case 'PHC':
      return 0.45;
  }
}

export function generateDistrictTwin(district: DistrictName): DistrictTwin {
  const isFlagship = district in DISTRICT_PROFILES;
  const profile = isFlagship
    ? DISTRICT_PROFILES[district]
    : buildDynamicDistrictProfile(district);
  const stateEntry = findStateOrUtByDistrict(district);
  const terrain: TerrainProfile = isFlagship
    ? 'Plains'
    : stateEntry.terrainProfile;
  const rng = createRng(profile.seedOffset * 7919);
  const facilities = buildFacilities(profile, terrain);
  const medicines = ESSENTIAL_MEDICINES;
  const batches: StockBatchRecord[] = [];

  // Target scenario invariants on Day 0 (2026-11-27):
  // 1) Acute stockout risk (< 3 days coverage) at exactly 3 PHCs: PHC-04, PHC-07, PHC-09
  // 2) Donor surplus (> 25 days coverage) at District Warehouse (WH-01) and 1 CHC (CHC-01)
  // 3) At least 2 near-expiry batches (< 35 days) and 1 already-expired batch (strict exclusion)
  // 4) At least 1 medicine where total district stock is genuinely insufficient for outbreak surge
  const acutePhcMedicineMap: Record<string, string[]> = {
    'PHC-04': ['MED-01', 'MED-06'],
    'PHC-07': ['MED-03', 'MED-08'],
    'PHC-09': ['MED-04', 'MED-12'],
  };

  const surgeShortageMedIds = new Set(profile.outbreakSurges.map((s) => s.medicineId));

  let batchSeq = 1001;
  const nextBatchNumber = (medId: string) => {
    batchSeq += 1;
    return `${profile.stateCode}-${medId.replace('MED-', 'M')}-${batchSeq}`;
  };

  for (const facility of facilities) {
    const scale = facilityConsumptionScale(facility.type);

    for (const med of medicines) {
      // Remote PHCs without cold-chain storage do not stock cold-chain dependent medicines
      if (!facility.hasColdChain && med.requiresColdChain) {
        continue;
      }

      const baseDaily = BASE_CONSUMPTION_BY_MED[med.medicineId] ?? 10;
      const jitter = 0.9 + rng() * 0.2;
      const dailyConsumption = Math.max(2, Math.round(baseDaily * scale * jitter));
      const history14d = buildHistory14d(dailyConsumption, rng);
      const source: DataFeedSource =
        facility.type === 'Warehouse' || facility.type === 'District Hospital'
          ? 'e-Aushadhi Sync'
          : !facility.hasColdChain
            ? 'Register OCR'
            : facility.facilityId === 'PHC-05' && med.medicineId === 'MED-07'
              ? 'AyuGrid Transfer'
              : med.requiresColdChain
                ? 'DVMS Feed'
                : rng() > 0.45
                  ? 'e-Aushadhi Sync'
                  : 'DVMS Feed';

      const lastUpdated =
        source === 'e-Aushadhi Sync'
          ? `${BASE_SIM_DATE}T06:30:00+05:30`
          : source === 'Register OCR'
            ? `${BASE_SIM_DATE}T08:05:00+05:30`
            : source === 'AyuGrid Transfer'
              ? `${BASE_SIM_DATE}T07:45:00+05:30`
              : `${BASE_SIM_DATE}T07:15:00+05:30`;

      // Determine target days of coverage to satisfy exact invariants
      let targetDays = 11 + Math.round(rng() * 7); // 11-18 days healthy baseline

      const isAcutePair =
        acutePhcMedicineMap[facility.facilityId]?.includes(med.medicineId) ?? false;

      if (isAcutePair) {
        // Strictly < 3 days coverage (1.0 - 2.0 days usable stock)
        targetDays = facility.facilityId === 'PHC-09' ? 1 : 2;
      } else if (facility.facilityId === 'WH-01') {
        targetDays = surgeShortageMedIds.has(med.medicineId)
          ? 8
          : 30 + Math.round(rng() * 8);
      } else if (facility.facilityId === 'CHC-01') {
        targetDays = surgeShortageMedIds.has(med.medicineId)
          ? 8
          : 28 + Math.round(rng() * 6);
      } else if (facility.facilityId === 'CHC-02' || facility.facilityId === 'CHC-03') {
        // Keep CHC-02 and CHC-03 below 25 days so exactly WH-01 + 1 CHC hold donor surplus
        targetDays = surgeShortageMedIds.has(med.medicineId)
          ? 5
          : 12 + Math.round(rng() * 7);
      } else if (surgeShortageMedIds.has(med.medicineId)) {
        // Keep surge-constrained medicines tight across district (5-8 days baseline)
        // so 14-day surge at 2.2x-3.2x creates a genuine district-wide deficit
        targetDays =
          facility.facilityId === 'PHC-08' || facility.facilityId === 'PHC-10'
            ? 5
            : 8;
      }

      const reservedQuantity =
        facility.type === 'Warehouse'
          ? Math.round(dailyConsumption * 1.5)
          : facility.type === 'District Hospital'
            ? Math.round(dailyConsumption * 1.0)
            : isAcutePair
              ? 0
              : Math.round(dailyConsumption * 0.5);

      const usableNeeded = Math.max(1, Math.round(dailyConsumption * targetDays));
      const totalQuantity = usableNeeded + reservedQuantity;

      // Normal active batch expiry: 110 to 320 days ahead
      const normalExpiryDays = 110 + Math.round(rng() * 210);

      // Inject controlled near-expiry batches (< 35 days) and expired batches (<= 0 days)
      // 1) Near-expiry batch #1 at DH-01 on MED-06 (21 days left)
      if (facility.facilityId === 'DH-01' && med.medicineId === 'MED-06') {
        const nearPart = Math.max(10, Math.round(usableNeeded * 0.35));
        const mainPart = totalQuantity - nearPart;
        batches.push({
          batchNumber: nextBatchNumber(med.medicineId),
          facilityId: facility.facilityId,
          medicineId: med.medicineId,
          quantity: nearPart,
          reservedQuantity: 0,
          expiryDate: addDaysToIsoDate(BASE_SIM_DATE, 21),
          dailyConsumption,
          history14d,
          lastUpdated,
          source,
        });
        batches.push({
          batchNumber: nextBatchNumber(med.medicineId),
          facilityId: facility.facilityId,
          medicineId: med.medicineId,
          quantity: mainPart,
          reservedQuantity,
          expiryDate: addDaysToIsoDate(BASE_SIM_DATE, normalExpiryDays),
          dailyConsumption,
          history14d,
          lastUpdated,
          source,
        });
        continue;
      }

      // 2) Near-expiry batch #2 at CHC-02 on MED-04 (14 days left)
      if (facility.facilityId === 'CHC-02' && med.medicineId === 'MED-04') {
        const nearPart = Math.max(8, Math.round(usableNeeded * 0.4));
        const mainPart = totalQuantity - nearPart;
        batches.push({
          batchNumber: nextBatchNumber(med.medicineId),
          facilityId: facility.facilityId,
          medicineId: med.medicineId,
          quantity: nearPart,
          reservedQuantity: 0,
          expiryDate: addDaysToIsoDate(BASE_SIM_DATE, 14),
          dailyConsumption,
          history14d,
          lastUpdated,
          source,
        });
        batches.push({
          batchNumber: nextBatchNumber(med.medicineId),
          facilityId: facility.facilityId,
          medicineId: med.medicineId,
          quantity: mainPart,
          reservedQuantity,
          expiryDate: addDaysToIsoDate(BASE_SIM_DATE, normalExpiryDays),
          dailyConsumption,
          history14d,
          lastUpdated,
          source,
        });
        continue;
      }

      // 3) Near-expiry batch #3 at WH-01 on MED-01 (28 days left)
      if (facility.facilityId === 'WH-01' && med.medicineId === 'MED-01') {
        const nearPart = Math.max(25, Math.round(usableNeeded * 0.15));
        const mainPart = totalQuantity - nearPart;
        batches.push({
          batchNumber: nextBatchNumber(med.medicineId),
          facilityId: facility.facilityId,
          medicineId: med.medicineId,
          quantity: nearPart,
          reservedQuantity: 0,
          expiryDate: addDaysToIsoDate(BASE_SIM_DATE, 28),
          dailyConsumption,
          history14d,
          lastUpdated,
          source,
        });
        batches.push({
          batchNumber: nextBatchNumber(med.medicineId),
          facilityId: facility.facilityId,
          medicineId: med.medicineId,
          quantity: mainPart,
          reservedQuantity,
          expiryDate: addDaysToIsoDate(BASE_SIM_DATE, normalExpiryDays),
          dailyConsumption,
          history14d,
          lastUpdated,
          source,
        });
        continue;
      }

      // 4) Already-expired batch at PHC-04 on MED-01 (expired 9 days ago).
      // Strict exclusion guarantees PHC-04 remains in acute stockout risk (< 3 days)
      // despite holding 120 expired physical units on the shelf.
      if (facility.facilityId === 'PHC-04' && med.medicineId === 'MED-01') {
        batches.push({
          batchNumber: nextBatchNumber(med.medicineId),
          facilityId: facility.facilityId,
          medicineId: med.medicineId,
          quantity: 120,
          reservedQuantity: 0,
          expiryDate: addDaysToIsoDate(BASE_SIM_DATE, -9),
          dailyConsumption,
          history14d,
          lastUpdated,
          source,
        });
        batches.push({
          batchNumber: nextBatchNumber(med.medicineId),
          facilityId: facility.facilityId,
          medicineId: med.medicineId,
          quantity: totalQuantity,
          reservedQuantity,
          expiryDate: addDaysToIsoDate(BASE_SIM_DATE, 145),
          dailyConsumption,
          history14d,
          lastUpdated,
          source,
        });
        continue;
      }

      // 5) Second already-expired batch at CHC-03 on MED-07 (expired 4 days ago)
      if (facility.facilityId === 'CHC-03' && med.medicineId === 'MED-07') {
        batches.push({
          batchNumber: nextBatchNumber(med.medicineId),
          facilityId: facility.facilityId,
          medicineId: med.medicineId,
          quantity: 180,
          reservedQuantity: 0,
          expiryDate: addDaysToIsoDate(BASE_SIM_DATE, -4),
          dailyConsumption,
          history14d,
          lastUpdated,
          source,
        });
      }

      batches.push({
        batchNumber: nextBatchNumber(med.medicineId),
        facilityId: facility.facilityId,
        medicineId: med.medicineId,
        quantity: totalQuantity,
        reservedQuantity,
        expiryDate: addDaysToIsoDate(BASE_SIM_DATE, normalExpiryDays),
        dailyConsumption,
        history14d,
        lastUpdated,
        source,
      });
    }
  }

  return {
    district,
    stateCode: profile.stateCode,
    simDate: BASE_SIM_DATE,
    dayOffset: 0,
    facilities,
    medicines,
    batches,
    outbreakSurges: profile.outbreakSurges,
  };
}

export interface CommittedOcrBatch {
  district: DistrictName;
  committedDayOffset: number;
  batch: StockBatchRecord;
  overrideMedicine?: Medicine;
  officerOverrideNote?: string;
}

export interface TwinTransferInstruction {
  district: DistrictName;
  originFacilityId: string;
  destinationFacilityId: string;
  medicineId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Dispatched' | 'Received';
  approvedDayOffset?: number;
  receivedDayOffset?: number;
}

export function resolveMedicineByName(name: string): Medicine | undefined {
  const normalized = name.trim().toLowerCase();
  return ESSENTIAL_MEDICINES.find(
    (m) =>
      m.name.toLowerCase() === normalized ||
      m.medicineId.toLowerCase() === normalized ||
      m.name.toLowerCase().includes(normalized),
  );
}

function applyStepTransfers(
  workingBatches: StockBatchRecord[],
  transfers: TwinTransferInstruction[],
  step: number,
  stepDate: string,
) {
  for (const trf of transfers) {
    const isApprovedOrBeyond =
      trf.status === 'Approved' ||
      trf.status === 'Dispatched' ||
      trf.status === 'Received';

    if (isApprovedOrBeyond && trf.approvedDayOffset === step) {
      const donorBatch = workingBatches.find(
        (b) =>
          b.facilityId === trf.originFacilityId &&
          b.batchNumber === trf.batchNumber,
      );
      if (donorBatch) {
        const available = Math.max(0, donorBatch.quantity - donorBatch.reservedQuantity);
        const reserveAmt = Math.min(available, trf.quantity);
        donorBatch.reservedQuantity += reserveAmt;
      }
    }

    if (trf.status === 'Received' && trf.receivedDayOffset === step) {
      const donorBatch = workingBatches.find(
        (b) =>
          b.facilityId === trf.originFacilityId &&
          b.batchNumber === trf.batchNumber,
      );
      if (donorBatch) {
        const releaseAmt = Math.min(donorBatch.quantity, trf.quantity);
        donorBatch.quantity -= releaseAmt;
        donorBatch.reservedQuantity = Math.max(
          0,
          donorBatch.reservedQuantity - releaseAmt,
        );
        donorBatch.lastUpdated = `${stepDate}T10:30:00+05:30`;

        const destTemplate = workingBatches.find(
          (b) =>
            b.facilityId === trf.destinationFacilityId &&
            b.medicineId === trf.medicineId,
        );
        const dailyConsumption = destTemplate?.dailyConsumption ?? donorBatch.dailyConsumption;
        const history14d = destTemplate?.history14d
          ? [...destTemplate.history14d]
          : Array(14).fill(dailyConsumption);

        workingBatches.push({
          batchNumber: trf.batchNumber,
          facilityId: trf.destinationFacilityId,
          medicineId: trf.medicineId,
          quantity: releaseAmt,
          reservedQuantity: 0,
          expiryDate: trf.expiryDate,
          dailyConsumption,
          history14d,
          lastUpdated: `${stepDate}T10:30:00+05:30`,
          source: 'AyuGrid Transfer',
        });
      }
    }
  }
}

export interface DispensingEvent {
  id: string;
  district: DistrictName;
  dayOffset: number;
  facilityId: string;
  medicineId: string;
  quantity: number;
  source: 'PHC Field Desk' | 'Live Stream';
  timestamp: string;
}

function applyDispensingEventsAtStep(
  workingBatches: StockBatchRecord[],
  events: DispensingEvent[],
  step: number,
  stepDate: string,
) {
  for (const ev of events) {
    if (ev.dayOffset !== step) continue;
    let remaining = ev.quantity;
    const eligible = workingBatches
      .filter(
        (b) =>
          b.facilityId === ev.facilityId &&
          b.medicineId === ev.medicineId &&
          daysBetweenIsoDates(stepDate, b.expiryDate) > 0,
      )
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

    for (const batch of eligible) {
      if (remaining <= 0) break;
      const available = Math.max(0, batch.quantity - batch.reservedQuantity);
      if (available <= 0) continue;
      const take = Math.min(available, remaining);
      batch.quantity -= take;
      remaining -= take;
      batch.lastUpdated = ev.timestamp;
    }
  }
}

/**
 * Deterministically simulate `dayOffset` days forward from BASE_SIM_DATE.
 * Consumes valid non-expired usable stock in FEFO order each day.
 * Applies committed Register OCR batches, stock-conserving transfer state transitions, and live dispensing events.
 */
export function simulateDistrictTwin(
  district: DistrictName,
  dayOffset: number,
  committedRecords: CommittedOcrBatch[] = [],
  transferInstructions: TwinTransferInstruction[] = [],
  dispensingEvents: DispensingEvent[] = [],
): DistrictTwin {
  const baseTwin = generateDistrictTwin(district);
  const matchingCommits = committedRecords.filter(
    (c) => c.district === district && c.committedDayOffset <= dayOffset,
  );
  const matchingTransfers = transferInstructions.filter(
    (t) => t.district === district,
  );
  const matchingDispensing = dispensingEvents.filter(
    (e) => e.district === district && e.dayOffset <= dayOffset,
  );

  const workingBatches: StockBatchRecord[] = baseTwin.batches.map((b) => ({
    ...b,
    history14d: [...b.history14d],
  }));

  const workingMedicines: Medicine[] = [...baseTwin.medicines];
  const seenMedIds = new Set(workingMedicines.map((m) => m.medicineId));
  for (const c of matchingCommits) {
    if (c.overrideMedicine && !seenMedIds.has(c.overrideMedicine.medicineId)) {
      workingMedicines.push(c.overrideMedicine);
      seenMedIds.add(c.overrideMedicine.medicineId);
    }
  }

  for (const c of matchingCommits) {
    if (c.committedDayOffset === 0) {
      workingBatches.push({
        ...c.batch,
        history14d: [...c.batch.history14d],
      });
    }
  }

  applyStepTransfers(workingBatches, matchingTransfers, 0, BASE_SIM_DATE);
  applyDispensingEventsAtStep(workingBatches, matchingDispensing, 0, BASE_SIM_DATE);

  if (dayOffset <= 0) {
    return {
      ...baseTwin,
      medicines: workingMedicines,
      batches: workingBatches,
    };
  }

  for (let step = 1; step <= dayOffset; step += 1) {
    const stepDate = addDaysToIsoDate(BASE_SIM_DATE, step);

    // Group batches by facilityId + medicineId for FEFO consumption
    const grouped = new Map<string, StockBatchRecord[]>();
    for (const batch of workingBatches) {
      const key = `${batch.facilityId}::${batch.medicineId}`;
      const list = grouped.get(key);
      if (list) {
        list.push(batch);
      } else {
        grouped.set(key, [batch]);
      }
    }

    for (const groupBatches of grouped.values()) {
      const dailyDemand = groupBatches[0].dailyConsumption;
      let remainingToConsume = dailyDemand;

      // Consume only from batches NOT expired on stepDate, earliest expiry first (FEFO)
      const eligible = groupBatches
        .filter((b) => daysBetweenIsoDates(stepDate, b.expiryDate) > 0)
        .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

      let consumedToday = 0;
      for (const batch of eligible) {
        if (remainingToConsume <= 0) break;
        const available = Math.max(0, batch.quantity - batch.reservedQuantity);
        if (available <= 0) continue;
        const take = Math.min(available, remainingToConsume);
        batch.quantity -= take;
        remainingToConsume -= take;
        consumedToday += take;
      }

      for (const batch of groupBatches) {
        batch.history14d = [...batch.history14d.slice(1), consumedToday];
        batch.lastUpdated = `${stepDate}T07:15:00+05:30`;
      }
    }

    // Inject batches committed at this simulation step
    for (const c of matchingCommits) {
      if (c.committedDayOffset === step) {
        workingBatches.push({
          ...c.batch,
          history14d: [...c.batch.history14d],
        });
      }
    }

    applyStepTransfers(workingBatches, matchingTransfers, step, stepDate);
    applyDispensingEventsAtStep(workingBatches, matchingDispensing, step, stepDate);
  }

  return {
    ...baseTwin,
    simDate: addDaysToIsoDate(BASE_SIM_DATE, dayOffset),
    dayOffset,
    medicines: workingMedicines,
    batches: workingBatches,
  };
}

export function evaluateBatch(batch: StockBatchRecord, simDate: string): BatchEvaluation {
  const daysToExpiry = daysBetweenIsoDates(simDate, batch.expiryDate);
  const isExpired = daysToExpiry <= 0;
  const isNearExpiry = !isExpired && daysToExpiry < NEAR_EXPIRY_THRESHOLD_DAYS;
  const availableQuantity = Math.max(0, batch.quantity - batch.reservedQuantity);
  // Strict exclusion: expired batches contribute 0 usable units
  const usableQuantity = isExpired ? 0 : availableQuantity;

  return {
    batch,
    daysToExpiry,
    isExpired,
    isNearExpiry,
    availableQuantity,
    usableQuantity,
  };
}

export function computeDistrictKPIs(twin: DistrictTwin): DistrictKPIs {
  const facilityMap = new Map<string, Facility>();
  for (const fac of twin.facilities) {
    facilityMap.set(fac.facilityId, fac);
  }

  const medicineMap = new Map<string, Medicine>();
  for (const med of twin.medicines) {
    medicineMap.set(med.medicineId, med);
  }

  const evaluatedBatches = twin.batches.map((b) => evaluateBatch(b, twin.simDate));

  let totalActiveBatches = 0;
  let totalUsableUnits = 0;
  let totalReservedUnits = 0;
  let expiredBatchesExcludedCount = 0;
  let expiredUnitsExcluded = 0;
  let nearExpiryBatchCount = 0;
  let nearExpiryUnits = 0;

  interface PairAccumulator {
    facility: Facility;
    medicine: Medicine;
    dailyConsumption: number;
    usableStock: number;
    reservedStock: number;
    expiredExcludedStock: number;
    nearExpiryBatchCount: number;
    expiredBatchCount: number;
  }

  const pairMap = new Map<string, PairAccumulator>();

  for (const evalItem of evaluatedBatches) {
    const { batch, isExpired, isNearExpiry, usableQuantity } = evalItem;
    const facility = facilityMap.get(batch.facilityId);
    const medicine = medicineMap.get(batch.medicineId);
    if (!facility || !medicine) continue;

    if (isExpired) {
      expiredBatchesExcludedCount += 1;
      expiredUnitsExcluded += batch.quantity;
    } else {
      totalActiveBatches += 1;
      totalUsableUnits += usableQuantity;
      totalReservedUnits += batch.reservedQuantity;
      if (isNearExpiry) {
        nearExpiryBatchCount += 1;
        nearExpiryUnits += usableQuantity;
      }
    }

    const key = `${facility.facilityId}::${medicine.medicineId}`;
    let acc = pairMap.get(key);
    if (!acc) {
      acc = {
        facility,
        medicine,
        dailyConsumption: batch.dailyConsumption,
        usableStock: 0,
        reservedStock: 0,
        expiredExcludedStock: 0,
        nearExpiryBatchCount: 0,
        expiredBatchCount: 0,
      };
      pairMap.set(key, acc);
    }

    if (isExpired) {
      acc.expiredExcludedStock += batch.quantity;
      acc.expiredBatchCount += 1;
    } else {
      acc.usableStock += usableQuantity;
      acc.reservedStock += batch.reservedQuantity;
      if (isNearExpiry) {
        acc.nearExpiryBatchCount += 1;
      }
    }
  }

  const facilityMedicineStatuses: FacilityMedicineStatus[] = [];
  const acutePhcSet = new Set<string>();
  const donorSurplusFacilitySet = new Set<string>();
  let acuteStockoutPairsCount = 0;
  let coverageSum = 0;

  for (const acc of pairMap.values()) {
    const coverageDays =
      acc.dailyConsumption > 0
        ? Number((acc.usableStock / acc.dailyConsumption).toFixed(1))
        : 0;
    coverageSum += coverageDays;

    const isAcuteStockoutRisk = coverageDays < ACUTE_STOCKOUT_THRESHOLD_DAYS;
    const isDonorSurplus =
      (acc.facility.type === 'Warehouse' || acc.facility.type === 'CHC') &&
      coverageDays > DONOR_SURPLUS_THRESHOLD_DAYS;
    const coldChainViolationRisk =
      acc.medicine.requiresColdChain && !acc.facility.hasColdChain && acc.usableStock > 0;

    if (isAcuteStockoutRisk) {
      acuteStockoutPairsCount += 1;
      if (acc.facility.type === 'PHC') {
        acutePhcSet.add(acc.facility.facilityId);
      }
    }
    if (isDonorSurplus) {
      donorSurplusFacilitySet.add(acc.facility.facilityId);
    }

    facilityMedicineStatuses.push({
      facilityId: acc.facility.facilityId,
      facilityName: acc.facility.name,
      facilityType: acc.facility.type,
      medicineId: acc.medicine.medicineId,
      medicineName: acc.medicine.name,
      criticality: acc.medicine.criticality,
      requiresColdChain: acc.medicine.requiresColdChain,
      hasColdChain: acc.facility.hasColdChain,
      roadRestricted: acc.facility.roadRestricted,
      dailyConsumption: acc.dailyConsumption,
      usableStock: acc.usableStock,
      reservedStock: acc.reservedStock,
      expiredExcludedStock: acc.expiredExcludedStock,
      coverageDays,
      isAcuteStockoutRisk,
      isDonorSurplus,
      coldChainViolationRisk,
      nearExpiryBatchCount: acc.nearExpiryBatchCount,
      expiredBatchCount: acc.expiredBatchCount,
    });
  }

  // Evaluate outbreak surge sufficiency across total district usable stock
  const surgeEvaluations: OutbreakSurgeStatus[] = twin.outbreakSurges.map((surge) => {
    const med = medicineMap.get(surge.medicineId);
    const matchingPairs = facilityMedicineStatuses.filter(
      (s) => s.medicineId === surge.medicineId,
    );
    const baselineDailyDemand = matchingPairs.reduce(
      (sum, s) => sum + s.dailyConsumption,
      0,
    );
    const totalUsableDistrictStock = matchingPairs.reduce(
      (sum, s) => sum + s.usableStock,
      0,
    );
    const expiredExcludedDistrictStock = matchingPairs.reduce(
      (sum, s) => sum + s.expiredExcludedStock,
      0,
    );

    const surgeDailyDemand = Math.round(baselineDailyDemand * surge.surgeMultiplier);
    const totalSurgeDemand = surgeDailyDemand * surge.horizonDays;
    const deficitUnits = Math.max(0, totalSurgeDemand - totalUsableDistrictStock);
    const coveragePercent =
      totalSurgeDemand > 0
        ? Math.min(100, Math.round((totalUsableDistrictStock / totalSurgeDemand) * 100))
        : 100;

    return {
      surgeId: surge.surgeId,
      label: surge.label,
      medicineId: surge.medicineId,
      medicineName: med?.name ?? surge.medicineId,
      unit: med?.unit ?? 'units',
      horizonDays: surge.horizonDays,
      surgeMultiplier: surge.surgeMultiplier,
      baselineDailyDemand,
      surgeDailyDemand,
      totalSurgeDemand,
      totalUsableDistrictStock,
      expiredExcludedDistrictStock,
      deficitUnits,
      coveragePercent,
      isInsufficient: totalUsableDistrictStock < totalSurgeDemand,
      rationale: surge.rationale,
    };
  });

  const insufficientSurgeMedicinesCount = surgeEvaluations.filter(
    (s) => s.isInsufficient,
  ).length;

  const remoteNonColdChainPhcs = twin.facilities.filter(
    (f) => f.type === 'PHC' && !f.hasColdChain,
  ).length;
  const roadRestrictedPhcs = twin.facilities.filter(
    (f) => f.type === 'PHC' && f.roadRestricted,
  ).length;
  const coldChainCompliantFacilities = twin.facilities.filter(
    (f) => f.hasColdChain,
  ).length;

  const averageDistrictCoverageDays =
    facilityMedicineStatuses.length > 0
      ? Number((coverageSum / facilityMedicineStatuses.length).toFixed(1))
      : 0;

  return {
    simDate: twin.simDate,
    totalFacilities: twin.facilities.length,
    remoteNonColdChainPhcs,
    roadRestrictedPhcs,
    totalMedicinesTracked: twin.medicines.length,
    totalActiveBatches,
    totalUsableUnits,
    totalReservedUnits,
    expiredBatchesExcludedCount,
    expiredUnitsExcluded,
    nearExpiryBatchCount,
    nearExpiryUnits,
    acuteStockoutPhcCount: acutePhcSet.size,
    acuteStockoutPhcIds: Array.from(acutePhcSet).sort(),
    acuteStockoutPairsCount,
    donorSurplusFacilitiesCount: donorSurplusFacilitySet.size,
    donorSurplusFacilityIds: Array.from(donorSurplusFacilitySet).sort(),
    insufficientSurgeMedicinesCount,
    surgeEvaluations,
    facilityMedicineStatuses,
    evaluatedBatches,
    averageDistrictCoverageDays,
    coldChainCompliantFacilities,
  };
}

export interface FacilityNodeSummary {
  facility: Facility;
  parentFacilityId: string | null;
  reserveThresholdDays: number;
  usableUnits: number;
  reservedUnits: number;
  expiredExcludedUnits: number;
  daysOfCover: number;
  surplusBufferCoverageDays: number;
  minCoverageDays: number;
  minCoverageMedicineName: string;
  acuteLinesCount: number;
  watchLinesCount: number;
  donorSurplusLinesCount: number;
  riskTier: FacilityRiskTier;
}

export function getParentFacilityId(facilityId: string): string | null {
  if (facilityId === 'WH-01') return null;
  if (
    facilityId === 'DH-01' ||
    facilityId === 'CHC-01' ||
    facilityId === 'CHC-02' ||
    facilityId === 'CHC-03'
  ) {
    return 'WH-01';
  }
  if (facilityId === 'PHC-01' || facilityId === 'PHC-02' || facilityId === 'PHC-03') {
    return 'CHC-01';
  }
  if (facilityId === 'PHC-04' || facilityId === 'PHC-05' || facilityId === 'PHC-06') {
    return 'CHC-02';
  }
  return 'CHC-03';
}

export function computeFacilitySummaries(
  twin: DistrictTwin,
  kpis: DistrictKPIs,
): FacilityNodeSummary[] {
  return twin.facilities.map((facility) => {
    const statuses = kpis.facilityMedicineStatuses.filter(
      (s) => s.facilityId === facility.facilityId,
    );
    const usableUnits = statuses.reduce((sum, s) => sum + s.usableStock, 0);
    const reservedUnits = statuses.reduce((sum, s) => sum + s.reservedStock, 0);
    const expiredExcludedUnits = statuses.reduce(
      (sum, s) => sum + s.expiredExcludedStock,
      0,
    );

    const sortedByCov = [...statuses].sort((a, b) => a.coverageDays - b.coverageDays);
    const minItem = sortedByCov[0];
    const minCoverageDays = minItem ? minItem.coverageDays : 0;
    const minCoverageMedicineName = minItem ? minItem.medicineName : 'N/A';

    const acuteLinesCount = statuses.filter((s) => s.isAcuteStockoutRisk).length;
    const watchLinesCount = statuses.filter(
      (s) => !s.isAcuteStockoutRisk && s.coverageDays < WATCH_COVERAGE_THRESHOLD_DAYS,
    ).length;
    const surplusStatuses = statuses.filter((s) => s.isDonorSurplus);
    const donorSurplusLinesCount = surplusStatuses.length;
    const surplusDailyBurn = surplusStatuses.reduce(
      (sum, s) => sum + s.dailyConsumption,
      0,
    );
    const surplusStockUnits = surplusStatuses.reduce(
      (sum, s) => sum + s.usableStock,
      0,
    );
    const surplusBufferCoverageDays =
      surplusDailyBurn > 0
        ? Number((surplusStockUnits / surplusDailyBurn).toFixed(1))
        : 0;

    let riskTier: FacilityRiskTier = 'Healthy';
    if (minCoverageDays < ACUTE_STOCKOUT_THRESHOLD_DAYS) {
      riskTier = 'Critical';
    } else if (minCoverageDays < WATCH_COVERAGE_THRESHOLD_DAYS) {
      riskTier = 'Watch';
    } else if (donorSurplusLinesCount > 0) {
      riskTier = 'Surplus';
    }

    const daysOfCover =
      riskTier === 'Surplus' && surplusBufferCoverageDays > 0
        ? surplusBufferCoverageDays
        : minCoverageDays;

    return {
      facility,
      parentFacilityId: getParentFacilityId(facility.facilityId),
      reserveThresholdDays: getFacilityReserveThresholdDays(facility.type),
      usableUnits,
      reservedUnits,
      expiredExcludedUnits,
      daysOfCover,
      surplusBufferCoverageDays,
      minCoverageDays,
      minCoverageMedicineName,
      acuteLinesCount,
      watchLinesCount,
      donorSurplusLinesCount,
      riskTier,
    };
  });
}

export type OpdVarianceStatus =
  | 'Normal'
  | 'Elevated Variance'
  | 'Audit Review Flag';

export interface OpdVarianceFacilityRow {
  facilityId: string;
  facilityName: string;
  facilityType: FacilityType;
  dailyOpdFootfall: number;
  expectedFromOpdUnits: number;
  baselineBurnUnits: number;
  liveDispensedUnits: number;
  observedUnits: number;
  variancePercent: number;
  status: OpdVarianceStatus;
}

export function computeOpdVarianceReport(
  twin: DistrictTwin,
  kpis: DistrictKPIs,
  dispensingEvents: DispensingEvent[],
): OpdVarianceFacilityRow[] {
  const clinicalFacilities = twin.facilities.filter(
    (f) => f.dailyOpdFootfall > 0,
  );

  const rows: OpdVarianceFacilityRow[] = clinicalFacilities.map((fac) => {
    const baselineBurnUnits = kpis.facilityMedicineStatuses
      .filter((s) => s.facilityId === fac.facilityId)
      .reduce((sum, s) => sum + s.dailyConsumption, 0);

    const liveDispensedUnits = dispensingEvents
      .filter(
        (e) =>
          e.district === twin.district &&
          e.facilityId === fac.facilityId &&
          e.dayOffset === twin.dayOffset,
      )
      .reduce((sum, e) => sum + e.quantity, 0);

    const expectedFromOpdUnits = Math.max(1, fac.dailyOpdFootfall);
    const observedUnits = baselineBurnUnits + liveDispensedUnits;
    const variancePercent = Number(
      (
        ((observedUnits - expectedFromOpdUnits) / expectedFromOpdUnits) *
        100
      ).toFixed(1),
    );

    let status: OpdVarianceStatus = 'Normal';
    if (variancePercent >= 45) {
      status = 'Audit Review Flag';
    } else if (variancePercent >= 20) {
      status = 'Elevated Variance';
    }

    return {
      facilityId: fac.facilityId,
      facilityName: fac.name,
      facilityType: fac.type,
      dailyOpdFootfall: fac.dailyOpdFootfall,
      expectedFromOpdUnits,
      baselineBurnUnits,
      liveDispensedUnits,
      observedUnits,
      variancePercent,
      status,
    };
  });

  rows.sort((a, b) => b.variancePercent - a.variancePercent);
  return rows;
}
