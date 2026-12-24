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
    // 화면이 정신없어 바퀴벌레, 미꾸라지, 버려진 거북, 쥐왕, 뉴트리아는 뺐다(12/24 사용자 결정, 정의는 남김)
    // 통로(턱)에는 한 번에 walkMax 마리까지만 두고, 대신 통로 먹이는 walkFeed 배로 자란다(12/24 사용자 결정)
    population: 34,
    walkMax: 10,
    walkFeed: 2,
    tiers: [
      [{ t: 'rat', s: 0.6 }, { t: 'larvae', s: 0.3, w: 0.7 }],
      [{ t: 'bullfrog', s: 0.8 }, { t: 'pigeon', s: 0.8 }],
      [{ t: 'snapper', s: 0.82 }, { t: 'dog', s: 0.8 }],
      [{ t: 'raccoon', s: 0.86 }, { t: 'catfish', s: 0.86 }, { t: 'snakehead', s: 0.84 }],
    ],
    // 왜가리는 실제 크기(약 1m)에 맞춰 너구리보다 조금 큰 정도
    hazards: [{ t: 'eel', at: PREDATOR_AT }, { t: 'heron', at: HERON_AT }],
  },
  // 사람이 만든 세 지역은 실제 크기에 맞춘다(12/23). 내 크기 숫자 = 그려진 내 몸 길이(반지름의 4배).
  // 단계마다 먹이는 실제 길이가 내 몸의 약 0.4~1.2배인 것. 군대와 경찰도 실제 크기이고 먹을 수 있다.
  {
    id: 'alley', name: '뒷골목', harm: 2, form: 2, sub: 0, mech: 'alley', top: true, alert: true,
    // 위에서 본 크기: 사람 0.5 m(어깨), 자전거 1.7, 경차 3.6, 승용차 4.7, 쓰레기차 8
    sizes: [1, 1.7, 2.9, 4.9, 8.4],
    owner: 'garbage', ownerS: 0.65,
    tiers: [
      [{ t: 'person', s: 0.98, w: 0.8, group: 1 }, { t: 'drunk', s: 0.93, w: 0.6 }, { t: 'cat', s: 1.08 }, { t: 'pigeons', s: 1.38, w: 0.6 }, { t: 'bin', s: 1.06 }, { t: 'vending', s: 1.6 }, { t: 'signboard', s: 1.1 }],
      [{ t: 'bicycle', s: 1.67 }, { t: 'moto', s: 1.78 }, { t: 'thug', s: 0.59 }, { t: 'cart', s: 1.45 }, { t: 'bench', s: 1.46 }, { t: 'clothesBin', s: 1.08 }, { t: 'acUnits', s: 1.57 }],
      [{ t: 'stall', s: 1.51 }, { t: 'forklift', s: 1.32 }, { t: 'pole', s: 0.73 }, { t: 'kcar', s: 1.38 }],
      [{ t: 'parked', s: 0.85 }, { t: 'van', s: 0.83 }, { t: 'minitruck', s: 0.79 }, { t: 'foodtruck', s: 0.87 }, { t: 'container', s: 1.53 }],
    ],
    hazards: [{ t: 'police', tier: 3, at: 3.02, from: 0, alert: 1, max: 3 }],
  },
  {
    id: 'road', name: '도로', harm: 3, form: 2, sub: 1, mech: 'road', ground: true, sky: true, alert: true,
    // 승용차 4.6 m, 버스 11, 트레일러 17, 톨게이트 40, 고가 열차 70
    sizes: [8.4, 14, 24, 41, 70],
    owner: 'train', ownerS: 0.66,
    tiers: [
      [{ t: 'person', s: 0.36 }, { t: 'car', s: 0.66, w: 1.4 }, { t: 'patrolcar', s: 0.75, w: 0.7 }, { t: 'taxi', s: 0.68 }, { t: 'delivery', s: 0.39 }, { t: 'tree', s: 0.97 }, { t: 'signal', s: 0.78 }],
      [{ t: 'bus', s: 0.63 }, { t: 'firetruck', s: 0.58 }, { t: 'tow', s: 0.49 }, { t: 'coach', s: 0.68 }, { t: 'ladder', s: 0.77 }, { t: 'busstop', s: 0.73 }, { t: 'mixer', s: 0.58 }],
      [{ t: 'truck', s: 0.39 }, { t: 'excavator', s: 0.4 }, { t: 'tanker', s: 0.43 }, { t: 'dbus', s: 0.41 }, { t: 'trailer', s: 0.45 }, { t: 'gantry', s: 0.8 }],
      [{ t: 'overpass', s: 0.53 }, { t: 'gas', s: 0.76 }, { t: 'tollgate', s: 0.74 }, { t: 'crane', s: 0.79 }, { t: 'pylon', s: 1.19 }, { t: 'parkTower', s: 0.73 }],
    ],
    // 군 트럭 8.5 m, 장갑차 7 m, 전차 10 m: 0단계에서는 나만 한 위협, 1단계부터 먹는다
    hazards: [
      { t: 'mtruck', tier: 1, at: 0.24, from: 0, alert: 1, max: 2 },
      { t: 'armored', tier: 1, at: 0.23, from: 0, alert: 2, max: 2 },
      { t: 'tank', tier: 1, at: 0.6, from: 0, max: 2 },
    ],
  },
  {
    id: 'city', name: '도시', harm: 3, form: 3, sub: 0, mech: 'city', ground: true, sky: true, walk: ['amoeba'], alert: true,
    // 아파트 60 m, 빌딩 120, 고층 빌딩 200, 대교 400, 가장 높은 탑 555
    sizes: [70, 120, 200, 340, 580],
    owner: 'tower', ownerS: 0.66,
    tiers: [
      [{ t: 'house', s: 0.22 }, { t: 'church', s: 0.38 }, { t: 'firestation', s: 0.37 }, { t: 'apartment', s: 0.91 }, { t: 'school', s: 0.92 }, { t: 'hospital', s: 0.8 }, { t: 'plane', s: 0.86, w: 0.7 }],
      [{ t: 'building', s: 0.96 }, { t: 'hotel', s: 0.74 }, { t: 'factory', s: 0.98 }, { t: 'warehouse', s: 0.79 }, { t: 'subway', s: 0.72 }, { t: 'mart', s: 0.68 }, { t: 'dept', s: 0.88 }],
      [{ t: 'skyscraper', s: 0.76 }, { t: 'txtower', s: 0.7 }, { t: 'aptBlock', s: 0.86 }, { t: 'dome', s: 1.01 }],
      [{ t: 'stadium', s: 0.77, w: 0.6 }, { t: 'mall', s: 0.87 }, { t: 'terminal', s: 0.8 }, { t: 'bridge', s: 0.92 }, { t: 'megatower', s: 0.84 }, { t: 'powerplant', s: 0.92 }],
    ],
    // 공격 헬기 18 m, 전투기 19 m: 작지만 쏘고, 처음부터 먹을 수 있다
    hazards: [
      { t: 'gunship', tier: 0, at: -2.49, from: 0, alert: 1, max: 2 },
      { t: 'jet', tier: 0, at: -2.29, from: 0, max: 2 },
    ],
  },
];
