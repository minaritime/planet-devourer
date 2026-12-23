import { TAU } from '../util.js';
import { blobPath, curvePath, ribbon, oval, circle, poly, hsl } from './pen.js';
import { turnAround, stretchAround, mouthInside, teethAlong } from './jaws.js';
import { monsterEye, BONE } from './monsterFish.js';

const { sin, cos, PI } = Math;

/** 몸 줄기에서 i번째 마디의 자리와 옆 방향 */
function node(chain, i) {
  const a = chain[Math.max(0, i - 1)];
  const b = chain[Math.min(chain.length - 1, i + 1)];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { x: chain[i][0], y: chain[i][1], nx: -(b[1] - a[1]) / len, ny: (b[0] - a[0]) / len, tx: (a[0] - b[0]) / len, ty: (a[1] - b[1]) / len };
}

function cell(p, v) {
  const { chain } = v;
  const whips = v.grow > 0.5 ? 2 : 1;
  for (let k = 0; k < whips; k++) {
    const pts = chain.map(([x, y], i) => {
      const n = node(chain, i);
      const w = sin(v.t * 14 - i * 0.75 + k * 2) * 0.1 * Math.min(1, i / 5) + (k ? 0.12 : 0) * (i / 8);
      return [x + n.nx * w, y + n.ny * w];
    });
    p.line((c) => curvePath(c, pts), { w: 0.08 - k * 0.02 });
  }
  p.c.save();
  p.c.rotate(v.ang);
  p.c.scale(1, v.face);
  p.body((c) => blobPath(c, [[1.05, 0], [0.7, -0.5], [0, -0.66], [-0.75, -0.42], [-1, 0], [-0.75, 0.42], [0, 0.66], [0.7, 0.5]]), { w: 0.07 });
  for (let i = 0; i < 4; i++) p.line((c) => { c.moveTo(0.55 - i * 0.34, -0.5 + i * 0.03); c.quadraticCurveTo(0.35 - i * 0.34, 0, 0.55 - i * 0.34, 0.5 - i * 0.03); }, { w: 0.03, glow: 0, color: hsl(v.hue, 90, 70, 0.6) });
  p.body(circle(-0.32, 0.05, 0.25), { x: -0.32, r: 0.25, h: v.hue - 30, w: 0.035 });
  p.fill((c) => blobPath(c, [[1.02, 0.05], [0.72, 0.1], [0.62, 0.22 + v.mouth * 0.2], [0.85, 0.3 + v.mouth * 0.2]]), '#1a0b02');
  p.eye(0.5, -0.18, 0.2);
  p.c.restore();
}

/** 뱀에서 용까지 같은 뼈대로 그리고, 자랄수록 부위를 더한다 */
/** 뒤틀린 몸: 마디마다 옆으로 꺾여 꿈틀거린다 */
function kink(chain, t) {
  return chain.map(([x, y], i) => {
    const q = node(chain, i);
    const k = sin(i * 1.3 + t * 2) * 0.13 * Math.min(1, i / 4);
    return [x + q.nx * k, y + q.ny * k];
  });
}

