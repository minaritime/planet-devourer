/** 심연 모드의 수치: 단계, 생물, 인간, 깊이. 기획은 기획/심해모드.md */
export const STAGE_COUNT = 30;
export const FINAL_STAGE = 31;
const SIZE0 = 0.0001;          // 1단계 몸길이 0.1 mm
const GROW = 1.58;             // 한 단계에 몸이 1.58배
const FINAL_SIZE = 200;
export const sizeOf = (stage) => (stage > STAGE_COUNT ? FINAL_SIZE : SIZE0 * GROW ** (stage - 1));

/** 단계마다 이름과 새 능력. 능력 값은 그 단계부터 계속 쓴다(abilitiesAt) */
export const STAGES = [
  { name: '구슬 세포', gain: '섬모로 느린 헤엄' },
  { name: '꼬리 세포', gain: '조금 빨라짐', speed: 1.1 },
  { name: '두 편모 세포', gain: '빨리 방향 틀기', speed: 1.2 },
  { name: '세포 덩이', gain: '몸이 커져 더 빨라짐', speed: 1.25 },
  { name: '등막 유생', gain: '순간 가속', dash: true },
  { name: '가시등 유생', gain: '단단한 몸', speed: 1.3 },
  { name: '첫 지느러미 치어', gain: '지느러미 헤엄', speed: 1.4 },
  { name: '눈 뜬 치어', gain: '작은 턱' },
  { name: '비늘 치어', gain: '꼬리 헤엄', speed: 1.55 },
  { name: '이빨 치어', gain: '첫 발광', glow: 1.3 },
  { name: '바늘 주둥이 물고기', gain: '옆줄 감각(어둠 속 움직임)', lateral: true },
  { name: '리본 뱀장어', gain: '투명한 몸(덜 눈에 띔)', stealth: 0.7 },
  { name: '큰 지느러미 사냥꾼', gain: '날카로운 이빨', speed: 1.6 },
  { name: '투구 머리 물고기', gain: '배 쪽 빛샘', glow: 2.2 },
  { name: '갑주 머리 물고기', gain: '돌진', dashPower: 1.3 },
  { name: '등판 갑주어', gain: '빛 미끼(작은 먹이를 끌어옴)', lure: 1 },
  { name: '갈비 갑옷어', gain: '턱 크게 벌리기', eat: 1.15 },
  { name: '가시 갑옷어', gain: '먹물 구름', ink: true },
  { name: '뿔 돋은 갑옷어', gain: '먹물 속에서 몸빛 끄기', inkDark: true },
  { name: '뿔 송곳니 바다룡', gain: '이마의 빛 미끼', lure: 1.6, glow: 3 },
  { name: '가시 바다뱀', gain: '갈고리 이빨', speed: 1.7 },
  { name: '초승달 꼬리 바다뱀', gain: '강한 돌진(부딪힌 포식자 기절)', stun: true },
  { name: '뿔 투구 바다룡', gain: '무는 힘(큰 것 한입)', eat: 1.3 },
  { name: '돛 바다룡', gain: '넓은 시야', glow: 4.5 },
  { name: '겹돛 바다룡', gain: '가시 등판(버티는 횟수 +1)', armor: 1 },
  { name: '날렵한 바다룡', gain: '빨아들여 삼키기', suction: true },
  { name: '큰 턱 바다룡', gain: '울음(작은 것들이 얼어붙음)', roar: true },
  { name: '등가시 바다룡', gain: '위협(작은 포식자가 달아남)', scare: true },
  { name: '갑주 바다룡', gain: '단단한 껍질(버티는 횟수 +1)', armor: 2 },
  { name: '리바이어선', gain: '침몰선 벽 부수기', breaker: true },
  { name: '갑옷 바다룡', gain: '해군과 맞설 몸', armor: 26, glow: 6 },
];

/** stage 까지 얻은 능력을 모은다(뒤 단계 값이 앞을 덮는다) */
export function abilitiesAt(stage) {
  const base = { speed: 1, dash: false, dashPower: 1, glow: 0, lateral: false, stealth: 1, lure: 0, eat: 1, ink: false,
    inkDark: false, stun: false, armor: 0, suction: false, roar: false, scare: false, breaker: false };
  return STAGES.slice(0, stage).reduce((acc, s) => {
    const { name, gain, ...rest } = s;
    return { ...acc, ...rest };
  }, base);
}

export const BASE_HITS = 4;          // 인간 무기에 버티는 횟수(가시 등판, 껍질, 최종 모습이 늘림)
export const HEAL_AFTER = 5;         // 이만큼(초) 안 맞으면 한 번씩 아문다
export const NEED = 4;               // 같은 크기 먹이로 이만큼 먹으면 진화
export const SPEED_BL = 3.4;         // 기본 빠르기(초당 몸길이)
export const VIEW_BL = 6.5;          // 화면 높이 = 몸길이의 이만큼
export const BAND = 60;              // stage 의 먹이는 대략 수면에서 몸길이 BAND 배 깊이에 산다

