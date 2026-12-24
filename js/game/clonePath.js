import { insideBuilding, lineClear } from './blocks.js';

/**
 * 뒷골목(탑뷰)에서 분체가 건물을 돌아가는 길찾기(A*, 12/24 사용자 요청).
 * 목표가 바로 보이면 곧장 가고, 벽에 가리면 분체 크기만큼 벽에서 떨어진 격자로 길을 찾는다.
 * 찾은 길은 잠깐 기억했다가 목표가 많이 움직이면 다시 찾고, 보이는 가장 먼 점으로 건너뛰어 부드럽게 간다.
 */
const MAX_SIDE = 110;
const REPLAN_SEC = 0.6;
/** 목표가 분체 크기의 이만큼 움직이면 길을 다시 찾는다 */
const GOAL_MOVE = 3;
/** 길찾기 범위: 출발점과 목표를 감싼 상자에서 이만큼 더 넓힌다 */
const MARGIN = 700;
const WALL_PAD = 0.9;
const DIAG = Math.SQRT2;
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, DIAG], [1, -1, DIAG], [-1, 1, DIAG], [-1, -1, DIAG]];

/** 작은 최소 힙: [비용, 칸 번호] */
function heapPush(h, item) {
  h.push(item);
  let i = h.length - 1;
  while (i > 0) {
    const up = (i - 1) >> 1;
    if (h[up][0] <= h[i][0]) break;
    [h[up], h[i]] = [h[i], h[up]];
    i = up;
  }
}

function heapPop(h) {
  const top = h[0];
  const last = h.pop();
  if (h.length) {
    h[0] = last;
    let i = 0;
    for (;;) {
      const l = i * 2 + 1;
      const r = l + 1;
      let m = i;
      if (l < h.length && h[l][0] < h[m][0]) m = l;
      if (r < h.length && h[r][0] < h[m][0]) m = r;
      if (m === i) break;
      [h[m], h[i]] = [h[i], h[m]];
      i = m;
    }
  }
  return top;
}

/** from 에서 to 까지 건물을 피하는 점들. 못 찾으면 null */
export function findPath(from, to, size) {
  const pad = size * WALL_PAD;
  const x0 = Math.min(from.x, to.x) - MARGIN - size;
  const y0 = Math.min(from.y, to.y) - MARGIN - size;
  const span = Math.max(Math.max(from.x, to.x) + MARGIN + size - x0, Math.max(from.y, to.y) + MARGIN + size - y0);
  const step = Math.max(size * 0.7, span / MAX_SIDE);
  const side = Math.ceil(span / step) + 1;
  const at = (i) => ({ x: x0 + (i % side) * step, y: y0 + Math.floor(i / side) * step });
  const cellOf = (p) => Math.round((p.y - y0) / step) * side + Math.round((p.x - x0) / step);
  const start = cellOf(from);
  const goal = cellOf(to);
  // 벽에 붙은 출발점과 목표(벽가의 먹이, 벽에 기댄 본체)도 길이 닿게 한다
  const blockedMemo = new Map([[start, false], [goal, false]]);
  const blocked = (i) => {
    if (!blockedMemo.has(i)) { const q = at(i); blockedMemo.set(i, insideBuilding(q.x, q.y, pad)); }
    return blockedMemo.get(i);
  };
  const gx = goal % side;
  const gy = Math.floor(goal / side);
  const guess = (i) => {
    const dx = Math.abs((i % side) - gx);
    const dy = Math.abs(Math.floor(i / side) - gy);
    return Math.max(dx, dy) + (DIAG - 1) * Math.min(dx, dy);
  };
  const cost = new Map([[start, 0]]);
  const came = new Map();
  const open = [[guess(start), start]];
  while (open.length) {
    const [, cur] = heapPop(open);
    if (cur === goal) break;
    const cx = cur % side;
    const cy = Math.floor(cur / side);
    for (const [dx, dy, w] of STEPS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= side || ny >= side) continue;
      const n = ny * side + nx;
      if (blocked(n)) continue;
      // 대각선은 모서리를 깎지 않는다
      if (dx && dy && (blocked(cy * side + nx) || blocked(ny * side + cx))) continue;
      const c = cost.get(cur) + w;
      if (c >= (cost.get(n) ?? Infinity)) continue;
      cost.set(n, c);
      came.set(n, cur);
      heapPush(open, [c + guess(n), n]);
    }
  }
  if (!came.has(goal)) return null;
  const path = [{ x: to.x, y: to.y }];
  for (let i = came.get(goal); i !== undefined && i !== start; i = came.get(i)) path.unshift(at(i));
  return path;
}

/**
 * 분체 c 가 to 로 가려면 지금 향할 점. 바로 보이면 to 그대로.
 * c.path, c.pathGoal, c.planT 에 길을 기억한다.
 */
export function steerAround(c, to, size, dt) {
  const pad = size * WALL_PAD;
  if (lineClear(c.x, c.y, to.x, to.y, pad)) { c.path = null; return to; }
  c.planT = (c.planT ?? 0) - dt;
  const moved = !c.pathGoal || Math.hypot(c.pathGoal.x - to.x, c.pathGoal.y - to.y) > size * GOAL_MOVE;
  if (!c.path || c.planT <= 0 || moved) {
    c.path = findPath(c, to, size);
    c.pathGoal = { x: to.x, y: to.y };
    c.planT = REPLAN_SEC;
  }
  const path = c.path;
  if (!path?.length) return to;
  while (path.length > 1 && lineClear(c.x, c.y, path[1].x, path[1].y, pad)) path.shift();
  if (path.length > 1 && Math.hypot(path[0].x - c.x, path[0].y - c.y) < size) path.shift();
  return path[0];
}
