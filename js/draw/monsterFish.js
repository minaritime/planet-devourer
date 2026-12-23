import { TAU } from '../util.js';
import { blobPath, poly, hsl } from './pen.js';
import { turnAround, stretchAround, mouthInside, teethAlong } from './jaws.js';

const { sin, cos, max } = Math;

/** 입꼬리(경첩). 입이 머리 뒤까지 찢어져 있어 크게 벌어진다 */
const HINGE = [-0.3, 0.12];

/** 꼬리 쪽일수록 크게 흔들린다 */
const swayOf = (v) => (x, y) => [x, y + sin(v.t * 5 - x * 1.2) * 0.13 * max(0, -x - 0.5)];

/** 빛나는 세로 동공 눈 */
function monsterEye(p, x, y, r, hue) {
  p.fill((c) => c.arc(x, y, r * 1.3, 0, TAU), hsl(hue, 60, 10));
  const g = p.c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, 'hsl(58 100% 78%)');
  g.addColorStop(0.6, 'hsl(42 100% 55%)');
  g.addColorStop(1, 'hsl(18 100% 40%)');
  p.fill((c) => c.arc(x, y, r, 0, TAU), g, 0.25);
  p.fill((c) => c.ellipse(x + r * 0.12, y, r * 0.2, r * 0.82, 0, 0, TAU), '#060208');
  p.dot(x - r * 0.35, y - r * 0.38, r * 0.18, 'rgba(255,255,255,.9)', 0);
}

/** 찢어진 꼬리지느러미 */
function tailFin(p, v, sway) {
  const [rx, ry] = sway(-1.75, 0);
  const flap = sin(v.t * 5) * 0.12;
  const pts = [[rx + 0.15, ry - 0.12], [rx - 0.75, ry - 0.82 + flap], [rx - 0.62, ry - 0.5], [rx - 0.9, ry - 0.42 + flap], [rx - 0.48, ry], [rx - 0.9, ry + 0.4 + flap], [rx - 0.6, ry + 0.48], [rx - 0.72, ry + 0.8 + flap], [rx + 0.15, ry + 0.12]];
  p.body(poly(...pts), { x: rx - 0.4, y: ry, r: 0.8, h: v.hue + 30, w: 0.045 });
  for (const [x, y] of [pts[1], pts[3], pts[5], pts[7]]) p.line((c) => { c.moveTo(rx + 0.05, ry); c.lineTo(x, y); }, { color: hsl(v.hue + 30, 100, 82, 0.4), w: 0.02, glow: 0 });
}

/** 등의 가시 지느러미: 가시 사이에 막이 있다 */
function dorsalFin(p, v, o, sway) {
  const base = [];
  const tips = [];
  for (let i = 0; i < o.spikes; i++) {
    const u = i / max(1, o.spikes - 1);
    const x = 0.35 - u * 1.45;
    const y = -0.98 + u * u * 0.75 + (x > -0.2 ? (x + 0.2) * 0.25 : 0);
    const len = o.spikeLen * (1 - u * 0.45) * (1 + 0.25 * sin(i * 2.3));
    base.push(sway(x, y + 0.08));
    tips.push(sway(x - 0.12, y - len + sin(v.t * 3 + i) * 0.03));
  }
  p.body(poly(...base, ...tips.slice().reverse()), { x: -0.4, y: -1.1, r: 0.8, h: v.hue + 30, w: 0.035 });
  tips.forEach(([x, y], i) => p.line((c) => { c.moveTo(...base[i]); c.lineTo(x, y - 0.06); }, { color: hsl(v.hue + 30, 100, 85, 0.8), w: 0.035, glow: 0 }));
}

/** 발바닥 높이(몸 반지름 기준). walk.js 의 서 있는 높이(0.9)와 맞춘다 */
const FOOT_Y = 0.9;