/**
 * 생물: [먹을 수 있게 되는 단계, 이름, 원화(abyss/assets 이름), 크기, 성질]. 크기는 그 단계 몸길이의 배.
 * 원화는 원화/심연모드/ 의 먹이 도감(deep-art/tools/cut_abyss.py 로 오림). 새끼는 어른 그림을 작게 쓴다.
 * 촉수 생물(해파리, 오징어, 문어)은 사용자 취향에 맞춰 빼고 촉수 없는 심해 생물로 바꿨다(12/27).
 * 성질: drift 떠다님(사냥 안 함), gentle 큰 것을 안 노림, glow 몸빛, ambush 기다렸다 덮침, whale 고래(느리게 지나갈 때 꼬리도 천천히)
 */
const RAW = [
  [1, '세균 덩이', 'a01', 0.55, 'drift'], [1, '규조류', 'a02', 0.8, 'drift'], [1, '와편모조류', 'a03', 0.9, 'drift'],
  [2, '방산충', 'a04', 0.9, 'drift'], [2, '남조류 실', 'a05', 1, 'drift'],
  [3, '유공충', 'a06', 0.85, 'drift'], [3, '윤충', 'a07', 0.9, 'drift'],
  [4, '요각류 유생', 'a09', 0.9, 'drift'], [5, '섬모충', 'a08', 0.9, 'drift'],
  [6, '요각류', 'a09', 0.9, ''], [7, '물벼룩류', 'a10', 0.9, ''],
  [8, '빗해파리 새끼', 'b06', 0.9, 'drift glow'], [8, '댓잎뱀장어', 'b01', 0.8, ''],
  [9, '크릴 유생', 'b02', 0.9, ''], [10, '단각류', 'b03', 0.9, ''],
  [11, '화살벌레', 'b04', 0.9, ''], [11, '새우 유생', 'b05', 0.75, ''],
  [12, '크릴', 'b02', 0.9, ''], [13, '빗해파리', 'b06', 0.9, 'drift glow'], [13, '작은 새우', 'b05', 0.8, ''],
  [14, '샛비늘치 치어', 'b08', 0.9, 'glow'], [15, '도끼고기', 'b09', 0.9, 'glow'], [15, '심해 새우', 'b07', 0.8, ''],
  [16, '샛비늘치', 'b08', 0.9, 'glow'], [16, '심해 꼼치', 'b10', 0.8, ''],
  [17, '독사어', 'c02', 0.9, 'glow'], [17, '등불눈돔', 'c01', 0.8, 'glow'], [18, '실꼬리장어', 'c03', 0.9, ''],
  [19, '풍선장어 새끼', 'c05', 0.9, ''], [19, '붉평치', 'c04', 0.8, ''],
  [20, '아귀', 'c06', 0.9, 'ambush glow'], [20, '심해 도마뱀고기', 'c07', 0.8, ''],
  [21, '풍선장어', 'c05', 0.9, ''], [21, '은상어', 'c08', 0.8, ''], [22, '주름상어 새끼', 'd01', 0.9, ''],
  [23, '주름상어', 'd01', 0.9, ''], [23, '산갈치 새끼', 'd02', 0.8, ''], [24, '육아가미상어', 'd03', 0.9, ''],
  [25, '그린란드상어', 'd04', 0.9, ''], [25, '실러캔스', 'd05', 0.8, ''],
  [26, '산갈치', 'd02', 0.9, ''], [26, '메가마우스상어', 'd06', 0.85, ''], [27, '범고래', 'e01', 0.9, 'whale'],
  [28, '고래상어', 'e02', 0.9, 'gentle'], [29, '향유고래', 'e03', 0.9, 'whale'], [30, '대왕고래', 'e04', 0.9, 'gentle whale'],
  [32, '해구의 그림자', 'e05', 0.95, 'glow'],
];
export const CREATURE_ARTS = [...new Set(RAW.map((r) => r[2]))];
export const CREATURES = RAW.map(([stage, name, art, f, traits], id) => ({
  id, stage, name, art, size: sizeOf(Math.min(stage, STAGE_COUNT)) * (stage > STAGE_COUNT ? 2.6 : f),
  drift: traits.includes('drift'), gentle: traits.includes('gentle'), glow: traits.includes('glow'), ambush: traits.includes('ambush'), whale: traits.includes('whale'),
}));

export const EAT = 1;                // 나보다 이만큼(배)까지 먹는다(턱 능력으로 늘어남)
export const HUNTS = [1.5, 20];      // 나보다 이 사이로 큰 생물이 나를 노린다. 더 크면 무시
export const TOO_SMALL = 1 / 9;      // 이보다 작으면 먹어도 영양이 거의 없어 보여 주지 않는다

