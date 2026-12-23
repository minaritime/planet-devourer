/** 끝까지 못 먹는 포식자의 크기(단계). 그 지역에서 내 최대 크기(4)보다 조금 크다 */
const PREDATOR_AT = 4.3;
const HERON_AT = 3.3;

/**
 * sizes: 단계마다 내 크기(미터). 다섯 번째 값이 주인의 크기다.
 * tiers: 단계마다 먹이. s = 몸 크기 비율(그 단계의 내 몸 = 1), w = 나오는 비중
 * hazards: tier 를 적으면 그 단계부터 먹을 수 있고, 없으면 끝까지 못 먹는 포식자다.
 *          포식자의 수는 내 단계에 따라 늘고(balance.js PREDATOR_COUNT), max 로 줄일 수 있다.
 *          at = 몸 크기를 정하는 단계, from = 나오기 시작하는 단계, alert = 필요한 경보
 * walk: true 면 모두 걷고, 미생물 id 목록이면 그 미생물만 걷는다(나머지는 난다)
 * ownerS: 주인의 몸 크기 비율(4단계 기준, 기본 0.88)
 * harm: 이 지역의 포식자와 주인에게 부딪히면 잃는 체력, chain: 무는 먹이끼리 잡아먹는 먹이사슬
 */
export const REGIONS = [
  {
    id: 'vent', name: '심해', chain: true, harm: 2, form: 0, sub: 0, mech: 'vent', ground: true, height: 7000,
    sizes: [1e-5, 1e-4, 1e-3, 1e-2, 5e-2],
    owner: 'shrimp',
    tiers: [
      [{ t: 'detritus', s: 0.42 }, { t: 'bacteria', s: 0.55 }],
      [{ t: 'ciliate', s: 0.84 }],
      [{ t: 'copepod', s: 0.84 }],
      [{ t: 'amphipod', s: 0.84 }, { t: 'jelly', s: 0.86, w: 0.6 }],
    ],
    hazards: [{ t: 'angler', at: PREDATOR_AT }],
  },
  {
    id: 'sea', name: '바다', chain: true, harm: 2, form: 1, sub: 0, mech: 'current', ground: true, height: 7000, surface: true,
    sizes: [0.05, 0.1, 0.15, 0.2, 0.3],
    owner: 'octopus',
    tiers: [
      [{ t: 'fry', s: 0.5 }],
      [{ t: 'anchovy', s: 0.8 }, { t: 'crab', s: 0.8, w: 0.5 }],
      [{ t: 'jack', s: 0.86 }],
      [{ t: 'mackerel', s: 0.86 }, { t: 'squid', s: 0.86, w: 0.7 }],
    ],
    hazards: [{ t: 'shark', at: PREDATOR_AT }, { t: 'whale', at: 5, max: 1 }],
  },
  {
    id: 'sewer', name: '하수구', chain: true, harm: 2, form: 1, sub: 1, mech: 'sewer', walk: true,
    sizes: [0.3, 0.4, 0.5, 0.7, 1],
    owner: 'croc',
    tiers: [
      [{ t: 'roach', s: 0.4 }, { t: 'rat', s: 0.6 }, { t: 'loach', s: 0.55 }, { t: 'larvae', s: 0.3, w: 0.7 }],
      [{ t: 'turtle', s: 0.84 }, { t: 'ratking', s: 0.8 }, { t: 'bullfrog', s: 0.8 }],
      [{ t: 'snapper', s: 0.82 }, { t: 'dog', s: 0.8 }, { t: 'nutria', s: 0.8 }],
      [{ t: 'raccoon', s: 0.86 }, { t: 'catfish', s: 0.86 }, { t: 'snakehead', s: 0.84 }],
    ],
    // 왜가리는 실제 크기(약 1m)에 맞춰 너구리보다 조금 큰 정도
    hazards: [{ t: 'eel', at: PREDATOR_AT }, { t: 'heron', at: HERON_AT }],
  },
  {
    id: 'alley', name: '뒷골목', harm: 2, form: 2, sub: 0, mech: 'alley', top: true, alert: true,
    // 실제 크기에 맞춤(12/23): 사람 0.5 m(위에서 본 어깨), 자전거 1.7, 경차 3.6, 승용차 4.7, 쓰레기차 8
    sizes: [1, 1.7, 2.9, 4.9, 8],
    owner: 'garbage', ownerS: 0.33,
    tiers: [
      [{ t: 'person', s: 0.49, w: 0.8, group: 1 }, { t: 'drunk', s: 0.45, w: 0.6 }, { t: 'cat', s: 0.54 }, { t: 'pigeons', s: 0.6, w: 0.6 }, { t: 'bin', s: 0.53 }, { t: 'vending', s: 0.8 }, { t: 'signboard', s: 0.54 }],
      [{ t: 'moto', s: 0.88 }, { t: 'thug', s: 0.3 }, { t: 'cart', s: 0.68 }, { t: 'bench', s: 0.73 }, { t: 'clothesBin', s: 0.63 }, { t: 'bicycle', s: 0.84 }, { t: 'acUnits', s: 0.7 }],
      [{ t: 'stall', s: 0.75 }, { t: 'kcar', s: 0.69 }, { t: 'minitruck', s: 0.67 }, { t: 'foodtruck', s: 0.74 }, { t: 'pole', s: 0.44 }],
      [{ t: 'parked', s: 0.43 }, { t: 'van', s: 0.42 }, { t: 'forklift', s: 0.36 }, { t: 'container', s: 0.75 }],
    ],
    // 경찰차는 3단계부터 먹지만 크기는 실제 승용차만 하다
    hazards: [{ t: 'police', tier: 3, at: 1.7, from: 0, alert: 1, max: 3 }],
  },
  {
    id: 'road', name: '도로', harm: 3, form: 2, sub: 1, mech: 'road', ground: true, sky: true, alert: true,
    sizes: [8, 12, 18, 25, 40],
    owner: 'train',
    tiers: [
      [{ t: 'person', s: 0.3 }, { t: 'car', s: 0.6, w: 1.4 }, { t: 'patrolcar', s: 0.6, w: 0.7 }, { t: 'taxi', s: 0.6 }, { t: 'delivery', s: 0.45 }, { t: 'tree', s: 0.7 }, { t: 'signal', s: 0.6 }],
      [{ t: 'bus', s: 0.72 }, { t: 'firetruck', s: 0.72 }, { t: 'tow', s: 0.7 }, { t: 'coach', s: 0.74 }, { t: 'ladder', s: 0.74 }, { t: 'busstop', s: 0.7 }],
      [{ t: 'truck', s: 0.76 }, { t: 'mixer', s: 0.76 }, { t: 'excavator', s: 0.74 }, { t: 'tanker', s: 0.78 }, { t: 'dbus', s: 0.76 }],
      [{ t: 'overpass', s: 0.86 }, { t: 'gas', s: 0.84 }, { t: 'trailer', s: 0.84 }, { t: 'tollgate', s: 0.86 }, { t: 'gantry', s: 0.8 }],
    ],
    hazards: [
      { t: 'mtruck', tier: 2, at: 2, from: 0, alert: 1, max: 2 },
      { t: 'armored', tier: 3, at: 3, from: 1, alert: 2, max: 2 },
      { t: 'tank', at: PREDATOR_AT },
    ],
  },
  {
    id: 'city', name: '도시', harm: 3, form: 2, sub: 2, mech: 'city', ground: true, sky: true, walk: ['amoeba'], alert: true,
    sizes: [40, 80, 150, 300, 500],
    owner: 'tower',
    tiers: [
      [{ t: 'crowd', s: 0.34 }, { t: 'house', s: 0.55 }, { t: 'shop', s: 0.62 }, { t: 'heli', s: 0.5, w: 0.6 }, { t: 'church', s: 0.6 }, { t: 'store', s: 0.5 }, { t: 'firestation', s: 0.62 }],
      [{ t: 'plane', s: 0.84, w: 0.7 }, { t: 'apartment', s: 0.74 }, { t: 'school', s: 0.74 }, { t: 'hospital', s: 0.76 }, { t: 'mart', s: 0.7 }, { t: 'subway', s: 0.8 }],
      [{ t: 'building', s: 0.76 }, { t: 'dept', s: 0.78 }, { t: 'hotel', s: 0.78 }, { t: 'factory', s: 0.76 }, { t: 'warehouse', s: 0.74 }],
      [{ t: 'skyscraper', s: 0.78 }, { t: 'stadium', s: 0.86, w: 0.6 }, { t: 'txtower', s: 0.8 }, { t: 'mall', s: 0.84 }, { t: 'bridge', s: 0.86 }, { t: 'terminal', s: 0.84 }],
    ],
    hazards: [
      { t: 'gunship', tier: 2, at: 2, from: 0, alert: 1, max: 2 },
      { t: 'jet', at: PREDATOR_AT },
    ],
  },
];
