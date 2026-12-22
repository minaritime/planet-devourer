import { hash, clamp } from '../util.js';

/**
 * 위에서 내려다본 뒷골목의 건물 배치. 끝없이 이어지는 격자이고, 칸마다 건물 한두 채가 있다.
 * 큰길은 x = i * CELL, y = j * CELL 줄을 따라 나 있고, 한 칸을 둘로 나눈 건물 사이에는 좁은 골목이 있다.
 * 좁은 골목은 작을 때만 들어갈 수 있어 숨기 좋다. 차는 큰길 차선에서만 달린다.
 */
export const CELL = 1800;
/** 큰길 폭 */
export const STREET = 560;
/** 건물 사이 좁은 골목 폭 */
const GAP = 150;
const EMPTY_LOT = 0.14;
const SPLIT = 0.6;
const LAMP_R = 380;

/** 칸 하나의 건물들 [x, y, 폭, 높이, 씨앗] */
function cellBuildings(i, j) {
  if (hash(i, j, 31) < EMPTY_LOT) return [];
  const x = i * CELL + STREET / 2;
  const y = j * CELL + STREET / 2;
  const s = CELL - STREET;
  if (hash(i, j, 32) >= SPLIT) return [[x, y, s, s, hash(i, j, 33)]];
  const cut = s * (0.35 + hash(i, j, 34) * 0.3);
  if (hash(i, j, 35) < 0.5) {
    return [[x, y, cut - GAP / 2, s, hash(i, j, 33)], [x + cut + GAP / 2, y, s - cut - GAP / 2, s, hash(i, j, 36)]];
  }
  return [[x, y, s, cut - GAP / 2, hash(i, j, 33)], [x, y + cut + GAP / 2, s, s - cut - GAP / 2, hash(i, j, 36)]];
}

/** 주어진 범위에 걸치는 건물 */
export function buildingsIn(x0, y0, x1, y1) {
  const out = [];
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
    for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++) out.push(...cellBuildings(i, j));
  }
  return out;
}

const inRect = (x, y, [bx, by, bw, bh], pad = 0) => x > bx - pad && x < bx + bw + pad && y > by - pad && y < by + bh + pad;

export const insideBuilding = (x, y, pad = 0) => buildingsIn(x - pad, y - pad, x + pad, y + pad).some((b) => inRect(x, y, b, pad));

/** 원을 건물 밖으로 밀어낸다. 밀었으면 true */
export function pushOut(o, r) {
  let hit = false;
  for (const [x, y, w, h] of buildingsIn(o.x - r, o.y - r, o.x + r, o.y + r)) {
    const nx = clamp(o.x, x, x + w);
    const ny = clamp(o.y, y, y + h);
    const dx = o.x - nx;
    const dy = o.y - ny;
    const d = Math.hypot(dx, dy);
    if (d >= r) continue;
    hit = true;
    if (d > 0.001) {
      o.x = nx + (dx / d) * r;
      o.y = ny + (dy / d) * r;
      continue;
    }
    // 건물 안에 들어가 있으면 가장 가까운 벽 밖으로 꺼낸다
    const outs = [[x - r - o.x, 0], [x + w + r - o.x, 0], [0, y - r - o.y], [0, y + h + r - o.y]];
    const [mx, my] = outs.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a));
    o.x += mx;
    o.y += my;
  }
  return hit;
}

/** 선분이 (pad 만큼 부풀린) 사각형을 지나는지. 슬랩 방식 */
function segHitsRect(x0, y0, x1, y1, [bx, by, bw, bh], pad) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let t0 = 0;
  let t1 = 1;
  const slabs = [[-dx, x0 - (bx - pad)], [dx, bx + bw + pad - x0], [-dy, y0 - (by - pad)], [dy, by + bh + pad - y0]];
  for (const [p, q] of slabs) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return true;
}

/** 두 점 사이에 건물이 없는지(벽 뒤면 보이지 않고 총알도 막힌다) */
export function lineClear(x0, y0, x1, y1, pad = 0) {
  const list = buildingsIn(Math.min(x0, x1) - pad, Math.min(y0, y1) - pad, Math.max(x0, x1) + pad, Math.max(y0, y1) + pad);
  return !list.some((b) => segHitsRect(x0, y0, x1, y1, b, pad));
}

/** 반직선이 처음 건물에 닿는 거리(최대 len) */
export function rayLength(x, y, a, len) {
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const list = buildingsIn(Math.min(x, x + ux * len), Math.min(y, y + uy * len), Math.max(x, x + ux * len), Math.max(y, y + uy * len));
  let best = len;
  for (const [bx, by, bw, bh] of list) {
    let t0 = 0;
    let t1 = best;
    const slabs = [[-ux, x - bx], [ux, bx + bw - x], [-uy, y - by], [uy, by + bh - y]];
    let ok = true;
    for (const [p, q] of slabs) {
      if (Math.abs(p) < 1e-9) { if (q < 0) { ok = false; break; } continue; }
      const t = q / p;
      if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
      if (t0 > t1) { ok = false; break; }
    }
    if (ok) best = Math.min(best, t0);
  }
  return best;
}

/** 가로등: 큰길 가장자리에 놓인다 */
export function lampsIn(x0, y0, x1, y1) {
  const out = [];
  const edge = STREET / 2 - 45;
  for (let i = Math.floor(x0 / CELL) - 1; i <= Math.floor(x1 / CELL) + 1; i++) {
    for (let j = Math.floor(y0 / CELL) - 1; j <= Math.floor(y1 / CELL) + 1; j++) {
      if (hash(i, j, 41) < 0.75) out.push({ x: (i + 0.25 + hash(i, j, 42) * 0.5) * CELL, y: j * CELL + (hash(i, j, 43) < 0.5 ? -edge : edge), r: LAMP_R });
      if (hash(i, j, 44) < 0.6) out.push({ x: i * CELL + (hash(i, j, 45) < 0.5 ? -edge : edge), y: (j + 0.25 + hash(i, j, 46) * 0.5) * CELL, r: LAMP_R });
    }
  }
  return out;
}

export const litAt = (x, y) => lampsIn(x, y, x, y).some((l) => Math.hypot(x - l.x, y - l.y) < l.r * 0.8);

/** 가장 가까운 큰길 차선. 오른쪽 통행이라 진행 방향의 오른쪽 차선을 탄다 */
export function nearestLane(x, y) {
  const lx = Math.round(x / CELL) * CELL;
  const ly = Math.round(y / CELL) * CELL;
  return Math.abs(y - ly) < Math.abs(x - lx) ? { axis: 'x', line: ly } : { axis: 'y', line: lx };
}
export const laneOffset = (axis, dir) => (axis === 'x' ? dir : -dir) * STREET / 4;