/** 땅을 짚는 굵은 지느러미 다리와 발톱 */
function legs(p, v, n) {
  for (let i = 0; i < n; i++) {
    const x0 = 0.25 - (i / max(1, n - 1)) * 1.15;
    const step = sin(v.t * 6 + i * 2.1);
    // 서 있을 때 몸 중심이 땅에서 FOOT_Y 위에 오므로 발바닥을 거기에 맞춘다
    const lift = max(0, step) * 0.06;
    const knee = [x0 - 0.08 + step * 0.06, 0.72];
    const foot = [x0 + step * 0.14, FOOT_Y - 0.04 - lift];
    p.body((c) => blobPath(c, [[x0 - 0.17, 0.42], [knee[0] - 0.13, knee[1]], [foot[0] - 0.1, foot[1]], [foot[0] + 0.15, foot[1]], [knee[0] + 0.12, knee[1] - 0.05], [x0 + 0.17, 0.42]]), { x: x0, y: 0.7, r: 0.45, h: v.hue + 10, w: 0.04 });
    for (const d of [-0.1, 0.02, 0.14]) p.fill(poly([foot[0] + d - 0.04, foot[1] - 0.02], [foot[0] + d + 0.1, foot[1] + 0.1], [foot[0] + d + 0.03, foot[1] - 0.04]), 'hsl(45 50% 90%)');
  }
}

/**
 * 괴물 물고기. 길쭉한 몸과 혹등, 머리 뒤까지 찢어진 입, 다물어도 삐져나오는 송곳니, 빛나는 세로 동공 눈.
 * 머리, 몸, 아래턱은 한 윤곽선이고 아래턱만 입꼬리를 중심으로 돈다.
 */
