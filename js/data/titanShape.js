/**
 * 아메바 마지막 모습(두 발 괴수, draw/titan.js)의 자세 수치. 그림과 게임(입 자리, 고개 돌리기)이 같이 쓴다.
 * 몸 반지름 1, 얼굴 쪽이 +x, 아래가 +y.
 */
const { sin, cos, atan2, max, min } = Math;

export const TITAN = {
  /** 상체를 숙이는 축(엉덩이)과 각도 */
  hip: [-0.15, -0.5],
  lean: 0.2,
  /** 고개를 돌리는 축(뒤통수 밑)과 입 안 가운데(숙이기 전 자리) */
  neck: [0.42, -2.82],
  mouth: [1.4, -2.72],
  /** 숙이기 전 주둥이가 향하는 각도(조금 위) */
  snout: -0.1,
  /** 고개를 드는 한계(−)와 숙이는 한계(+), 따라 돌리는 빠르기 */
  headUp: -0.55,
  headDown: 0.35,
  headTurn: 7,
};

const turn = ([x, y], [cx, cy], a) => [cx + (x - cx) * cos(a) - (y - cy) * sin(a), cy + (x - cx) * sin(a) + (y - cy) * cos(a)];

/** 머리에 붙은 점 pt 가 고개 각도 headA 와 상체 숙임(기본 숙임 + tilt)을 거친 뒤의 자리 */
export function headPoint(pt, headA, tilt = 0) {
  return turn(turn(pt, TITAN.neck, headA), TITAN.hip, TITAN.lean + tilt);
}

/** 고개 축에서 (dx, dy) 쪽을 보려면 돌려야 하는 각도(dx 는 얼굴 쪽이 +) */
export function headAngleToward(dx, dy, tilt = 0) {
  return max(TITAN.headUp, min(TITAN.headDown, atan2(dy, dx) - TITAN.snout - TITAN.lean - tilt));
}
