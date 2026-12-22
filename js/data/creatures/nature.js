/**
 * 먹이와 위협의 정의. 그림을 그리는 사람은 모양 값(ext, ax, ay, sit)만 고친다.
 * hue: 색, move: 움직임, sp: 빠르기(초당 내 반지름의 몇 배), bite: 닿으면 다친다,
 * sit: 땅에서 몸 중심까지(옆에서 본 그림에서 가장 아래 점의 y), ax/ay: 가로/세로로 긴 몸의 절반 길이(몸 반지름에 더해짐),
 * ext: 그림이 차지하는 절반 크기, group: 무리 수, flee: 도망, gun: 쏘는 무기, person: 경보가 크게 오르는 먹이,
 * hunts: 자기보다 작은 먹이와 분체를 사냥하는 포식자, striker: 웅크렸다 덮치고 물러남, preyMin: 이보다 작은 것(몸 비율)은 무시,
 * gulps: 지나가며 입 앞의 작은 먹이를 삼킴
 */
export const NATURE = {
  detritus: { name: '유기물', hue: 36, move: 'drift', sp: 0.35, group: 3 },
  bacteria: { name: '세균', hue: 105, move: 'swim', sp: 1.3, group: 3 },
  ciliate: { name: '섬모충', hue: 196, move: 'swim', sp: 3, bite: true },
  copepod: { name: '동물 플랑크톤', hue: 24, move: 'swim', sp: 3.2, bite: true, ext: 2 },
  amphipod: { name: '옆새우', hue: 330, move: 'swim', sp: 3.4, bite: true, ext: 1.9 },
  jelly: { name: '작은 해파리', hue: 212, move: 'float', sp: 1.4, bite: true, ext: 2.3 },
  shrimp: { name: '심해 새우', hue: 12, move: 'swim', sp: 2.2, bite: true, ext: 2.4 },
  angler: { name: '아귀', hue: 225, move: 'swim', sp: 2.8, bite: true, hunts: true, ext: 1.9 },
  fry: { name: '새끼 물고기', hue: 50, move: 'school', sp: 2.6, group: 7, flee: true },
  anchovy: { name: '멸치', hue: 205, move: 'school', sp: 3.2, bite: true, group: 4, ax: 0.5 },
  crab: { name: '작은 게', hue: 10, move: 'ground', sp: 1.6, bite: true, sit: 0.62, ext: 1.8 },
  jack: { name: '전갱이', hue: 165, move: 'swim', sp: 3.6, bite: true, ax: 0.3, ext: 1.9 },
  mackerel: { name: '고등어', hue: 220, move: 'swim', sp: 4, bite: true, ax: 0.5, ext: 2.1 },
  squid: { name: '오징어', hue: 345, move: 'swim', sp: 3.4, bite: true, ax: 0.5, ext: 2.4 },
  octopus: { name: '문어', hue: 355, move: 'swim', sp: 2, bite: true, ext: 2.2 },
  shark: { name: '상어', hue: 210, move: 'swim', sp: 3.6, bite: true, hunts: true, striker: true, preyMin: 0.25, ax: 1, ext: 2.6 },
  whale: { name: '고래', hue: 215, move: 'pass', sp: 2, gulps: true, ax: 1.3, ext: 3 },
};
