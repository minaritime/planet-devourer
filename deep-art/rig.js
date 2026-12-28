/** 원화 조각을 등뼈를 따라 휘고 턱과 지느러미를 움직이는 계산. 화면과 무관한 순수 계산만 둔다 */
import { swimStyle } from './swimStyle.js';

const RAD = Math.PI / 180;
const TAU = Math.PI * 2;
/** 관절마다의 움직임 크기 */
const LIVE = {
  cruise: 0.8,           // 이 swim 값에서 연구의 진폭(꼬리 0.1 몸길이)이 된다
  tailFlex: 0.55,        // 꼬리지느러미는 꼬리자루보다 1/4 박자 늦게 더 꺾인다(라디안)
  tailFrom: 0.84,
  fold: 0.3,             // 빠를수록 지느러미와 가시를 뒤로 눕힌다(라디안)
  flutter: 0.22,         // 지느러미 막은 몸 물결보다 늦게 펄럭인다
  row: 0.35,             // 느릴 때 가슴지느러미로 젓는다
  flare: 0.7,            // 멈출 때 가슴지느러미를 앞으로 펼쳐 제동한다
  bone: [0.14, 0.26],    // 경첩에서 이만큼(몸길이 비) 앞은 뿔과 투구라 펄럭이지 않는다
  light: [0.3, 0.25],    // 깊이로 꺾인 마디의 빛: 기운 쪽 밝기, 모로 서서 어두워짐
  wobble: [0.045, 0.03], // 세포 막의 출렁임
};
const MOUTH = { cols: 10, rows: 8, throat: 0.3, lip: 0.45 };   // 목구멍 쪽은 어둡고 턱 가장자리는 밝다
/** 입속 이빨: 위턱과 아래턱에 엇갈려 심고, 앞쪽은 송곳니처럼 길다. 뿌리는 턱 속에 묻혀 다물면 반대 턱 뒤로 숨는다 */
const TEETH = { upper: 7, lower: 6, from: 0.14, to: 0.93, len: 0.2, width: 0.42, root: 0.35, hook: 0.3, fangFrom: 0.72, fang: 1.55, small: 0.55, smallBelow: 10 };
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
      const lip = Math.abs((2 * r) / MOUTH.rows - 1);
      shade.push((MOUTH.throat + (1 - MOUTH.throat) * (c / MOUTH.cols)) * (1 - MOUTH.lip / 2 + MOUTH.lip * lip));
    });
  }
  if (rig.jaw && rig.toothPatch) {
    for (const upper of [true, false]) {
      const n = upper ? TEETH.upper : TEETH.lower;
      for (let k = 0; k < n; k++) {
        const u = TEETH.from + ((TEETH.to - TEETH.from) * (k + (upper ? 0 : 0.5))) / (n - 0.5);
        const base = points.length;
        for (const corner of [0, 1, 2]) {
          points.push({ part: 'tooth', upper, u, corner });
          uv.push(rig.toothPatch[0] / aw, rig.toothPatch[1] / ah);
          shade.push(corner === 2 ? 1.1 : 0.7);
        }
        index.push(base, base + 1, base + 2);
      }
    }
  }
  layer('lower', along, 34, { part: 'lower' });
  if (rig.layers.upper) layer('upper', 20, 24, { part: 'upper' });
  if (rig.layers.fin) layer('fin', 18, 12, { part: 'fin' });
  return {
    points, uv: new Float32Array(uv), shade: new Float32Array(shade), index: new Uint16Array(index),
    out: new Float32Array(points.length * 2), flex: new Float32Array(points.length).fill(1),
  };
}

/** 옆(화면 깊이) 꺾임 각과 화면 안 물결 각. 물결은 머리에서 꼬리로 흐르고 꼬리지느러미는 한 박자 늦다 */
function undulate(style, s, phase, power) {
  if (style.name === 'cell') return { yaw: 0, sway: 0 };
  if (style.name === 'flagellum') {
    const u = Math.max(0, (s - style.from) / (1 - style.from));
    return { yaw: 0, sway: power * style.whip * u * Math.sin(phase * style.beat - (TAU * u) / style.lambda) };
  }
  const k = TAU / style.lambda;
  const phi = phase - k * s;
  const slope = power * (style.env.slope(s) * Math.sin(phi) - style.env.at(s) * k * Math.cos(phi));
  const tail = power * LIVE.tailFlex * smooth(LIVE.tailFrom, 1, s) * Math.sin(phi - Math.PI / 2);
  if (style.name === 'cetacean') return { yaw: 0, sway: style.inPlane * slope + tail * 0.6 };   // 위아래로 치는 꼬리: 모두 화면 안
  return { yaw: Math.atan(slope) + tail, sway: style.inPlane * slope };
}