function serpent(p, v, o) {
  if (o.twisted) v = { ...v, chain: kink(v.chain, v.t) };
  const { chain } = v;
  const n = chain.length;
  const width = (u) => o.w * (1 - u * 0.9) * (0.75 + 0.35 * sin(Math.min(1, u * 3.2) * PI * 0.5));

  if (o.wings) wings(p, v, o);
  if (o.light) {
    p.line((c) => curvePath(c, chain), { color: hsl(v.hue, 100, 62, 0.13), w: o.w * 3.6, glow: 0 });
    for (let k = 0; k < 2; k++) {
      const pts = chain.map(([x, y], i) => { const q = node(chain, i); const w = sin(v.t * 2.4 + i * 0.55 + k * PI) * o.w * 1.7 * (i / n); return [x + q.nx * w, y + q.ny * w]; });
      p.line((c) => curvePath(c, pts), { color: hsl(v.hue + (k ? 150 : -20), 100, 76, 0.7), w: 0.05 });
    }
  }
  if (o.legs) {
    for (let k = 0; k < o.legs; k++) {
      const q = node(chain, Math.floor(n * (0.26 + k * (0.42 / o.legs))));
      const s = v.face * (k % 2 ? 1 : 1);
      const swing = sin(v.t * 5 + k * 1.7) * 0.18;
      const kx = q.x + q.nx * s * -0.55 * o.w * 1.6 + q.tx * (0.2 + swing);
      const ky = q.y + q.ny * s * -0.55 * o.w * 1.6 + q.ty * (0.2 + swing);
      p.line((c) => { c.moveTo(q.x, q.y); c.lineTo(kx, ky); }, { w: 0.18, color: hsl(v.hue, 70, 40) });
      for (const a of [-0.5, 0, 0.5]) p.line((c) => { c.moveTo(kx, ky); c.lineTo(kx + cos(v.ang + a) * 0.24, ky + sin(v.ang + a) * 0.24); }, { w: 0.06, color: '#fff4d6' });
    }
  }
  for (let i = 2; i < n - 1; i += o.finStep) {
    const q = node(chain, i);
    const u = i / n;
    const h = o.fin * (1 - u * 0.7) * (1 + 0.2 * sin(v.t * 4 + i));
    const s = v.face;
    const w = width(u);
    p.body(poly([q.x + q.nx * s * w * 0.8 + q.tx * 0.16, q.y + q.ny * s * w * 0.8 + q.ty * 0.16], [q.x + q.nx * s * (w + h) - q.tx * 0.2, q.y + q.ny * s * (w + h) - q.ty * 0.2], [q.x + q.nx * s * w * 0.8 - q.tx * 0.16, q.y + q.ny * s * w * 0.8 - q.ty * 0.16]), { x: q.x, y: q.y, r: h + w, h: v.hue + o.finHue, w: 0.035 });
  }
  const end = node(chain, n - 1);
  for (const s of [-1, 0, 1]) {
    p.body((c) => c.ellipse(end.x - end.tx * 0.3 + end.nx * s * 0.2, end.y - end.ty * 0.3 + end.ny * s * 0.2, 0.42 * o.tuft, 0.12 * o.tuft, Math.atan2(-end.ty, -end.tx) + s * 0.5, 0, TAU), { x: end.x, y: end.y, r: 0.4, h: v.hue + o.finHue, w: 0.035 });
  }
  const xs = chain.map((q) => q[0]);
  const ys = chain.map((q) => q[1]);
  const mx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const my = (Math.min(...ys) + Math.max(...ys)) / 2;
  p.body((c) => blobPath(c, ribbon(chain, width)), { x: mx, y: my, r: o.len * 0.6, w: 0.05 });
  for (let i = 1; i < n - 2; i++) {
    const q = node(chain, i);
    const w = width(i / n) * 0.82;
    p.line((c) => { c.moveTo(q.x + q.nx * w, q.y + q.ny * w); c.quadraticCurveTo(q.x - q.tx * 0.14, q.y - q.ty * 0.14, q.x - q.nx * w, q.y - q.ny * w); }, { color: hsl(v.hue, 100, 74, 0.5), w: 0.03, glow: 0 });
    if (o.gems && i % 3 === 0) p.dot(q.x, q.y, 0.08 * (1 - i / n / 1.6), hsl(v.hue + 150, 100, 80), 0);
  }
  if (o.twisted) {
    // 등에서 솟은 뼈 가시와 몸통에 돋은 눈
    for (let i = 3; i < n - 3; i += 3) {
      const q = node(chain, i);
      const w = width(i / n);
      const s = -v.face;
      const bx = q.x + q.nx * s * w * 0.8;
      const by = q.y + q.ny * s * w * 0.8;
      const len = 0.3 + 0.18 * sin(i * 2.7);
      p.fill(poly([bx + q.tx * 0.07, by + q.ty * 0.07], [bx + q.nx * s * len - q.tx * 0.12, by + q.ny * s * len - q.ty * 0.12], [bx - q.tx * 0.07, by - q.ty * 0.07]), BONE);
    }
    for (const i of [6, 11, 16]) {
      const q = node(chain, i);
      monsterEye(p, [q.x, q.y], 0.08 * (1 - i / n / 2), v.hue);
    }
  }
  head(p, v, o);
}

