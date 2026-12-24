/**
 * 먹이와 위협의 정의. 그림을 그리는 사람은 모양 값(ext, ax, ay, sit)만 고친다.
 * hue: 색, move: 움직임, sp: 빠르기(초당 내 반지름의 몇 배), bite: 닿으면 다친다,
 * sit: 땅에서 몸 중심까지(옆에서 본 그림에서 가장 아래 점의 y), ax/ay: 가로/세로로 긴 몸의 절반 길이(몸 반지름에 더해짐),
 * ext: 그림이 차지하는 절반 크기, group: 무리 수, flee: 도망, gun: 쏘는 무기, person: 경보가 크게 오르는 먹이,
 * hunts: 자기보다 작은 먹이와 분체를 사냥하는 포식자
 * 하수구의 move: ledge 는 물 위 턱을 걷는 동물, eel 은 배수관에 숨는 장어, heron 은 턱에서 물속을 찍는 왜가리
 * strikeOnly: 몸에 닿아서는 다치지 않고 부리 끝 같은 공격에만 다친다
 * 하수구 생물마다의 고유 움직임은 game/sewerHunt.js, sewerPrey.js
 */
export const SEWER = {
  roach: { name: '바퀴벌레', hue: 25, move: 'ledge', sp: 2.8, group: 3, flee: true, sit: 0.55 },
  rat: { name: '쥐', hue: 300, move: 'ledge', sp: 2.6, flee: true, group: 2, ext: 2.1, sit: 0.82, ax: 0.4 },
  turtle: { name: '버려진 거북', hue: 95, move: 'swim', sp: 2.2, bite: true, ext: 1.8 },
  raccoon: { name: '너구리', hue: 30, move: 'ledge', sp: 2.6, bite: true, ext: 2.4, sit: 0.95, ax: 0.5 },
  croc: { name: '하수구 악어', hue: 120, move: 'swim', sp: 2.2, bite: true, ax: 1.3, ext: 2.6 },
  ratking: { name: '쥐왕', hue: 285, move: 'ledge', sp: 3, bite: true, ext: 2.2, sit: 0.82, ax: 0.4 },
  dog: { name: '들개', hue: 32, move: 'ledge', sp: 3.4, bite: true, ext: 2.1, sit: 1.33, ax: 0.4 },
  snapper: { name: '늑대거북', hue: 78, move: 'swim', sp: 2, bite: true, ext: 2, ax: 0.6 },
  catfish: { name: '거대 메기', hue: 45, move: 'swim', sp: 2.6, bite: true, ax: 1.3, ext: 2.4 },
  loach: { name: '미꾸라지', hue: 40, move: 'swim', sp: 2.6, flee: true, ax: 1.2, ext: 2.4 },
  larvae: { name: '장구벌레 떼', hue: 70, move: 'school', sp: 1.6, flee: true, group: 5, ext: 1.6 },
  pigeon: { name: '비둘기', hue: 215, move: 'ledge', sp: 2.4, flee: true, ext: 1.6, sit: 0.72, ax: 0.3 },
  bullfrog: { name: '황소개구리', hue: 100, move: 'swim', sp: 2.4, flee: true, ax: 0.3, ext: 2.5 },
  nutria: { name: '뉴트리아', hue: 25, move: 'swim', sp: 2.6, bite: true, ax: 0.5, ext: 2.4 },
  snakehead: { name: '가물치', hue: 150, move: 'swim', sp: 3, bite: true, ax: 1.2, ext: 2.5 },
  eel: { name: '장어', hue: 58, move: 'eel', sp: 3.4, bite: true, ax: 1.7, ext: 2.8 },
  heron: { name: '왜가리', hue: 205, move: 'heron', sp: 2.4, bite: true, strikeOnly: true, ext: 2.6, sit: 2.45, ay: 0.9 },
};