/** 등뼈: 머리에서 꼬리로 자리와 방향을 쌓는다. 깊이로 꺾인 마디는 그만큼 짧아 보이고 빛이 바뀐다 */
function buildSpine(rig, pose, style) {
  const power = pose.swim / LIVE.cruise;
  const step = rig.w / SPINE_NODES;
  const nodes = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i <= SPINE_NODES; i++) {
    const s = i / SPINE_NODES;
    const face = pose.faceAt(s);
    const side = face < 0 ? -1 : 1;
    const wave = undulate(style, s, pose.phase, power);
    const angle = pose.pitchAt(s) + wave.sway + rig.turnDip * (1 - face * face);
    const across = side * Math.cos(Math.acos(clamp(Math.abs(face), 0, 1)) + wave.yaw);
    const fx = Math.cos(angle) * across;
    const fy = Math.sin(angle);
    const lit = 1 + LIVE.light[0] * Math.sin(wave.yaw) - LIVE.light[1] * (1 - Math.cos(wave.yaw));
    nodes.push({ x, y, fx, fy, nx: -fy * face, ny: Math.cos(angle), lit });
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
  return { x: mix('x'), y: mix('y'), fx: mix('fx'), fy: mix('fy'), nx: mix('nx'), ny: mix('ny'), lit: mix('lit') };
}
const place = (f, along, off) => [f.x + f.fx * along + f.nx * off, f.y + f.fy * along + f.ny * off];

function mouthPoint(rig, spine, p, open) {
  const reach = rig.mouthReach * (1 - 0.26 * Math.sin(Math.PI * p.across) * smooth(0, 1, open));
  const x = rig.hinge[0] + reach * p.along;
  const y = lookup(rig.split, x, 1);
  const a = jawPoint(rig, x, y, true, open);
  const b = jawPoint(rig, x, y, false, open);
  const frame = frameAt(rig, spine, a[0] + (b[0] - a[0]) * p.across);
  return { at: place(frame, 0, a[1] + (b[1] - a[1]) * p.across - lookup(rig.spine, x, 1)), lit: frame.lit };
}

const unit = ([x, y]) => { const d = Math.hypot(x, y) || 1; return [x / d, y / d]; };

/** 이빨 한 개(삼각형의 뿌리 둘과 끝). 턱 가장자리에서 입 안쪽으로 뻗고 끝은 목구멍 쪽으로 조금 휜다 */
function toothPoint(rig, spine, p, open) {
  const x = rig.hinge[0] + rig.mouthReach * p.u;
  const y = lookup(rig.split, x, 1);
  const e = jawPoint(rig, x, y, p.upper, open);
  const inward = jawPoint(rig, x, y + (p.upper ? 1 : -1), p.upper, open);
  const ahead = jawPoint(rig, x + 1, lookup(rig.split, x + 1, 1), p.upper, open);
  const [dx, dy] = unit([inward[0] - e[0], inward[1] - e[1]]);
  const [tx, ty] = unit([ahead[0] - e[0], ahead[1] - e[1]]);
  const len = rig.mouthReach * TEETH.len * (p.u > TEETH.fangFrom ? TEETH.fang : 1)
    * (rig.stage && rig.stage < TEETH.smallBelow ? TEETH.small : 1);
  const half = (len * TEETH.width) / 2;
  const [along, out] = p.corner === 2 ? [-half * TEETH.hook * 2, len] : [p.corner === 0 ? -half : half, -len * TEETH.root];
  const qx = e[0] + tx * along + dx * out;
  const qy = e[1] + ty * along + dy * out;
  const frame = frameAt(rig, spine, qx);
  return { at: place(frame, 0, qy - lookup(rig.spine, qx, 1)), lit: frame.lit };
}