export function monsterFish(p, v, o) {
  const open = 0.1 + v.mouth * 0.6 + v.act * 0.3;
  const sway = swayOf(v);
  tailFin(p, v, sway);
  dorsalFin(p, v, o, sway);
  // 배지느러미와 뒷지느러미
  p.body(poly(sway(-0.85, 0.5), sway(-1.15, 0.85), sway(-1.35, 0.42)), { x: -1.1, y: 0.6, r: 0.4, h: v.hue + 30, w: 0.035 });
  if (o.legs) legs(p, v, o.legs);

  const snout = [1.25, -open * 0.1];
  const up = [HINGE, [0.5, 0.1], snout];
  const jawA = open * 0.55;
  const turn = turnAround(HINGE, jawA);
  const skin = stretchAround(HINGE, jawA, -0.7, 0.1);
  // 아래턱이 앞으로 나온 주걱턱
  const low = [HINGE, [0.5, 0.24], [1.34, 0.1]].map(turn);
  const chin = [[1.42, 0.3], [1.1, 0.5]].map(turn);
  const throat = [[0.4, 0.66], [-0.35, 0.74]].map(skin);
  mouthInside(p, up, low, v.hue);

  p.body((c) => {
    c.moveTo(...HINGE); c.quadraticCurveTo(...up[1], ...snout);
    c.quadraticCurveTo(1.28, -0.36 - open * 0.06, 0.85, -0.64);
    c.quadraticCurveTo(0.35, -1.02, -0.35, -0.94);
    c.quadraticCurveTo(...sway(-1.1, -0.78), ...sway(-1.55, -0.24));
    c.quadraticCurveTo(...sway(-1.66, -0.16), ...sway(-1.82, -0.15));
    c.lineTo(...sway(-1.82, 0.15));
    c.quadraticCurveTo(...sway(-1.5, 0.22), ...sway(-1.0, 0.56));
    c.quadraticCurveTo(-0.65, 0.8, ...throat[1]);
    c.quadraticCurveTo(...throat[0], ...chin[1]);
    c.quadraticCurveTo(...chin[0], ...low[2]);
    c.quadraticCurveTo(...low[1], ...HINGE);
    c.closePath();
  }, { x: -0.1, y: -0.1, r: 1.5, w: 0.06 });

  // 밝은 배, 비늘, 옆줄, 배를 따라 빛나는 점
  p.fill((c) => c.ellipse(-0.75, 0.42, 0.75, 0.2, -0.12, 0, TAU), hsl(v.hue + 20, 90, 80, 0.18));
  for (let i = 0; i < 12; i++) {
    const [x, y] = sway(-0.55 - (i % 6) * 0.2 - (i > 5 ? 0.1 : 0), -0.5 + (i > 5 ? 0.22 : 0) + (i % 6) * 0.06);
    p.line((c) => c.arc(x, y, 0.09, 0.3, Math.PI - 0.3), { color: hsl(v.hue, 100, 82, 0.25), w: 0.022, glow: 0 });
  }
  p.line((c) => { c.moveTo(-0.62, -0.08); c.quadraticCurveTo(...sway(-1.1, -0.1), ...sway(-1.65, 0)); }, { color: hsl(v.hue + 60, 100, 80, 0.45), w: 0.025, glow: 0 });
  for (let i = 0; i < o.dots; i++) {
    const [x, y] = sway(0.1 - i * 0.24, 0.55 - i * 0.03 + (i > 3 ? -0.08 * (i - 3) : 0));
    p.dot(x, y, 0.045, hsl(v.hue + 60, 100, 78), 0.3);
  }
  // 아가미 틈
  for (let i = 0; i < 3; i++) {
    const x = -0.45 - i * 0.12;
    p.line((c) => { c.moveTo(x + 0.08, -0.42); c.quadraticCurveTo(x - 0.1, 0.02, x + 0.06, 0.42); }, { color: hsl(v.hue, 70, 22, 0.8), w: 0.035, glow: 0 });
  }
  // 머리의 뼈판
  for (let i = 0; i < o.plates; i++) p.line((c) => c.arc(0.55 - i * 0.28, -0.62 + i * 0.04, 0.16, 3.5, 5.6), { color: hsl(v.hue, 80, 85, 0.35), w: 0.03, glow: 0 });

  // 이빨: 뿌리는 제 턱 속에 숨고, 긴 송곳니는 다물어도 반대쪽 턱 밖으로 삐져나온다
  teethAlong(p, low, { n: o.teeth - 1, from: 0.4, size: 0.15, fangs: [o.teeth - 2], fangScale: 2.3, side: -1, shift: 0.5 });
  teethAlong(p, up, { n: o.teeth, from: 0.4, size: 0.16, fangs: [o.teeth - 2], fangScale: 2.5, side: 1 });
  p.dot(1.14, -0.22 - open * 0.08, 0.035, hsl(v.hue, 70, 18), 0);

  // 가슴지느러미(몸 위에 얹힌다)
  const fin = sin(v.t * 4) * 0.08;
  const root = [-0.52, 0.3];
  const edge = [[-0.9, 0.08 + fin], [-1.12, 0.24 + fin], [-1.16, 0.44 + fin], [-1.02, 0.6 + fin]];
  p.body((c) => {
    c.moveTo(root[0], root[1] - 0.07);
    c.lineTo(...edge[0]);
    for (let i = 1; i < edge.length; i++) c.quadraticCurveTo((edge[i - 1][0] + edge[i][0]) / 2 + 0.06, (edge[i - 1][1] + edge[i][1]) / 2, ...edge[i]);
    c.lineTo(root[0], root[1] + 0.07);
    c.closePath();
  }, { x: -0.8, y: 0.34, r: 0.45, h: v.hue + 30, w: 0.035 });
  for (const e of edge) p.line((c) => { c.moveTo(...root); c.lineTo(...e); }, { color: hsl(v.hue + 30, 100, 85, 0.45), w: 0.02, glow: 0 });

  v.bits.forEach((b, i) => p.dot(-0.5 + sin(i * 2.4 + v.t) * 0.3, 0.15 + cos(i * 1.7 + v.t) * 0.15, 0.09 * b.life, hsl(b.hue, 90, 66, 0.8 * b.life), 0));

  const ey = -0.34 - open * 0.06;
  monsterEye(p, 0.62, ey, 0.15, v.hue);
  for (const [x, y, r] of o.extraEyes) monsterEye(p, x, y - open * 0.05, r, v.hue);
  if (o.lure) {
    const bob = sin(v.t * 3) * 0.06;
    p.line((c) => { c.moveTo(0.55, -0.85); c.bezierCurveTo(0.7, -1.55, 1.45, -1.6, 1.6, -1.05 + bob); }, { w: 0.045 });
    p.dot(1.6, -1.0 + bob, 0.12, hsl(v.hue + 60, 100, 80), 0.4);
  }
}
