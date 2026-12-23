/**
 * 먹이와 위협의 정의. 그림을 그리는 사람은 모양 값(ext, ax, ay, sit)만 고친다.
 * hue: 색, move: 움직임, sp: 빠르기(초당 내 반지름의 몇 배), bite: 닿으면 다친다,
 * sit: 땅에서 몸 중심까지(옆에서 본 그림에서 가장 아래 점의 y), ax/ay: 가로/세로로 긴 몸의 절반 길이(몸 반지름에 더해짐),
 * ext: 그림이 차지하는 절반 크기, group: 무리 수, flee: 도망, gun: 쏘는 무기, person: 경보가 크게 오르는 먹이,
 * hunts: 자기보다 작은 먹이와 분체를 사냥하는 포식자
 */
export const ROAD = {
  person: { name: '사람', hue: 48, move: 'ground', sp: 2.6, flee: true, sit: 1.15, ay: 0.5, group: 3, person: true, variants: 4 },
  police: { name: '경찰차', hue: 222, move: 'gunner', sp: 3.8, bite: true, sit: 0.52, ax: 1.25, ext: 2.4, gun: { every: 1.7, speed: 9, range: 15 },
    // 뒷골목: 경보 단계에 따라 권총, 연사, 기관총
    gunByAlert: [
      { every: 1.7, speed: 11, range: 15 }, { every: 1.7, speed: 11, range: 15 }, { every: 1.5, speed: 11, range: 15 },
      { every: 1.1, speed: 12, range: 16, burst: 2 }, { every: 1, speed: 12, range: 16, burst: 3 }, { every: 0.3, speed: 13, range: 17 },
    ] },
  car: { name: '달리는 승용차', hue: 205, move: 'traffic', sp: 5, sit: 0.52, ax: 0.6, ext: 1.9, variants: 4 },
  bus: { name: '버스', hue: 130, move: 'traffic', sp: 4.4, bite: true, sit: 0.85, ax: 1.3, ext: 2.65 },
  truck: { name: '대형 트럭', hue: 30, move: 'traffic', sp: 4.6, bite: true, sit: 0.9, ax: 1.45, ext: 2.8 },
  overpass: { name: '육교', hue: 180, move: 'static', sit: 1, ax: 1, ext: 2.5 },
  gas: { name: '주유소', hue: 355, move: 'static', sit: 1, ax: 0.5, ext: 2 },
  armored: { name: '장갑차', hue: 85, move: 'gunner', sp: 3, bite: true, sit: 0.72, ax: 0.6, ext: 1.9, gun: { every: 3.2, speed: 7, range: 22, aim: 1, shell: 1.6 } },
  train: { name: '고가 열차', hue: 195, move: 'rail', sp: 5.4, bite: true, ax: 1.9, ext: 3.2 },
  patrolcar: { name: '경찰차', hue: 222, move: 'flee', sp: 5.6, flee: true, sit: 0.52, ax: 0.6, ext: 1.9 },
  taxi: { name: '택시', hue: 40, move: 'traffic', sp: 5, sit: 0.52, ax: 0.6, ext: 1.9 },
  delivery: { name: '배달 오토바이', hue: 190, move: 'traffic', sp: 5.6, sit: 0.85, ext: 1.8 },
  tree: { name: '가로수', hue: 115, move: 'static', sit: 1.6, ay: 0.6, ext: 2.2 },
  signal: { name: '신호등', hue: 140, move: 'static', sit: 1.8, ay: 0.8, ext: 2.2, anim: true },
  firetruck: { name: '소방차', hue: 355, move: 'traffic', sp: 4.8, bite: true, sit: 0.85, ax: 1.3, ext: 2.6 },
  tow: { name: '견인차', hue: 30, move: 'traffic', sp: 4.6, bite: true, sit: 0.8, ax: 1.2, ext: 2.4 },
  coach: { name: '고속버스', hue: 260, move: 'traffic', sp: 5, bite: true, sit: 0.85, ax: 1.4, ext: 2.75 },
  ladder: { name: '사다리차', hue: 50, move: 'traffic', sp: 4, bite: true, sit: 0.82, ax: 1.15, ext: 2.45 },
  busstop: { name: '버스 정류장', hue: 185, move: 'static', sit: 1, ax: 0.6, ext: 2 },
  mixer: { name: '레미콘', hue: 25, move: 'traffic', sp: 4, bite: true, sit: 0.9, ax: 1.25, ext: 2.6 },
  excavator: { name: '굴삭기', hue: 45, move: 'static', bite: true, sit: 0.9, ax: 0.8, ext: 2.5, anim: true },
  tanker: { name: '탱크로리', hue: 200, move: 'traffic', sp: 4.6, bite: true, sit: 0.9, ax: 1.4, ext: 2.8 },
  dbus: { name: '2층 광역버스', hue: 0, move: 'traffic', sp: 4.6, bite: true, sit: 1.1, ax: 1.5, ay: 0.1, ext: 2.85 },
  trailer: { name: '트레일러', hue: 215, move: 'traffic', sp: 4.6, bite: true, sit: 0.9, ax: 2, ext: 3.2 },
  tollgate: { name: '톨게이트', hue: 170, move: 'static', sit: 1, ax: 0.9, ext: 2.4 },
  gantry: { name: '대형 표지판', hue: 145, move: 'static', sit: 1.8, ax: 0.9, ext: 2.5 },
  mtruck: { name: '군 트럭', hue: 90, move: 'gunner', sp: 3.2, bite: true, sit: 0.85, ax: 0.8, ext: 2.3, gun: { every: 1.9, speed: 10, range: 17, burst: 3 } },
  // 3단계 큰 구조물(12/23): 이동식 크레인 30 m, 송전탑 50 m, 주차 타워 30 m
  crane: { name: '이동식 크레인', hue: 40, move: 'static', anim: true, sit: 1.4, ax: 0.7, ay: 0.85, ext: 2 },
  pylon: { name: '송전탑', hue: 200, move: 'static', sit: 1.95, ax: 0.9, ay: 1, ext: 1.8 },
  parkTower: { name: '주차 타워', hue: 215, move: 'static', anim: true, sit: 1.75, ay: 1, ext: 1.85 },
  tank: { name: '전차', hue: 75, move: 'gunner', sp: 2, bite: true, sit: 0.55, ax: 0.5, ext: 2.2, gun: { every: 3, speed: 8, range: 24, aim: 0.8, shell: 2 } },
};