function wings(p, v, o) {
  const q = node(v.chain, Math.floor(v.chain.length * 0.2));
  const flap = sin(v.t * 5) * 0.4;
  p.c.save();
  p.c.translate(q.x, q.y);
  p.c.rotate(Math.atan2(q.ty, q.tx));
  p.c.scale(1, v.face);
  for (const back of [true, false]) {
    const k = o.wings * (back ? 0.85 : 1);
    const up = -1.5 - flap * (back ? 0.7 : 1);
    const tips = [[-0.1, up * k], [-0.85 * k, up * 0.92 * k], [-1.45 * k, up * 0.62 * k], [-1.7 * k, up * 0.22 * k]];
    p.body((c) => {
      c.moveTo(0.25, 0); c.lineTo(tips[0][0], tips[0][1]);
      for (let i = 1; i < 4; i++) c.quadraticCurveTo((tips[i - 1][0] + tips[i][0]) / 2 + 0.2, (tips[i - 1][1] + tips[i][1]) / 2 + 0.24, tips[i][0], tips[i][1]);
      c.quadraticCurveTo(-0.8, -0.05, -0.45, 0.05); c.closePath();
    }, { x: -0.5, y: up * 0.5, r: 1.5 * k, h: v.hue + o.finHue + (back ? 10 : 0), w: 0.045 });
    for (const [x, y] of tips) p.line((c) => { c.moveTo(0.1, 0); c.lineTo(x, y); }, { w: 0.045, glow: 0 });
  }
  p.c.restore();
}

function head(p, v, o) {
  const { c } = p;
  const open = 0.08 + v.mouth * 0.34 + v.act * 0.22;
  c.save();
  c.rotate(v.ang);
  c.scale(o.head, v.face * o.head);
  if (o.mane) for (let i = 0; i < 7; i++) {
    const a = PI - 1.1 + i * 0.36;
    const l = 0.75 + 0.18 * sin(v.t * 4 + i * 1.8);
    p.body(poly([-0.1 + cos(a - 0.22) * 0.3, sin(a - 0.22) * 0.42], [-0.15 + cos(a) * (0.42 + l), sin(a) * (0.42 + l * 0.8)], [-0.1 + cos(a + 0.22) * 0.3, sin(a + 0.22) * 0.42]), { x: -0.4, r: 0.8, h: v.hue + o.finHue, w: 0.035 });
  }
  for (let i = 0; i < o.horns; i++) {
    const k = 1 - i * 0.24;
    p.body((x) => { x.moveTo(0.02 - i * 0.22, -0.36); x.quadraticCurveTo(-0.25 - i * 0.2, -0.95 * k, -0.85 * k - i * 0.1, -1.05 * k); x.quadraticCurveTo(-0.42 - i * 0.2, -0.72 * k, -0.22 - i * 0.22, -0.3); x.closePath(); }, { x: -0.3, y: -0.7, r: 0.6, h: 46, w: 0.04 });
  }
  const H = [0, 0.1];
  const snout = [1.1, -0.04 - open * 0.12];
  const up = [H, [0.55, 0.06], snout];
  const jawA = open * 1.05;
  const turn = turnAround(H, jawA);
  const skin = stretchAround(H, jawA, -0.3, 0.7);
  const low = [H, [0.5, 0.12], [1.02, 0.06]].map(turn);
  const chin = [[1.08, 0.2], [0.8, 0.3]].map(turn);
  const throat = [[0.3, 0.4], [-0.15, 0.3]].map(skin);
  mouthInside(p, up, low, v.hue);
  // 머리와 아래턱을 한 윤곽선으로
  p.body((x) => {
    x.moveTo(...H); x.quadraticCurveTo(...up[1], ...snout);
    x.quadraticCurveTo(1.18, -0.3 - open * 0.08, 0.9, -0.36);
    x.quadraticCurveTo(0.5, -0.42, 0.1, -0.56);
    x.quadraticCurveTo(-0.45, -0.56, -0.55, -0.1);
    x.quadraticCurveTo(-0.5, 0.25, ...throat[1]);
    x.quadraticCurveTo(...throat[0], ...chin[1]);
    x.quadraticCurveTo(...chin[0], ...low[2]);
    x.quadraticCurveTo(...low[1], ...H);
    x.closePath();
  }, { x: 0.2, y: -0.1, r: 0.85, w: 0.05 });
  // 이빨: 뿌리는 제 턱 속에 숨고, 끝은 반대쪽 턱 위로 겹친다
  teethAlong(p, low, { n: 4, size: 0.11, fangs: [2], fangScale: o.twisted ? 2.4 : 1.75, side: -1, shift: 0.5 });
  teethAlong(p, up, { n: 5, size: 0.12, fangs: [3], fangScale: o.twisted ? 2.6 : 1.75, side: 1 });
  // 주둥이 위 비늘 줄과 콧구멍
  for (let i = 0; i < 3; i++) p.line((x) => x.arc(0.45 + i * 0.16, -0.36 + i * 0.02, 0.08, 0.3, PI - 0.3), { color: hsl(v.hue, 100, 82, 0.35), w: 0.022, glow: 0 });
  p.dot(0.98, -0.24 - open * 0.1, 0.03, hsl(v.hue, 70, 20), 0);
  if (o.whisker) for (const s of [-1, 1]) {
    p.line((x) => { x.moveTo(0.9, -0.1); x.bezierCurveTo(0.9, 0.5 * s - 0.1, 0.1, 0.6 * s + sin(v.t * 3) * 0.2, -0.9, 0.75 * s + sin(v.t * 3 + 1) * 0.25); }, { w: 0.045 });
  }
  if (o.twisted) {
    monsterEye(p, [0.3, -0.22], 0.14, v.hue);
    monsterEye(p, [0.04, -0.34], 0.075, v.hue);
  } else p.eye(0.28, -0.22, 0.16);
  c.restore();
}

