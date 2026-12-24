import { lerp } from '../util.js';

/**
 * 날갯짓 한 주기(12/24, 새와 용 비행 애니메이션 자료를 따름).
 * 내려치기(추진): 날개를 활짝 펴고 위에서 아래로 크게 쓸어내린다. 주기의 60%.
 * 올려치기(회복): 팔꿈치와 손목을 접어 날개를 좁힌 채 빠르게 들어 올린다.
 * 옆에서 보면 날개가 몸 옆을 지나며 짧아 보였다가 배 아래로 넘어가므로, 날개 높이를 cos(phi) 배로 그린다.
 * 몸은 날개와 반대로 움직인다: 내려칠 때 솟고, 올릴 때 가라앉는다.
 */
const DOWN_SHARE = 0.6;
/** 날개를 가장 든 각도와 가장 내린 각도(0 = 위로 곧게, PI/2 = 옆으로 수평) */
const PHI_UP = 0.15;
const PHI_DOWN = 2.5;
/** 옆에서 본 날개가 완전히 납작해지지 않게 */
const MIN_FACE = 0.1;

const ease = (q) => q * q * (3 - 2 * q);

/**
 * @param {number} t 시간(초)
 * @param {number} hz 초당 날갯짓 수
 * @param {number} lag 주기에서 늦출 몫(0~1). 날개 끝, 건너편 날개, 몸의 따라 움직임에 쓴다
 * @returns {{ phi: number, fold: number, face: number, down: boolean }}
 */
export function flapAt(t, hz, lag = 0) {
  const u = (((t * hz - lag) % 1) + 1) % 1;
  if (u < DOWN_SHARE) {
    const phi = lerp(PHI_UP, PHI_DOWN, ease(u / DOWN_SHARE));
    return { phi, fold: 0, face: faceOf(phi), down: true };
  }
  const q = (u - DOWN_SHARE) / (1 - DOWN_SHARE);
  const phi = lerp(PHI_DOWN, PHI_UP, ease(q));
  return { phi, fold: Math.sin(Math.PI * q), face: faceOf(phi), down: false };
}

/** 옆에서 본 날개 높이 배율. 위로 들면 1, 수평이면 얇게, 배 아래로 내리면 음수(뒤집힘) */
function faceOf(phi) {
  const c = Math.cos(phi);
  return Math.sign(c || 1) * Math.max(Math.abs(c), MIN_FACE);
}

/** 날개와 반대로 오르내리는 몸의 높이(날개를 들면 +, 즉 아래로). 몸은 조금 늦게 따라간다 */
export function bodyHeave(t, hz, amount) {
  return Math.cos(flapAt(t, hz, 0.08).phi) * amount;
}
