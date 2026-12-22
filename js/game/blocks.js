import { hash, clamp } from '../util.js';

/**
 * 위에서 내려다본 뒷골목의 건물 배치. 끝없이 이어지는 격자이고, 칸마다 건물 한두 채가 있다.
 * 큰길은 x = i * CELL, y = j * CELL 줄을 따라 나 있고, 한 칸을 둘로 나눈 건물 사이에는 좁은 골목이 있다.
 * 좁은 골목은 작을 때만 들어갈 수 있어 숨기 좋다.
 */
export const CELL = 1800;
/** 큰길 폭 */
export const STREET = 560;
/** 건물 사이 좁은 골목 폭 */
const GAP = 150;
const EMPTY_LOT = 0.14;
const SPLIT = 0.6;
const LAMP_R = 380;
/** 길찾기 격자 한 칸 */
const NAV = 90;
const NAV_MAX = 110;
/** 막힌 목표 둘레에서 열린 칸을 찾는 범위(칸) */
const GOAL_SEARCH = 5;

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

/** 작은 이진 힙 (길찾기용) */
function heap() {
  const a = [];
  const up = (i) => { while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } };
  const down = (i) => {
    for (;;) {
      const l = i * 2 + 1;
      const r = l + 1;
      let m = i;
      if (l < a.length && a[l][0] < a[m][0]) m = l;
      if (r < a.length && a[r][0] < a[m][0]) m = r;
      if (m === i) return;
      [a[m], a[i]] = [a[i], a[m]];
      i = m;
    }
  };
  return {
    get size() { return a.length; },
    push(v) { a.push(v); up(a.length - 1); },
    pop() { const top = a[0]; const last = a.pop(); if (a.length) { a[0] = last; down(0); } return top; },
  };
}

/**
 * 벽을 돌아가는 길(A*). 두 점을 감싸는 범위만 격자로 나눠 찾는다. 못 찾으면 null.
 * 돌려주는 길은 보이는 점끼리 이어 줄인 중간 지점 목록이다.
 */
export function findPath(sx, sy, tx, ty, r) {
  const margin = CELL;
  let x0 = Math.min(sx, tx) - margin;
  let y0 = Math.min(sy, ty) - margin;
  const cols = Math.min(NAV_MAX, Math.ceil((Math.max(sx, tx) + margin - x0) / NAV));
  const rows = Math.min(NAV_MAX, Math.ceil((Math.max(sy, ty) + margin - y0) / NAV));
  // 너무 멀면 출발점 쪽 범위만 본다
  if (cols === NAV_MAX) x0 = clamp(sx - (NAV_MAX * NAV) / 2, Math.min(sx, tx) - margin, Math.max(sx, tx));
  if (rows === NAV_MAX) y0 = clamp(sy - (NAV_MAX * NAV) / 2, Math.min(sy, ty) - margin, Math.max(sy, ty));
  const blds = buildingsIn(x0, y0, x0 + cols * NAV, y0 + rows * NAV);
  const blocked = new Uint8Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = x0 + (i + 0.5) * NAV;
      const y = y0 + (j + 0.5) * NAV;
      if (blds.some((b) => inRect(x, y, b, r * 0.9))) blocked[j * cols + i] = 1;
    }
  }
  const idx = (x, y) => clamp(Math.floor((y - y0) / NAV), 0, rows - 1) * cols + clamp(Math.floor((x - x0) / NAV), 0, cols - 1);
  const start = idx(sx, sy);
  let goal = idx(tx, ty);
  // 목표가 벽에 붙어 막힌 칸이면 가장 가까운 열린 칸으로 바꾼다
  if (blocked[goal]) {
    const gi = goal % cols;
    const gj = Math.floor(goal / cols);
    goal = -1;
    for (let ring = 1; ring <= GOAL_SEARCH && goal < 0; ring++) {
      for (let dj = -ring; dj <= ring && goal < 0; dj++) {
        for (let di = -ring; di <= ring; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== ring) continue;
          const i = gi + di;
          const j = gj + dj;
          if (i < 0 || j < 0 || i >= cols || j >= rows || blocked[j * cols + i]) continue;
          goal = j * cols + i;
          break;
        }
      }
    }
    if (goal < 0) return null;
    tx = x0 + ((goal % cols) + 0.5) * NAV;
    ty = y0 + (Math.floor(goal / cols) + 0.5) * NAV;
  }
  const gScore = new Float32Array(cols * rows).fill(Infinity);
  const from = new Int32Array(cols * rows).fill(-1);
  const open = heap();
  const hDist = (k) => Math.hypot((k % cols) - (goal % cols), Math.floor(k / cols) - Math.floor(goal / cols));
  gScore[start] = 0;
  open.push([hDist(start), start]);
  const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  let found = false;
  while (open.size) {
    const [, k] = open.pop();
    if (k === goal) { found = true; break; }
    const ci = k % cols;
    const cj = Math.floor(k / cols);
    for (const [di, dj, cost] of STEPS) {
      const ni = ci + di;
      const nj = cj + dj;
      if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
      const n = nj * cols + ni;
      // 모서리를 비스듬히 자르지 않는다
      if (blocked[n] || (di && dj && (blocked[cj * cols + ni] || blocked[nj * cols + ci]))) continue;
      const score = gScore[k] + cost;
      if (score >= gScore[n]) continue;
      gScore[n] = score;
      from[n] = k;
      open.push([score + hDist(n), n]);
    }
  }
  if (!found) return null;
  const cells = [];
  for (let k = goal; k !== -1 && k !== start; k = from[k]) cells.push(k);
  cells.reverse();
  const pts = cells.map((k) => ({ x: x0 + ((k % cols) + 0.5) * NAV, y: y0 + (Math.floor(k / cols) + 0.5) * NAV }));
  pts.push({ x: tx, y: ty });
  // 보이는 점까지는 바로 간다
  const out = [];
  let cx = sx;
  let cy = sy;
  let i = 0;
  while (i < pts.length) {
    let far = i;
    while (far + 1 < pts.length && lineClear(cx, cy, pts[far + 1].x, pts[far + 1].y, r * 0.8)) far++;
    out.push(pts[far]);
    cx = pts[far].x;
    cy = pts[far].y;
    i = far + 1;
  }
  return out;
}
