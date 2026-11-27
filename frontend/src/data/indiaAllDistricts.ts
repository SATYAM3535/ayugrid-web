import {
  ALL_DISTRICTS,
  DistrictGeography,
  FLAGSHIP_BENCHMARK_DISTRICTS,
  INDIA_STATES_AND_UTS,
  findStateOrUtByDistrict,
  findStateOrUtByName,
  getDistrictGeography,
} from './indiaRegistry';

export {
  ALL_DISTRICTS,
  FLAGSHIP_BENCHMARK_DISTRICTS,
  INDIA_STATES_AND_UTS,
  findStateOrUtByDistrict,
  findStateOrUtByName,
  getDistrictGeography,
};

export interface DistrictBlockDirectory {
  districtId: string;
  hqCity: string;
  blockTowns: [string, string, string];
  ruralClusters: [string, string, string, string, string];
  allBlocks: string[];
}

const FLAGSHIP_BLOCKS: Record<string, DistrictBlockDirectory> = {
  'Raichur, Karnataka': {
    districtId: 'Raichur, Karnataka',
    hqCity: 'Raichur',
    blockTowns: ['Sindhanur', 'Manvi', 'Devadurga'],
    ruralClusters: ['Raichur', 'Sindhanur', 'Manvi', 'Devadurga', 'Lingasugur'],
    allBlocks: ['Raichur', 'Sindhanur', 'Manvi', 'Devadurga', 'Lingasugur'],
  },
  'Ganjam, Odisha': {
    districtId: 'Ganjam, Odisha',
    hqCity: 'Berhampur / Chhatrapur',
    blockTowns: ['Aska', 'Bhanjanagar', 'Chhatrapur'],
    ruralClusters: [
      'Chhatrapur',
      'Aska',
      'Bhanjanagar',
      'Hinjilicut',
      'Digapahandi',
    ],
    allBlocks: [
      'Chhatrapur',
      'Aska',
      'Bhanjanagar',
      'Hinjilicut',
      'Digapahandi',
    ],
  },
  'Sitapur, Uttar Pradesh': {
    districtId: 'Sitapur, Uttar Pradesh',
    hqCity: 'Sitapur',
    blockTowns: ['Biswan', 'Mahmudabad', 'Misrikh'],
    ruralClusters: ['Sitapur', 'Biswan', 'Mahmudabad', 'Misrikh', 'Laharpur'],
    allBlocks: ['Sitapur', 'Biswan', 'Mahmudabad', 'Misrikh', 'Laharpur'],
  },
};

export function getDistrictBlockDirectory(
  districtId: string,
): DistrictBlockDirectory {
  if (FLAGSHIP_BLOCKS[districtId]) {
    return FLAGSHIP_BLOCKS[districtId];
  }

  const short = districtId.split(',')[0].trim() || districtId;
  const geo: DistrictGeography = getDistrictGeography(districtId);

  if (geo === 'Urban-Metro') {
    const hqCity = `${short} City HQ`;
    const blockTowns: [string, string, string] = [
      `${short} North Zone`,
      `${short} Central Zone`,
      `${short} South Zone`,
    ];
    const ruralClusters: [string, string, string, string, string] = [
      hqCity,
      `${short} North Zone`,
      `${short} Central Zone`,
      `${short} East Extension`,
      `${short} Peripheral Ward`,
    ];
    return {
      districtId,
      hqCity,
      blockTowns,
      ruralClusters,
      allBlocks: Array.from(new Set([hqCity, ...blockTowns, ...ruralClusters])),
    };
  }

  if (geo === 'Island') {
    const hqCity = `${short} Town HQ`;
    const blockTowns: [string, string, string] = [
      `${short} Harbour Block`,
      `${short} Central Block`,
      `${short} Outer Atoll`,
    ];
    const ruralClusters: [string, string, string, string, string] = [
      hqCity,
      `${short} Harbour Block`,
      `${short} Central Block`,
      `${short} Lagoon Cluster`,
      `${short} Outer Jetty`,
    ];
    return {
      districtId,
      hqCity,
      blockTowns,
      ruralClusters,
      allBlocks: Array.from(new Set([hqCity, ...blockTowns, ...ruralClusters])),
    };
  }

  if (geo === 'High-Altitude') {
    const hqCity = `${short} Town HQ`;
    const blockTowns: [string, string, string] = [
      `${short} Lower Valley`,
      `${short} Central Tehsil`,
      `${short} Upper Reach`,
    ];
    const ruralClusters: [string, string, string, string, string] = [
      hqCity,
      `${short} Lower Valley`,
      `${short} Central Tehsil`,
      `${short} Alpine Cluster`,
      `${short} High Pass Block`,
    ];
    return {
      districtId,
      hqCity,
      blockTowns,
      ruralClusters,
      allBlocks: Array.from(new Set([hqCity, ...blockTowns, ...ruralClusters])),
    };
  }

  if (geo === 'Coastal') {
    const hqCity = `${short} City`;
    const blockTowns: [string, string, string] = [
      `${short} Coastal Block`,
      `${short} Central Block`,
      `${short} Delta Block`,
    ];
    const ruralClusters: [string, string, string, string, string] = [
      hqCity,
      `${short} Coastal Block`,
      `${short} Central Block`,
      `${short} Delta Block`,
      `${short} Creek Cluster`,
    ];
    return {
      districtId,
      hqCity,
      blockTowns,
      ruralClusters,
      allBlocks: Array.from(new Set([hqCity, ...blockTowns, ...ruralClusters])),
    };
  }

  // Inland Plains & Hill-NE defaults cleanly without ferry/island labels
  const hqCity = `${short} City`;
  const blockTowns: [string, string, string] = [
    `${short} North Block`,
    `${short} Sadar Block`,
    `${short} East Block`,
  ];
  const ruralClusters: [string, string, string, string, string] = [
    hqCity,
    `${short} North Block`,
    `${short} Sadar Block`,
    `${short} East Block`,
    `${short} West Block`,
  ];
  return {
    districtId,
    hqCity,
    blockTowns,
    ruralClusters,
    allBlocks: Array.from(new Set([hqCity, ...blockTowns, ...ruralClusters])),
  };
}