/** 가슴지느러미(따로 오린 것): 어깨는 붙어 있고 끝으로 갈수록 늦게 따라오며 젓고, 멈출 때 앞으로 편다 */
function finPoint(rig, frame, p, pose) {
  const far = p.part === 'farFin';
  const [px, py] = rig.finPivot;
  const dx = p.x - px;
  const dy = p.y - py;
  const r = Math.hypot(dx, dy);
  const beat = Math.sin(pose.phase * 0.55 - r * FIN.whip - (far ? FAR_FIN.lag : 0));
  const turn = (FIN.swing * beat + FIN.fold * pose.swim - LIVE.flare * 0.6 * (pose.brake ?? 0)) * smooth(FIN.root, FIN.free, r);
  const [x, y] = rotate(dx, dy, turn);
  const mid = lookup(rig.spine, px, 1);
  return { at: place(frame, x + (far ? FAR_FIN.x : 0), y + py - mid + (far ? FAR_FIN.y : 0)), lit: frame.lit * (1 + 0.15 * beat) };
}

/** 세포: 등뼈 대신 막이 출렁이고 나아가는 쪽으로 살짝 늘어난다 */
function cellPoint(rig, spine, x, y, pose) {
  const cx = rig.w / 2;
  const cy = lookup(rig.spine, cx, 1);
  const a = Math.atan2(y - cy, x - cx);
  const t = pose.phase;
  const r = 1 + LIVE.wobble[0] * Math.sin(3 * a - t * 1.7) + LIVE.wobble[1] * Math.sin(5 * a + t * 1.1);
  const stretch = 0.05 * Math.min(1, pose.speed ?? pose.swim);
  const qx = cx + (x - cx) * r * (1 + stretch);
  const qy = cy + (y - cy) * r * (1 - stretch);
  return { at: place(frameAt(rig, spine, qx), 0, qy - lookup(rig.spine, qx, 1)), lit: 1 + 0.08 * Math.sin(2 * a - t) };
}

/** 몸과 아래턱. 몸통 밖으로 나온 지느러미, 가시, 꼬리 잎은 몸보다 늦게 따라오고 빠를수록 뒤로 눕는다 */
function bodyPoint(rig, spine, p, pose, style) {
  const [sx, sy] = jawPoint(rig, p.x, p.y, p.part === 'upper', pose.open);
  if (style.name === 'cell') return cellPoint(rig, spine, sx, sy, pose);
  const s = (rig.w - p.x) / rig.w;
  const offset = sy - p.mid;
  const out = Math.max(0, Math.abs(p.y - p.mid) - p.half);
  const free = smooth(0, rig.h * 0.06, out) * smooth(rig.hinge[0] - rig.w * LIVE.bone[0], rig.hinge[0] - rig.w * LIVE.bone[1], p.x)
    * ((rig.ripple ?? 0.35) / 0.35);
  const speed = Math.min(1.2, pose.speed ?? pose.swim);
  const flutter = LIVE.flutter * pose.swim * Math.sin(pose.phase - (TAU / style.lambda) * s - (out / rig.h) * 3);
  const pectoral = offset > 0 && s < 0.55
    ? smooth(0.12, 0.25, s) * (LIVE.row * (1 - Math.min(1, speed)) * Math.sin(pose.phase * 0.5) - LIVE.flare * (pose.brake ?? 0)) : 0;
  const turn = free * (LIVE.fold * speed + flutter + pectoral);
  const frame = frameAt(rig, spine, sx);
  const off = offset - Math.sign(offset) * out * (1 - Math.cos(turn));
  return { at: place(frame, -out * Math.sin(turn), off), lit: frame.lit * (1 + free * flutter) };
}

/** 한 마리의 정점 위치와 빛을 mesh.out, mesh.flex 에 채운다(그리기 버퍼라 새로 만들지 않고 다시 쓴다). 입 끝 자리를 돌려준다 */
export function deform(rig, mesh, pose) {
  const style = swimStyle(rig);
  const spine = buildSpine(rig, pose, style);
  const shoulder = rig.finPivot && frameAt(rig, spine, rig.finPivot[0]);
  mesh.points.forEach((p, i) => {
    const q = p.part === 'mouth' ? mouthPoint(rig, spine, p, pose.open)
      : p.part === 'tooth' ? toothPoint(rig, spine, p, pose.open)
      : p.part === 'fin' || p.part === 'farFin' ? finPoint(rig, shoulder, p, pose) : bodyPoint(rig, spine, p, pose, style);
    mesh.out[i * 2] = q.at[0];
    mesh.out[i * 2 + 1] = q.at[1];
    mesh.flex[i] = q.lit;
  });
  const tip = rig.w - (rig.w - rig.hinge[0]) * 0.35;
  return place(frameAt(rig, spine, tip), 0, rig.hinge[1] - rig.h * 0.03 - lookup(rig.spine, tip, 1));
}
