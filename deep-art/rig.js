/** 원화 조각을 등뼈를 따라 휘고 턱과 지느러미를 움직이는 계산. 화면과 무관한 순수 계산만 둔다 */
const RAD = Math.PI / 180;
const MOUTH = { cols: 10, rows: 8 };
const SPINE_NODES = 56;
const FAR_FIN = { x: 74, y: -14, shade: 0.5, lag: 0.7 };
const FIN = { swing: 0.27, fold: 0.16, whip: 0.0042, root: 26, free: 190 };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/** 표(x 오름차순 또는 내림차순)에서 x 자리의 값 */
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

function rotate(x, y, turn) {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return [x * c - y * s, x * s + y * c];
}

/** 턱: 경첩에서의 각도에 따라 목 쪽으로 갈수록 덜 움직인다. open 은 0(원화 그대로) 기준 -1~1 */
export function jawPoint(rig, x, y, upper, open) {
  if (!rig.jaw) return [x, y];
  const [hx, hy] = rig.hinge;
  const deg = Math.atan2(hy - y, x - hx) / RAD;
  const weight = upper ? 1 - smooth(45, 88, deg) : (1 - smooth(45, 75, deg)) * smooth(-155, -65, deg);
  const angle = (open > 0 ? open * rig.jaw.max : -open * rig.jaw.min) * RAD;
  const [dx, dy] = rotate(x - hx, y - hy, weight * (upper ? -Math.max(0, angle) * rig.jaw.lift : angle));
  return [hx + dx, hy + dy];
}

/** 조각마다 격자를 만든다. 그리는 순서: 먼 지느러미, 입속, 몸과 아래턱, 윗머리, 가까운 지느러미 */
export function buildMesh(rig, detail = 1) {
  const [aw, ah] = rig.atlas;
  const points = [];
  const uv = [];
  const shade = [];
  const index = [];
  const grid = (cols, rows, put) => {
    const base = points.length;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) put(c, r);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const a = base + r * (cols + 1) + c;
      index.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1);
    }
  };
  const layer = (name, cols, rows, extra, light = 1) => {
    const { rect: [x0, y0, w, h], at: [u, v] } = rig.layers[name];
    const xs = Array.isArray(cols) ? cols : range(x0, x0 + w, Math.ceil(cols * detail));
    const ys = range(y0, y0 + h, Math.ceil(rows * detail));
    grid(xs.length - 1, ys.length - 1, (c, r) => {
      points.push({ x: xs[c], y: ys[r], mid: lookup(rig.spine, xs[c], 1), half: lookup(rig.spine, xs[c], 2), ...extra });
      uv.push((u + xs[c] - x0) / aw, (v + ys[r] - y0) / ah);
      shade.push(light);
    });
  };
  const neck = rig.hinge[0] - rig.w * 0.05;
  const along = [...range(0, neck, Math.ceil(44 * detail)), ...range(neck, rig.w, Math.ceil(26 * detail)).slice(1)];
  if (rig.layers.fin) layer('fin', 14, 9, { part: 'farFin' }, FAR_FIN.shade);
  if (rig.jaw) {
    grid(MOUTH.cols, MOUTH.rows, (c, r) => {
      points.push({ part: 'mouth', along: c / MOUTH.cols, across: r / MOUTH.rows });
      uv.push(rig.patch[0] / aw, rig.patch[1] / ah);
      shade.push(0.55 + (0.45 * c) / MOUTH.cols);
    });
  }
  layer('lower', along, 34, { part: 'lower' });
  if (rig.layers.upper) layer('upper', 20, 24, { part: 'upper' });
  if (rig.layers.fin) layer('fin', 18, 12, { part: 'fin' });
  return { points, uv: new Float32Array(uv), shade: new Float32Array(shade), index: new Uint16Array(index), out: new Float32Array(points.length * 2) };
}

/** 등뼈: 머리에서 꼬리로 자리와 방향을 쌓는다. pitchAt, faceAt 은 머리 움직임이 몸을 타고 늦게 전해지게 한다 */
function buildSpine(rig, pose) {
  const { base, gain, power, waves } = rig.swim;
  const step = rig.w / SPINE_NODES;
  const nodes = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i <= SPINE_NODES; i++) {
    const s = i / SPINE_NODES;
    const face = pose.faceAt(s);
    const sway = (base + gain * s ** power) * pose.swim * Math.sin(pose.phase - s * waves);
    const angle = pose.pitchAt(s) + sway + rig.turnDip * (1 - face * face);
    const fx = Math.cos(angle) * face;
    const fy = Math.sin(angle);
    nodes.push({ x, y, fx, fy, nx: -fy * face, ny: Math.cos(angle) });
    x -= fx * step;
    y -= fy * step;
  }
  const o = nodes[Math.round(rig.pivot * SPINE_NODES)];
  return { step, nodes: nodes.map((k) => ({ ...k, x: k.x - o.x, y: k.y - o.y })) };
}