export function drawFlagellate(p, v, form) {
  if (form === 0) return cell(p, v);
  const s = v.sub;
  // 2단계: 뿔도 다리도 없는 기본 바다뱀, 3단계: 형상이 보이는 용, 4단계: 꺾이고 눈과 뼈 가시가 돋은 괴물 용
  if (form === 1) return serpent(p, v, { len: 4, w: 0.42, fin: 0.16 + s * 0.05, finStep: 3, finHue: -28, tuft: 0.7, head: 0.86, horns: 0, legs: 0 });
  if (form === 2) return serpent(p, v, { len: 6, w: 0.46, fin: 0.34 + s * 0.05, finStep: 2, finHue: -36, tuft: 1.2, head: 1, horns: 1 + (s > 0), mane: true, whisker: true, legs: 2 + (s > 1 ? 2 : 0), wings: 0.8 + s * 0.22 });
  if (form === 3) return serpent(p, v, { len: 7, w: 0.46, fin: 0.42, finStep: 2, finHue: 130, tuft: 1.4, head: 1.05, horns: 3, mane: true, whisker: true, legs: 2, wings: 1.15 + s * 0.2, twisted: true });
  const { c } = p;
  const g = c.createRadialGradient(0, 0, 0.2, 0, 0, 3);
  g.addColorStop(0, hsl(v.hue, 100, 70, 0.5)); g.addColorStop(1, 'transparent');
  p.fill(circle(0, 0, 3), g);
  serpent(p, v, { len: 9, w: 0.5, fin: 0.55, finStep: 1, finHue: 150, tuft: 2, head: 1.18, horns: 3, mane: true, whisker: true, legs: 4, wings: 1.6, light: true, gems: true });
  const bx = cos(v.ang + PI) * 0.5;
  const by = sin(v.ang + PI) * 0.5;
  for (let i = 0; i < 2; i++) p.line(oval(bx, by, 1.45 + i * 0.3, 0.5 + i * 0.12, v.ang + PI / 2 + v.t * (i ? -0.2 : 0.2)), { color: hsl(v.hue + i * 20, 100, 84, 0.75), w: 0.05 });
  for (let i = 0; i < 10; i++) { const a = v.t * 0.7 + i * 0.63; p.dot(bx + cos(a) * 1.9, by + sin(a) * 1.9, 0.05 + 0.03 * sin(v.t * 5 + i), '#fff', 0); }
}
