export const SPECIES = {
  amoeba: {
    id: 'amoeba', name: '아메바', hue: 164,
    finalName: '살아 있는 블랙홀',
    trait: '한입에 여러 마리를 삼킨다',
    ability: { name: '흡입', desc: '앞쪽 먹이를 끌어당긴다', cooldown: 4.2, duration: 1.7 },
    hp: 6, speed: 0.88, reach: 1.22,
    stats: { 체력: 5, 속도: 2, 난이도: 1 },
    ending: '별빛까지 삼킨 자리에는 아무것도 남지 않았다.',
  },
  flagellate: {
    id: 'flagellate', name: '편모충', hue: 44,
    finalName: '별들도 길을 비키는 성룡',
    trait: '연달아 먹을수록 빨라진다',
    ability: { name: '위협 돌진', desc: '큰 상대를 겁주어 쫓아낸다', cooldown: 3.4, duration: 0.42 },
    hp: 3, speed: 1.1, reach: 1,
    stats: { 체력: 2, 속도: 5, 난이도: 5 },
    ending: '마지막 은하를 휘감자 우주에는 용 한 마리만 남았다.',
  },
  colony: {
    id: 'colony', name: '군체 세균', hue: 288,
    finalName: '은하를 뒤덮은 군체',
    trait: '맞으면 분신이 대신 사라진다',
    ability: { name: '분열', desc: '분신이 주변 먹이를 대신 먹는다', cooldown: 7, duration: 0.3 },
    hp: 4, speed: 1, reach: 0.95,
    stats: { 체력: 3, 속도: 3, 난이도: 3 },
    ending: '모든 별이 하나의 군체가 되어 함께 숨을 쉰다.',
  },
};
export const SPECIES_IDS = Object.keys(SPECIES);
export const CLONE_COUNT = 5;
export const CLONE_LIFE = 8;
