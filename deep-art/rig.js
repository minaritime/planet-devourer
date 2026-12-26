/** 원화 한 장을 등뼈를 따라 휘고 턱을 여닫는 계산. 화면과 무관한 순수 계산만 둔다 */
const RAD = Math.PI / 180;
export const JAW = { min: -5 * RAD, max: 30 * RAD, lift: 0.3 };
const HEAD_COLS = 36;
const BODY_COLS = 52;
const HEAD_LEN = 200;
const PIVOT = 0.24;
/** 돌아서는 동안 몸이 아래로 휘어 나가는 정도 */
const TURN_DIP = 0.8;
const MOUTH = { cols: 10, rows: 8, reach: 96 };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/** 표(x 내림차순 또는 오름차순)에서 x 자리의 값 */
function lookup(table, x, col) {
  const up = table[0][0] < table[table.length - 1][0];
  const rows = up ? table : [...table].reverse();
  if (x <= rows[0][0]) return rows[0][col];
  for (let i = 1; i < rows.length; i++) {
    if (x > rows[i][0]) continue;
    const [a, b] = [rows[i - 1], rows[i]];
    return a[col] + ((b[col] - a[col]) * (x - a[0])) / (b[0] - a[0]);
  }
  return rows[rows.length - 1][col];
}

/** 턱: 경첩에서의 각도에 따라 볼 쪽으로 갈수록 덜 움직여 살이 늘어나 보이게 한다 */
export function jawPoint(rig, x, y, upper, open) {
  const [hx, hy] = rig.hinge;
  const dx = x - hx;
  const dy = y - hy;
  const deg = Math.atan2(-dy, dx) / RAD;
  const weight = upper ? 1 - smooth(45, 88, deg) : (1 - smooth(45, 75, deg)) * smooth(-155, -65, deg);
  const turn = weight * (upper ? -Math.max(0, open) * JAW.lift : open);
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return [hx + dx * c - dy * s, hy + dx * s + dy * c];
}

/** 원화 격자와 삼각형. 정점 순서: 입속, 아래층(몸과 아래턱), 위층(윗머리) */
export function buildMesh(rig) {
  const { w, h, patch, gap, hinge } = rig;
  const total = (h + gap) * 2 + patch;
  const points = [];
  const uv = [];
  const index = [];
  const grid = (cols, rows, put) => {
    const base = points.length;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) put(c, r);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const a = base + r * (cols + 1) + c;
      index.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1);
    }
  };
  grid(MOUTH.cols, MOUTH.rows, (c, r) => {
    points.push({ mouth: true, along: c / MOUTH.cols, across: r / MOUTH.rows });
    uv.push(0.5, ((h + gap) * 2 + 4 + (r / MOUTH.rows) * (patch - 8)) / total);
  });
  const split = w - HEAD_LEN;
  const xs = [...range(0, split, BODY_COLS), ...range(split, w, HEAD_COLS).slice(1)];
  const ys = [...range(0, hinge[1] - 40, 8), ...range(hinge[1] - 40, hinge[1] + 24, 12).slice(1), ...range(hinge[1] + 24, h, 5).slice(1)];
  for (const upper of [false, true]) {
    const cols = upper ? xs.filter((x) => x > hinge[0] - 12) : xs;
    grid(cols.length - 1, ys.length - 1, (c, r) => {
      points.push({ x: cols[c], y: ys[r], upper });
      uv.push(cols[c] / w, (ys[r] + (upper ? h + gap : 0)) / total);
    });
  }
  const mids = points.map((p) => (p.mouth ? 0 : lookup(rig.spine, p.x, 1)));
  const halves = points.map((p) => (p.mouth ? 0 : lookup(rig.spine, p.x, 2)));
  return { points, mids, halves, uv: new Float32Array(uv), index: new Uint16Array(index), out: new Float32Array(points.length * 2) };
}

/** 등뼈: 머리에서 꼬리로 자리와 방향을 쌓는다. pitchAt, faceAt 은 머리 움직임이 몸을 타고 늦게 전해지게 한다 */
function buildSpine(rig, pose) {
  const n = 56;
  const step = rig.w / n;
  const nodes = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const sway = (0.035 + 0.4 * s ** 1.6) * pose.swim * Math.sin(pose.phase - s * 5.6);
    const face = pose.faceAt(s);
    const angle = pose.pitchAt(s) + sway + TURN_DIP * (1 - face * face);
    const fx = Math.cos(angle) * face;
    const fy = Math.sin(angle);
    nodes.push({ x, y, fx, fy, nx: -Math.sin(angle) * face, ny: Math.cos(angle) });
    x -= fx * step;
    y -= fy * step;
  }
  const o = nodes[Math.round(PIVOT * n)];
  return { step, nodes: nodes.map((k) => ({ ...k, x: k.x - o.x, y: k.y - o.y })) };
}

/** 원화 좌표를 휜 몸 좌표로 옮긴다 */
function bend(rig, spine, x, off) {
  const d = (rig.w - x) / spine.step;
  const i = clamp(Math.floor(d), 0, spine.nodes.length - 2);
  const t = d - i;
  const a = spine.nodes[i];
  const b = spine.nodes[i + 1];
  const mix = (k) => a[k] + (b[k] - a[k]) * t;
  return [mix('x') + mix('nx') * off, mix('y') + mix('ny') * off];
}

function mouthSource(rig, p, open) {
  const reach = MOUTH.reach * (1 - 0.26 * Math.sin(Math.PI * p.across) * smooth(0, JAW.max, open));
  const x = rig.hinge[0] + reach * p.along;
  const y = lookup(rig.split, x, 1);
  const a = jawPoint(rig, x, y, true, open);
  const b = jawPoint(rig, x, y, false, open);
  return [a[0] + (b[0] - a[0]) * p.across, a[1] + (b[1] - a[1]) * p.across, lookup(rig.spine, x, 1)];
}

/** 한 마리의 정점 위치를 mesh.out 에 채운다(그리기 버퍼라 새로 만들지 않고 다시 쓴다). 입 끝 자리를 돌려준다 */
export function deform(rig, mesh, pose) {
  const spine = buildSpine(rig, pose);
  const { points, mids, halves, out } = mesh;
  const headMid = lookup(rig.spine, rig.w, 1);
  points.forEach((p, i) => {
    const [sx, sy, mouthMid] = p.mouth ? mouthSource(rig, p, pose.open)
      : p.x > rig.hinge[0] - 130 ? jawPoint(rig, p.x, p.y, p.upper, pose.open) : [p.x, p.y];
    const mid = p.mouth ? mouthMid : mids[i];
    let off = sy - mid;
    let fx = sx;
    const fin = p.mouth ? 0 : smooth(4, 70, Math.abs(p.y - mid) - halves[i]) * smooth(rig.hinge[0], rig.hinge[0] - 500, p.x);
    if (fin > 0) {
      const wave = Math.sin(pose.phase * 0.8 - (rig.w - p.x) * 0.012);
      off *= 1 + fin * 0.1 * wave;
      fx += fin * (9 * wave - 12 * pose.swim);
    }
    const q = bend(rig, spine, fx, off);
    out[i * 2] = q[0];
    out[i * 2 + 1] = q[1];
  });
  return bend(rig, spine, rig.w - 60, rig.hinge[1] - 8 - headMid);
}
