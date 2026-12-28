/** 바다의 모양: 게임 속 깊이(y, m)와 화면에 보이는 수심, 어둠, 바닥과 해구 */
import { BAND, COAST, DARK_TABLE, DEPTH_TABLE, WORLD, sizeOf } from './data.js';

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

/** 표를 따라 잇는다. logX 면 x 를 로그 눈금으로 본다 */
function follow(table, x, logX) {
  const at = (v) => (logX ? Math.log(Math.max(v, 1e-9)) : v);
  if (x <= table[0][0]) return logX ? (table[0][1] * x) / table[0][0] : table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [a, b] = [table[i - 1], table[i]];
    if (x > b[0]) continue;
    return lerp(a[1], b[1], (at(x) - at(a[0])) / (at(b[0]) - at(a[0])));
  }
  const [a, b] = table.slice(-2);
  return b[1] + ((x - b[0]) * (b[1] - a[1])) / (b[0] - a[0]);
}

/** 게임 속 깊이 y 를 화면에 보이는 수심(m)으로 */
export const shownDepth = (y) => Math.max(0, follow(DEPTH_TABLE, y, true));
/** 그 수심의 어둠(0 밝음 ~ 1 캄캄함) */
export const darkness = (depth) => follow(DARK_TABLE, depth, false);

const ZONES = [[6000, '해구'], [4000, '심해저'], [1000, '심층'], [200, '중층'], [0, '표층']];
export const zoneOf = (depth) => ZONES.find(([from]) => depth >= from)[1];

/** 해안 비탈의 깊이: 해안에서 멀수록 깊고, 그 깊이에 맞는 크기의 둔덕이 겹친다 */
function coastAt(x) {
  const d = x - COAST.x;
  if (d <= 0) return 0;
  const u = Math.log(d);
  const slope = COAST.slope * (1 + d / COAST.steepen);
  return d * COAST.bumps.reduce((sum, [fine, strength, phase]) => sum + (strength / fine) * Math.sin(fine * u + phase), slope);
}

/** 바닥의 깊이: 왼쪽 해안에서 내려가는 비탈, 깊은 평원의 완만한 언덕, 오른쪽의 깊은 해구 */
export function floorAt(x) {
  const { floor, trench } = WORLD;
  const hills = floor + 90 * Math.sin(x / 410) + 50 * Math.sin(x / 157 + 1.3);
  const gap = Math.abs(x - trench.x);
  const dip = gap < trench.half ? (Math.cos((Math.PI * gap) / trench.half) + 1) / 2 : 0;
  return lerp(Math.min(hills, coastAt(x)), trench.depth, smooth(0, 0.85, dip));
}

/** 바닥이 대략 이 깊이가 되는 해안 쪽 자리(둔덕은 빼고 비탈로만 셈) */
export const shoreFor = (depth) => {
  const b = COAST.steepen;
  return COAST.x + (Math.sqrt(b * b + (4 * b * depth) / COAST.slope) - b) / 2;
};

/** 그 단계를 처음 시작하는 자리: 바닥이 화면 아래쪽에 보이는 비탈 위(둔덕까지 맞도록 비탈을 훑어 고른다) */
export function startX(stage) {
  const want = homeDepth(stage) + COAST.view * sizeOf(stage);
  const [from, to] = [shoreFor(want * 0.5), shoreFor(want * 1.6)];
  const steps = 400;
  let best = from;
  for (let i = 0; i <= steps; i++) {
    const x = from + ((to - from) * i) / steps;
    if (Math.abs(floorAt(x) - want) < Math.abs(floorAt(best) - want)) best = x;
  }
  return best;
}

/** 그 단계 생물이 주로 사는 깊이. 몸이 클수록 깊다(몸길이로는 늘 수면에서 비슷한 거리) */
export function homeDepth(stage) {
  const size = sizeOf(stage);
  return clamp(BAND * size, size, WORLD.floor - 4 * size);
}

/** 그 생물이 다닐 수 있는 깊이 띠 */
export function habitat(type) {
  const home = homeDepth(Math.min(type.stage, 30));
  return [home * 0.3, home * 3];
}

/** 몸이 물 밖이나 바닥 밑으로 나가지 않게 */
export function keepInSea(x, y, size) {
  const cx = clamp(x, Math.max(size * 0.5, shoreFor(size * COAST.water)), WORLD.w - size * 0.5);
  return { x: cx, y: clamp(y, size * 0.22, floorAt(cx) - size * 0.2) };
}