/** 원화의 x 자리에 해당하는 등뼈 위의 자리와 방향 */
function frameAt(rig, spine, x) {
  const d = (rig.w - x) / spine.step;
  const i = clamp(Math.floor(d), 0, SPINE_NODES - 1);
  const t = d - i;
  const a = spine.nodes[i];
  const b = spine.nodes[i + 1];
  const mix = (k) => a[k] + (b[k] - a[k]) * t;
  return { x: mix('x'), y: mix('y'), fx: mix('fx'), fy: mix('fy'), nx: mix('nx'), ny: mix('ny') };
}
const place = (f, along, off) => [f.x + f.fx * along + f.nx * off, f.y + f.fy * along + f.ny * off];

function mouthPoint(rig, spine, p, open) {
  const reach = rig.mouthReach * (1 - 0.26 * Math.sin(Math.PI * p.across) * smooth(0, 1, open));
  const x = rig.hinge[0] + reach * p.along;
  const y = lookup(rig.split, x, 1);
  const a = jawPoint(rig, x, y, true, open);
  const b = jawPoint(rig, x, y, false, open);
  return place(frameAt(rig, spine, a[0] + (b[0] - a[0]) * p.across), 0, a[1] + (b[1] - a[1]) * p.across - lookup(rig.spine, x, 1));
}

/** 가슴지느러미: 어깨는 붙어 있고 끝으로 갈수록 늦게 따라오며 젓는다 */
function finPoint(rig, frame, p, pose) {
  const far = p.part === 'farFin';
  const [px, py] = rig.finPivot;
  const dx = p.x - px;
  const dy = p.y - py;
  const r = Math.hypot(dx, dy);
  const beat = Math.sin(pose.phase * 0.55 - r * FIN.whip - (far ? FAR_FIN.lag : 0));
  const turn = (FIN.swing * beat + FIN.fold * pose.swim) * smooth(FIN.root, FIN.free, r);
  const [x, y] = rotate(dx, dy, turn);
  const mid = lookup(rig.spine, px, 1);
  return place(frame, x + (far ? FAR_FIN.x : 0), y + py - mid + (far ? FAR_FIN.y : 0));
}

function bodyPoint(rig, spine, p, pose) {
  const [sx, sy] = jawPoint(rig, p.x, p.y, p.part === 'upper', pose.open);
  const size = rig.h / 285;
  const loose = smooth(4 * size, 70 * size, Math.abs(p.y - p.mid) - p.half) * smooth(rig.hinge[0], rig.hinge[0] - rig.w * 0.35, p.x) * rig.ripple;
  const wave = Math.sin(pose.phase * 0.8 - ((rig.w - p.x) / rig.w) * 17);
  return place(frameAt(rig, spine, sx + loose * size * (9 * wave - 12 * pose.swim)), 0, (sy - p.mid) * (1 + loose * 0.1 * wave));
}

/** 한 마리의 정점 위치를 mesh.out 에 채운다(그리기 버퍼라 새로 만들지 않고 다시 쓴다). 입 끝 자리를 돌려준다 */
export function deform(rig, mesh, pose) {
  const spine = buildSpine(rig, pose);
  const shoulder = rig.finPivot && frameAt(rig, spine, rig.finPivot[0]);
  mesh.points.forEach((p, i) => {
    const q = p.part === 'mouth' ? mouthPoint(rig, spine, p, pose.open)
      : p.part === 'fin' || p.part === 'farFin' ? finPoint(rig, shoulder, p, pose) : bodyPoint(rig, spine, p, pose);
    mesh.out[i * 2] = q[0];
    mesh.out[i * 2 + 1] = q[1];
  });
  const tip = rig.w - (rig.w - rig.hinge[0]) * 0.35;
  return place(frameAt(rig, spine, tip), 0, rig.hinge[1] - rig.h * 0.03 - lookup(rig.spine, tip, 1));
}
