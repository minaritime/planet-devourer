/**
 * hp: 지역마다 최대 체력(심해, 바다, 하수구, 뒷골목, 도로, 도시 순서)
 * finalName, ending: 나라 지역을 만들 때 마지막 모습과 함께 다시 정한다. 지금은 도시가 마지막이다
 */
export const SPECIES = {
  amoeba: {
    id: 'amoeba', name: '아메바', hue: 164,
    finalName: '도시를 삼킨 입',
    trait: '한입에 여러 마리를 삼킨다',
    ability: { name: '흡입', desc: '앞쪽 먹이를 끌어당기고 날아오는 탄을 삼킨다', cooldown: 6, duration: 1.7 },
    hp: [5, 6, 7, 8, 9, 10], speed: 0.88, reach: 1.22,
    stats: { 체력: 5, 속도: 2, 난이도: 1 },
    ending: '가장 높은 탑이 사라지자 도시는 숨을 죽였다.',
  },
  flagellate: {
    id: 'flagellate', name: '편모충', hue: 44,
    finalName: '도시 위를 나는 용',
    trait: '연달아 먹을수록 빨라진다',
    ability: { name: '위협 돌진', desc: '부딪힌 상대 하나를 겁주어 쫓아낸다', cooldown: 3.4, duration: 0.42 },
    hp: [3, 3, 4, 4, 5, 5], speed: 1.1, reach: 1,
    stats: { 체력: 2, 속도: 5, 난이도: 5 },
    ending: '탑을 휘감아 삼킨 용이 도시 위로 날아올랐다.',
  },
  colony: {
    id: 'colony', name: '군체 세균', hue: 288,
    finalName: '도시를 뒤덮은 군체',
    trait: '분체가 먹이를 날라 온다',
    ability: { name: '분열', desc: '몸을 조금 떼어 분체를 내보낸다', cooldown: 5, duration: 0.3 },
    hp: [4, 4, 5, 6, 6, 7], speed: 1, reach: 1.1,
    stats: { 체력: 3, 속도: 3, 난이도: 3 },
    ending: '도시의 모든 거리가 하나의 군체가 되어 함께 숨을 쉰다.',
  },
};
export const SPECIES_IDS = Object.keys(SPECIES);

/** 지역에 맞는 최대 체력. 나중에 지역이 늘어도 마지막 값을 쓴다 */
export const maxHp = (spec, regionIndex) => spec.hp[Math.min(regionIndex, spec.hp.length - 1)];

/** 분체: 한 번에 내보내는 수, 함께 있을 수 있는 최대 수, 하나를 내보낼 때 줄어드는 성장 게이지 */
export const CLONE_BATCH = 4;
export const CLONE_MAX = 8;
export const CLONE_COST = 0.02;
/** 분체의 크기: 지금 단계 몸 크기의 이만큼 */
export const CLONE_SIZE = 0.42;
/** 분체가 날라 온 먹이는 직접 먹을 때의 이만큼이 된다 */
export const CLONE_SHARE = 1.2;
