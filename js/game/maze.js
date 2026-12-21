import { hash, clamp } from '../util.js';

/** 하수구 미로. 칸마다 위나 오른쪽 하나를 반드시 뚫으므로 모든 칸이 이어진다 */
export const CELL = 1000;
export const ROWS = 7;
const HALF = 75;

export function openings(i, j) {
  const top = j === ROWS - 1;
  const goUp = !top && hash(i, j, 7) < 0.5;
  return {
    up: goUp || (!top && hash(i, j, 8) < 0.3),
    right: !goUp || hash(i, j, 9) < 0.3,
  };
}

/** 주어진 범위에 걸치는 벽 [x, y, 폭, 높이] */
export function wallsIn(x0, y0, x1, y1) {
  const out = [];
  const jMin = clamp(Math.floor(-y1 / CELL) - 1, 0, ROWS - 1);
  const jMax = clamp(Math.floor(-y0 / CELL) + 1, 0, ROWS - 1);
  for (let i = Math.floor(x0 / CELL) - 1; i <= Math.floor(x1 / CELL); i++) {
    for (let j = jMin; j <= jMax; j++) {
      const open = openings(i, j);
      if (!open.up) out.push([i * CELL - HALF, -(j + 1) * CELL - HALF, CELL + HALF * 2, HALF * 2]);
      if (!open.right) out.push([(i + 1) * CELL - HALF, -(j + 1) * CELL - HALF, HALF * 2, CELL + HALF * 2]);
    }
  }
  return out;
}

/** 원을 벽 밖으로 밀어낸다 */
export function pushOut(o, r) {
  let hit = false;
  for (const [x, y, w, h] of wallsIn(o.x - r, o.y - r, o.x + r, o.y + r)) {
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
    } else {
      o.x += w < h ? (o.x < x + w / 2 ? x - r - o.x : x + w + r - o.x) : 0;
      o.y += w < h ? 0 : (o.y < y + h / 2 ? y - r - o.y : y + h + r - o.y);
    }
  }
  const floor = -r;
  const ceil = -ROWS * CELL + HALF + r;
  if (o.y > floor) { o.y = floor; hit = true; }
  if (o.y < ceil) { o.y = ceil; hit = true; }
  return hit;
}

export const cellCenter = (x, y) => ({
  x: (Math.floor(x / CELL) + 0.5) * CELL,
  y: -(clamp(Math.floor(-y / CELL), 0, ROWS - 1) + 0.5) * CELL,
});