/** 인간: 크기(m), 사는 곳, 해쳤을 때 경계도, 무기. line 은 배 원화에서 물에 잠기는 선(그림 위에서부터의 비) */
export const HUMANS = {
  diver: { name: '잠수부', size: 1.6, harm: 10, depth: [0.4, 2.2], speed: 0.8, light: true },
  boat: { name: '작은 배', size: 4.5, harm: 14, surface: true, line: 0.72, speed: 4 },
  fishing: { name: '어선', size: 14, harm: 18, surface: true, line: 0.78, speed: 5 },
  search: { name: '수색선', size: 18, harm: 20, surface: true, line: 0.8, speed: 7, light: true },
  patrol: { name: '해경 고속정', size: 22, harm: 24, surface: true, line: 0.74, speed: 11, gun: 1.2 },
  cutter: { name: '해경 경비함', size: 60, harm: 30, surface: true, line: 0.8, speed: 9, gun: 0.9, charge: 4 },
  rsub: { name: '연구 잠수정', size: 12, harm: 22, depth: [3, 30], speed: 4, light: true },
  destroyer: { name: '구축함', size: 150, harm: 40, surface: true, line: 0.82, speed: 14, gun: 0.6, charge: 2.5 },
  submarine: { name: '잠수함', size: 110, harm: 40, depth: [20, 60], speed: 12, torpedo: 4 },
};
/** 경계도 단계: 이 값을 넘으면 그 단계. 이름은 화면에 보인다 */
export const ALERT = [
  { at: 0, name: '평온' }, { at: 15, name: '도망' }, { at: 35, name: '수색' },
  { at: 55, name: '해양경찰 출동' }, { at: 75, name: '군대 총동원' }, { at: 95, name: '각국 해군' },
];
export const NOTICE_FROM = 22;       // 이 단계부터 인간이 나를 알아본다
/** 경계도 단계마다 근처에 모이는 인간 부대 */
export const FORCES = [[], [], ['search', 'search'], ['search', 'patrol', 'patrol', 'cutter'],
  ['patrol', 'cutter', 'destroyer', 'destroyer', 'submarine'], ['cutter', 'destroyer', 'destroyer', 'destroyer', 'destroyer', 'submarine', 'submarine']];
export const NAVY_HUES = [0, 70, 160, 250];   // 각국 해군은 국기 대신 선체 빛깔(원화에 입히는 색조 각도)로 나눈다

/** 바다: 가로(m), 바닥(게임 속 깊이 y), 해구와 침몰선. 인간은 화면 수심 200 m 안쪽(y 2.3 m 위)의 표층에 산다 */
export const WORLD = { w: 6000, floor: 3000, trench: { x: 4700, half: 520, depth: 5000 } };
/** 해안 비탈: x 에서 오른쪽으로 갈수록 slope 만큼 깊어진다. 비탈은 어느 크기에서 봐도 같아 보여서, 몇 단계든 근처에 내 몸에 맞는 바닥이 있다.
 *  steepen: 해안에서 이만큼(m) 멀어지면 비탈이 두 배로 가팔라진다(깊은 평원과 해구 앞에서 끝나게).
 *  bumps: [잔물결 촘촘함, 세기, 어긋남] 겹. 촘촘함이 클수록 잘다(물 깊이에 견준 크기라 어느 크기에서나 울퉁불퉁하다). */
export const COAST = { x: 400, slope: 0.45, steepen: 800, water: 1.5, view: 2.5,
  bumps: [[7, 0.35, 0.3], [23, 0.35, 2.1], [71, 0.35, 4.4], [211, 0.3, 1.7]] };   // water: 몸길이의 이만큼보다 얕은 물엔 못 들어간다, view: 시작할 때 바닥까지 몸길이
/** 침몰선: 원화(ship) 비율로 높이를 정하고, 부술 벽은 원화의 금 간 철판 자리(배 가운데 기준, 길이와 높이의 비) */
export const SHIP = { x: 4700, length: 320, height: 320 * 454 / 1534, wall: [-0.04, 0.34], boss: { name: '침몰선의 주인', size: 52, art: 'g2', bites: 3 } };

/** 화면에 보이는 수심(m): 게임 속 깊이(y)를 몸 크기에 맞춰 눌러 둔 것. 단계별 먹이 깊이가 기획의 층과 맞게 */
export const DEPTH_TABLE = [[0.0005, 0.5], [0.006, 2], [0.05, 12], [0.4, 60], [1.44, 150], [2.3, 220], [23, 900], [36, 1100],
  [360, 3800], [564, 4200], [2200, 5800], [3480, 6500], [5200, 7300]];
/** 수심에 따른 어둠(0~1) */
export const DARK_TABLE = [[0, 0.08], [40, 0.25], [150, 0.52], [400, 0.8], [1000, 0.93], [3000, 0.975]];
