/**
 * sizes: 단계마다 내 크기(미터). 다섯 번째 값이 주인의 크기다.
 * tiers: 단계마다 먹이. s = 몸 크기 비율(그 단계의 내 몸 = 1), w = 나오는 비중
 * hazards: tier 를 적으면 그 단계부터 먹을 수 있고, 없으면 끝까지 못 먹는다.
 *          at = 몸 크기를 정하는 단계, from = 나오기 시작하는 단계, alert = 필요한 경보
 * harm: 이 지역의 포식자와 주인에게 부딪히면 잃는 체력
 */
export const REGIONS = [
  {
    id: 'vent', name: '심해', harm: 2, form: 0, sub: 0, mech: 'vent', ground: true, height: 7000,
    sizes: [1e-5, 1e-4, 1e-3, 1e-2, 5e-2],
    owner: 'shrimp',
    tiers: [
      [{ t: 'detritus', s: 0.42 }, { t: 'bacteria', s: 0.55 }],
      [{ t: 'ciliate', s: 0.84 }],
      [{ t: 'copepod', s: 0.84 }],
      [{ t: 'amphipod', s: 0.84 }, { t: 'jelly', s: 0.86, w: 0.6 }],
    ],
    hazards: [{ t: 'angler', from: 1, at: 4.2, max: 1 }],
  },
  {
    id: 'sea', name: '바다', harm: 2, form: 1, sub: 0, mech: 'current', ground: true, height: 7000, surface: true,
    sizes: [0.05, 0.1, 0.15, 0.2, 0.3],
    owner: 'octopus',
    tiers: [
      [{ t: 'fry', s: 0.5 }],
      [{ t: 'anchovy', s: 0.8 }, { t: 'crab', s: 0.8, w: 0.5 }],
      [{ t: 'jack', s: 0.86 }],
      [{ t: 'mackerel', s: 0.86 }, { t: 'squid', s: 0.86, w: 0.7 }],
    ],
    hazards: [{ t: 'shark', from: 1, at: 4.1, max: 1 }, { t: 'whale', from: 2, at: 5.1, max: 1 }],
  },
  {
    id: 'sewer', name: '하수구', harm: 2, form: 1, sub: 1, mech: 'sewer', maze: true, height: 7000,
    sizes: [0.3, 0.6, 1, 1.8, 3],
    owner: 'croc',
    tiers: [
      [{ t: 'roach', s: 0.4 }, { t: 'rat', s: 0.6 }],
      [{ t: 'turtle', s: 0.84 }],
      [{ t: 'snake', s: 0.82 }],
      [{ t: 'worker', s: 0.86 }],
    ],
    hazards: [],
  },
  {
    id: 'alley', name: '뒷골목', harm: 2, form: 2, sub: 0, mech: 'alley', ground: true, sky: true, alert: true,
    sizes: [3, 4, 5, 6, 8],
    owner: 'garbage',
    tiers: [
      [{ t: 'cat', s: 0.36 }, { t: 'bin', s: 0.5 }, { t: 'person', s: 0.56, w: 1.4 }],
      [{ t: 'moto', s: 0.7 }],
      [{ t: 'stall', s: 0.85 }],
      [{ t: 'parked', s: 0.86 }],
    ],
    hazards: [{ t: 'police', tier: 3, at: 2.8, from: 0, alert: 1, max: 3 }],
  },
  {
    id: 'road', name: '도로', harm: 3, form: 2, sub: 1, mech: 'road', ground: true, sky: true, alert: true,
    sizes: [8, 12, 18, 25, 40],
    owner: 'train',
    tiers: [
      [{ t: 'person', s: 0.3 }, { t: 'car', s: 0.6, w: 1.6 }],
      [{ t: 'bus', s: 0.72 }],
      [{ t: 'truck', s: 0.76 }],
      [{ t: 'overpass', s: 0.86 }, { t: 'gas', s: 0.84 }],
    ],
    hazards: [
      { t: 'police', tier: 0, at: 0.3, from: 0, alert: 1, max: 3 },
      { t: 'armored', tier: 2, at: 1.6, from: 1, alert: 3, max: 2 },
    ],
  },
  {
    id: 'city', name: '도시', harm: 3, form: 2, sub: 2, mech: 'city', ground: true, sky: true, alert: true,
    sizes: [40, 80, 150, 300, 500],
    owner: 'tower',
    tiers: [
      [{ t: 'crowd', s: 0.34 }, { t: 'house', s: 0.55 }, { t: 'shop', s: 0.62 }, { t: 'heli', s: 0.5, w: 0.6 }],
      [{ t: 'plane', s: 0.84, w: 0.7 }, { t: 'apartment', s: 0.74 }],
      [{ t: 'building', s: 0.76 }],
      [{ t: 'skyscraper', s: 0.78 }, { t: 'stadium', s: 0.86, w: 0.6 }],
    ],
    hazards: [
      { t: 'gunship', tier: 1, at: 0.8, from: 0, alert: 1, max: 2 },
      { t: 'tank', tier: 1, at: 0.8, from: 0, alert: 2, max: 3 },
      { t: 'jet', at: 1.4, from: 1, alert: 3, max: 2, follow: true },
    ],
  },
];
