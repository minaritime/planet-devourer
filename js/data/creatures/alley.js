/**
 * 먹이와 위협의 정의. 그림을 그리는 사람은 모양 값(ext, ax, ay, sit)만 고친다.
 * hue: 색, move: 움직임, sp: 빠르기(초당 내 반지름의 몇 배), bite: 닿으면 다친다,
 * sit: 땅에서 몸 중심까지(옆에서 본 그림에서 가장 아래 점의 y), ax/ay: 가로/세로로 긴 몸의 절반 길이(몸 반지름에 더해짐),
 * ext: 그림이 차지하는 절반 크기, anim: 움직이지 않는 물건도 프레임마다 그림(불빛 등), group: 무리 수, flee: 도망, gun: 쏘는 무기, person: 경보가 크게 오르는 먹이,
 * hunts: 자기보다 작은 먹이와 분체를 사냥하는 포식자
 */
export const ALLEY = {
  cat: { name: '고양이', hue: 28, move: 'ground', sp: 3, flee: true, sit: 0.8, ext: 1.7 },
  bin: { name: '쓰레기통', hue: 150, move: 'static', sit: 1, ext: 1.5 },
  moto: { name: '오토바이', hue: 190, move: 'traffic', sp: 4.4, bite: true, sit: 0.85, ax: 0.3, ext: 1.8 },
  stall: { name: '포장마차', hue: 18, move: 'static', anim: true, sit: 1, ax: 0.4, ext: 1.8 },
  parked: { name: '승용차', hue: 215, move: 'static', sit: 0.52, ax: 1.2, ext: 2.35 },
  garbage: { name: '쓰레기차', hue: 140, move: 'patrol', sp: 2.6, bite: true, sit: 0.9, ax: 1.9, ext: 3.1 },
  drunk: { name: '취객', hue: 20, move: 'ground', sp: 1.4, flee: true, person: true, ext: 1.6 },
  pigeons: { name: '비둘기 떼', hue: 230, move: 'ground', sp: 2.4, flee: true, group: 4, ext: 1.5 },
  vending: { name: '자판기', hue: 0, move: 'static', ext: 1.6 },
  bicycle: { name: '자전거', hue: 160, move: 'traffic', sp: 3.4, ax: 0.5, ext: 1.8 },
  thug: { name: '건달', hue: 275, move: 'ground', sp: 3.4, bite: true, person: true, hunts: true, mugs: true, preys: ['person', 'drunk'], ext: 1.7 },
  cart: { name: '폐지 리어카', hue: 35, move: 'traffic', sp: 1.2, ax: 0.4, ext: 1.8 },
  bench: { name: '평상', hue: 28, move: 'static', ax: 0.3, ext: 1.7 },
  clothesBin: { name: '의류수거함', hue: 120, move: 'static', ext: 1.6 },
  signboard: { name: '입간판', hue: 320, move: 'static', anim: true, ext: 1.6 },
  acUnits: { name: '실외기 더미', hue: 195, move: 'static', ext: 1.7 },
  kcar: { name: '경차', hue: 55, move: 'traffic', sp: 3.6, bite: true, ax: 0.75, ext: 1.95 },
  minitruck: { name: '1톤 트럭', hue: 210, move: 'traffic', sp: 3.4, bite: true, ax: 1.55, ext: 2.7 },
  foodtruck: { name: '푸드트럭', hue: 15, move: 'static', anim: true, ax: 1.55, ext: 2.7 },
  pole: { name: '전봇대', hue: 40, move: 'static', ext: 1.75 },
  van: { name: '승합차', hue: 230, move: 'traffic', sp: 3.4, bite: true, ax: 1.4, ext: 2.55 },
  forklift: { name: '지게차', hue: 48, move: 'traffic', sp: 2.2, bite: true, ax: 0.65, ext: 1.95 },
  container: { name: '작은 컨테이너', hue: 12, move: 'static', ax: 0.6, ext: 1.9 },
};
