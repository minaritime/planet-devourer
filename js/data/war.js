/**
 * 나라(마지막 지역): 최종 형태가 된 괴수가 바다에 서서 세계 연합군과 싸운다.
 * 먹고 커지는 대신 능력으로 군대를 부수고, 나라의 국력을 0으로 만들면 함락, 대륙의 나라를 모두 무너뜨리면 다음 대륙.
 * 실제 나라 이름과 국기는 쓰지 않고 대륙별 연합군으로 부른다(사용자 결정 12/24).
 * 세계 좌표: 바다 수면 y = 0, 위가 음수. 화면은 고정이고 ARENA 가 늘 다 보이게 맞춘다.
 */

/** 나라를 지금 할 수 있는 미생물(시제품은 아메바만) */
export const WAR_SPECIES = ['amoeba'];

export const ARENA = {
  x0: -900, x1: 2700,
  /** 화면 아래쪽에 보이는 바닷속 깊이, 위쪽 하늘 높이 */
  deep: 420, sky: 1500,
  coast: 1500,
  /** 육지 높이(수면 위) */
  land: 70,
};

/** 배 그림에서 수면이 지나는 높이(몸 반지름 배) */
export const WATERLINE = 0.32;

export const KAIJU = {
  r: 190,
  xMin: -620, xMax: 1150,
  walk: 300,
  hp: 30,
  /** 나라 하나를 무너뜨리면 채워지는 체력(최대의 비율) */
  heal: 0.4,
  /** 몸 가운데 높이(몸 반지름 배, + 아래). 배가 물에 잠기고 다리는 물속 */
  stand: 0.02,
  /** 입 자리(몸 반지름 배, 얼굴 쪽이 +x). 두 발로 선 몸이라 머리가 높다(draw/titan.js) */
  mouth: [1.85, -2.4],
  /** 맞는 자리: 몸 가운데에서 얼굴 쪽으로 cx 만큼 옮긴 타원(물 위의 몸통과 머리, 꼬리와 다리는 물속) */
  hit: { cx: 0.25, cy: -1.5, rx: 1.3, ry: 1.65 },
  hurtSafe: 0.5,
};

/** 흡입: 좌클릭이나 스페이스를 누르고 있는 동안 */
export const SUCK = { range: 1250, half: 0.55, pull: 1700, craftPull: 520, slow: 0.4, stockMax: 6, swallowAt: 0.55 };
/** 뱉기: 삼킨 것이 있으면 응축탄, 없으면 물줄기 */
export const SPIT = {
  speed: 2300,
  ball: { dmg: 4, radius: 190, cool: 0.32, r: 34 },
  water: { dmg: 1, radius: 80, cool: 0.5, r: 18 },
};
/** 잠수: 물속으로 몸을 낮춰 모든 공격을 피한다 */
export const DIVE = { sec: 1.1, cool: 4, depth: 3.3, sink: 9 };
/** 해일: 분노가 가득 차면 얼굴 쪽으로 큰 물결을 보낸다 */
export const WAVE = { rage: 100, speed: 1400, dmg: 9, reach: 2900, height: 1.5 };
/** 부순 국력 1마다 차는 분노 */
export const RAGE_PER_POWER = 2.4;

/**
 * 군대. r: 크기(세계 단위), hp, power: 부수면 줄어드는 국력, where: air(하늘)·sea(바다)·land(육지),
 * fixed: 처음부터 자리를 지키는 시설, gun: 쏘는 탄(SHOTS)과 간격(초), burst: 한 번에 쏘는 수
 */
export const UNITS = {
  jet: { art: 'jet', r: 46, hp: 1, power: 2, where: 'air', speed: 950, gun: { shot: 'missile', every: 2.8 } },
  gunship: { art: 'gunship', r: 52, hp: 2, power: 3, where: 'air', speed: 260, gun: { shot: 'rocket', every: 2.6, burst: 3 } },
  destroyer: { art: 'destroyer', r: 110, hp: 6, power: 5, where: 'sea', speed: 140, gun: { shot: 'shell', every: 3.4 } },
  tank: { art: 'tank', r: 34, hp: 1, power: 1, where: 'land', speed: 90, gun: { shot: 'tankShell', every: 3.2 } },
  battery: { art: 'battery', r: 100, hp: 6, power: 6, where: 'land', fixed: true, gun: { shot: 'heavy', every: 4.4 } },
  launcher: { art: 'launcher', r: 105, hp: 5, power: 7, where: 'land', fixed: true, gun: { shot: 'ballistic', every: 9 } },
  flagship: { art: 'flagship', r: 230, hp: 45, power: 40, where: 'sea', boss: true, speed: 70, gun: { shot: 'shell', every: 1.7, burst: 2 }, gun2: { shot: 'missile', every: 5.5, burst: 3 } },
};

/**
 * 탄. speed: 초당, dmg: 괴수가 잃는 체력, stock: 삼키면 쌓이는 응축탄 수,
 * arc: 포물선(flight 초 뒤 떨어질 자리를 미리 보여 준다), homing: 초당 꺾는 각도, fall: 하늘에서 수직으로 떨어진다
 */
export const SHOTS = {
  missile: { speed: 720, dmg: 2, r: 14, homing: 1.3, stock: 1, hue: 14 },
  rocket: { speed: 950, dmg: 1, r: 10, stock: 1, hue: 40 },
  shell: { dmg: 2, r: 13, arc: true, flight: 1.7, stock: 1, hue: 48 },
  tankShell: { speed: 900, dmg: 1, r: 9, stock: 1, hue: 50 },
  heavy: { dmg: 3, r: 18, arc: true, flight: 2.3, stock: 1, hue: 30 },
  ballistic: { dmg: 5, r: 24, fall: true, rise: 1.3, warn: 1.8, blast: 240, stock: 2, hue: 0 },
};
export const GRAVITY = 1100;

/** 해안 도시에 세우는 건물(도시 그림을 다시 쓴다): 부수면 국력이 줄어든다 */
export const SKYLINE = ['apartment', 'building', 'skyscraper', 'hotel', 'megatower', 'factory', 'txtower'];
export const BUILDING = { r: 120, hp: 3, power: 2 };

/**
 * 대륙과 나라. power: 국력(0이 되면 함락), mix: 나오는 군대의 비율, most: 한꺼번에 있을 수 있는 군대 수,
 * every: 군대가 새로 오는 간격(초), batteries/launchers: 해안포와 미사일 발사대 수, towers: 해안 건물 수, boss: 대장
 */
export const CONTINENTS = [
  {
    name: '아시아',
    nations: [
      { name: '아시아 동부 연합', power: 60, mix: { jet: 3, gunship: 2, destroyer: 2, tank: 3 }, most: 6, every: 2.2, batteries: 1, launchers: 0, towers: 7, hue: 200 },
      { name: '아시아 남부 연합', power: 80, mix: { jet: 3, gunship: 3, destroyer: 2, tank: 2 }, most: 7, every: 1.9, batteries: 2, launchers: 1, towers: 8, hue: 30 },
      { name: '아시아 연합 함대', power: 110, mix: { jet: 4, gunship: 2, destroyer: 3, tank: 1 }, most: 7, every: 1.8, batteries: 1, launchers: 1, towers: 6, boss: 'flagship', hue: 350 },
    ],
  },
];

/** 시제품의 끝(아시아를 무너뜨렸을 때) */
export const WAR_END = {
  finalName: '해일을 부르는 입',
  ending: '아시아의 해안이 모두 무너졌다. 남은 대륙은 넷.',
};
