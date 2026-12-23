import { TAU, lerp } from '../util.js';
import { blobPath, poly, hsl } from './pen.js';
import { turnAround, stretchAround, mouthInside, teethAlong } from './jaws.js';

const { sin, cos, max } = Math;

/** 입꼬리(경첩). 입이 머리 뒤까지 찢어져 있어 크게 벌어진다 */
const HINGE = [-0.3, 0.12];
/** 발바닥 높이(몸 반지름 기준). walk.js 의 서 있는 높이(0.9)와 맞춘다 */
export const FOOT_Y = 0.9;
export const BONE = 'hsl(40 35% 88%)';

/**
 * 몸의 모든 점을 지나게 하는 휨. 꼬리 쪽일수록 크게 흔들리고, 모양(o.shape)에 따라 더 휜다.
 * small: 몸이 짧고 통통한 작은 물고기.
 */
function bendOf(v, shape) {
  const sway = (x, y) => [x, y + sin(v.t * 5 - x * 1.2) * 0.13 * max(0, -x - 0.5)];
  if (shape === 'small') return (x, y) => { const [sx, sy] = sway(x, y); return [sx < -0.3 ? -0.3 + (sx + 0.3) * 0.68 : sx, sy * 0.92]; };
  return sway;
}

/** 빛나는 세로 동공 눈(괴물이 된 모습에 쓴다) */
export function monsterEye(p, [x, y], r, hue) {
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
function tailFin(p, v, at, k) {
  const [rx, ry] = at(-1.75, 0);
  const flap = sin(v.t * 5) * 0.12;
  const pts = [[0.15, -0.12], [-0.75, -0.82 + flap], [-0.62, -0.5], [-0.9, -0.42 + flap], [-0.48, 0], [-0.9, 0.4 + flap], [-0.6, 0.48], [-0.72, 0.8 + flap], [0.15, 0.12]].map(([x, y]) => [rx + x * k, ry + y * k]);
  p.body(poly(...pts), { x: rx - 0.4, y: ry, r: 0.8, h: v.hue + 30, w: 0.045 });
  for (const [x, y] of [pts[1], pts[3], pts[5], pts[7]]) p.line((c) => { c.moveTo(rx + 0.05, ry); c.lineTo(x, y); }, { color: hsl(v.hue + 30, 100, 82, 0.4), w: 0.02, glow: 0 });
}

/** 등의 가시 지느러미: 가시 사이에 막이 있다 */
function dorsalFin(p, v, o, at) {
  const base = [];
  const tips = [];
  for (let i = 0; i < o.spikes; i++) {
    const u = i / max(1, o.spikes - 1);
    const x = 0.35 - u * 1.45;
    const y = -0.98 + u * u * 0.75 + (x > -0.2 ? (x + 0.2) * 0.25 : 0);
    const wild = 1 + 0.25 * sin(i * 2.3);
    const len = o.spikeLen * (1 - u * 0.45) * wild;
    base.push(at(x, y + 0.08));
    tips.push(at(x - 0.12, y - len + sin(v.t * 3 + i) * 0.03));
  }
  p.body(poly(...base, ...tips.slice().reverse()), { x: -0.4, y: -1.1, r: 0.8, h: v.hue + 30, w: 0.035 });
  tips.forEach(([x, y], i) => p.line((c) => { c.moveTo(...base[i]); c.lineTo(x, y - 0.06); }, { color: hsl(v.hue + 30, 100, 85, 0.8), w: 0.035, glow: 0 }));
}

/** 땅을 짚는 굵은 지느러미 다리와 발톱. 발바닥은 늘 FOOT_Y 에 닿는다 */
function legs(p, v, n) {
  for (let i = 0; i < n; i++) {
    const x0 = 0.25 - (i / max(1, n - 1)) * 1.15;
    // 공중이나 물속(v.air 1)에서는 땅을 딛지 않고 배 쪽으로 접어 천천히 젓는다
    const a = v.air ?? 0;
    const step = sin(v.t * lerp(6, 2.5, a) + i * 2.1);
    const lift = max(0, step) * 0.06 * (1 - a);
    const knee = [x0 - 0.08 + step * 0.06 - a * 0.12, lerp(0.72, 0.62, a)];
    const foot = [lerp(x0 + step * 0.14, x0 - 0.42 + step * 0.05, a), lerp(FOOT_Y - 0.04 - lift, 0.68, a)];
    p.body((c) => blobPath(c, [[x0 - 0.17, 0.42], [knee[0] - 0.13, knee[1]], [foot[0] - 0.1, foot[1]], [foot[0] + 0.15, foot[1]], [knee[0] + 0.12, knee[1] - 0.05], [x0 + 0.17, 0.42]]), { x: x0, y: 0.7, r: 0.45, h: v.hue + 10, w: 0.04 });
    for (const d of [-0.1, 0.02, 0.14]) p.fill(poly([foot[0] + d - 0.04, foot[1] - 0.02], [foot[0] + d + 0.1, foot[1] + 0.1], [foot[0] + d + 0.03, foot[1] - 0.04]), 'hsl(45 50% 90%)');
  }
}

/** 몸 무늬: 밝은 배, 비늘, 옆줄, 발광점, 아가미, 머리 뼈판 */
function markings(p, v, o, at) {
  if (o.basic) {
    p.line((c) => { c.moveTo(...at(-0.37, -0.36)); c.quadraticCurveTo(...at(-0.55, 0.02), ...at(-0.39, 0.36)); }, { color: hsl(v.hue, 70, 22, 0.8), w: 0.035, glow: 0 });
    return;
  }
  const [bx, by] = at(-0.75, 0.42);
  p.fill((c) => c.ellipse(bx, by, 0.75, 0.2, -0.12, 0, TAU), hsl(v.hue + 20, 90, 80, 0.18));
  for (let i = 0; i < 12; i++) {
    const [x, y] = at(-0.55 - (i % 6) * 0.2 - (i > 5 ? 0.1 : 0), -0.5 + (i > 5 ? 0.22 : 0) + (i % 6) * 0.06);
    p.line((c) => c.arc(x, y, 0.09, 0.3, Math.PI - 0.3), { color: hsl(v.hue, 100, 82, 0.25), w: 0.022, glow: 0 });
  }
  p.line((c) => { c.moveTo(...at(-0.62, -0.08)); c.quadraticCurveTo(...at(-1.1, -0.1), ...at(-1.65, 0)); }, { color: hsl(v.hue + 60, 100, 80, 0.45), w: 0.025, glow: 0 });
  for (let i = 0; i < o.dots; i++) p.dot(...at(0.1 - i * 0.24, 0.55 - i * 0.03 + (i > 3 ? -0.08 * (i - 3) : 0)), 0.045, hsl(v.hue + 60, 100, 78), 0.3);
  for (let i = 0; i < 3; i++) {
    const x = -0.45 - i * 0.12;
    p.line((c) => { c.moveTo(...at(x + 0.08, -0.42)); c.quadraticCurveTo(...at(x - 0.1, 0.02), ...at(x + 0.06, 0.42)); }, { color: hsl(v.hue, 70, 22, 0.8), w: 0.035, glow: 0 });
  }
  for (let i = 0; i < o.plates; i++) {
    const [x, y] = at(0.55 - i * 0.28, -0.62 + i * 0.04);
    p.line((c) => c.arc(x, y, 0.16, 3.5, 5.6), { color: hsl(v.hue, 80, 85, 0.35), w: 0.03, glow: 0 });
  }
}

/**
 * 물고기 주인공. 머리, 몸, 아래턱은 한 윤곽선이고 아래턱만 입꼬리를 중심으로 돈다.
 * 머리 뒤까지 찢어진 입, 빛나는 세로 동공 눈. o.shape 로 작은 물고기와 괴물 물고기를 그린다.
 */
export function monsterFish(p, v, o) {
  const open = 0.1 + v.mouth * 0.6 + v.act * 0.3;
  const at = bendOf(v, o.shape);
  tailFin(p, v, at, o.shape === 'small' ? 0.75 : 1);
  dorsalFin(p, v, o, at);
  p.body(poly(at(-0.85, 0.5), at(-1.15, 0.85), at(-1.35, 0.42)), { x: -1.1, y: 0.6, r: 0.4, h: v.hue + 30, w: 0.035 });
  if (o.legs) legs(p, v, o.legs);

  const jawA = open * 0.55;
  const turn = turnAround(HINGE, jawA);
  const skin = stretchAround(HINGE, jawA, -0.7, 0.1);
  const snout = at(1.25, -open * 0.1);
  const up = [at(...HINGE), at(0.5, 0.1), snout];
  // 아래턱이 앞으로 나온 주걱턱
  const low = [HINGE, [0.5, 0.24], [1.34, 0.1]].map(turn).map(([x, y]) => at(x, y));
  const chin = [[1.42, 0.3], [1.1, 0.5]].map(turn).map(([x, y]) => at(x, y));
  const throat = [[0.4, 0.66], [-0.35, 0.74]].map(skin).map(([x, y]) => at(x, y));
  mouthInside(p, up, low, v.hue);

  p.body((c) => {
    c.moveTo(...up[0]); c.quadraticCurveTo(...up[1], ...snout);
    c.quadraticCurveTo(...at(1.28, -0.36 - open * 0.06), ...at(0.85, -0.64));
    c.quadraticCurveTo(...at(0.35, -1.02), ...at(-0.35, -0.94));
    c.quadraticCurveTo(...at(-1.1, -0.78), ...at(-1.55, -0.24));
    c.quadraticCurveTo(...at(-1.66, -0.16), ...at(-1.82, -0.15));
    c.lineTo(...at(-1.82, 0.15));
    c.quadraticCurveTo(...at(-1.5, 0.22), ...at(-1.0, 0.56));
    c.quadraticCurveTo(...at(-0.65, 0.8), ...throat[1]);
    c.quadraticCurveTo(...throat[0], ...chin[1]);
    c.quadraticCurveTo(...chin[0], ...low[2]);
    c.quadraticCurveTo(...low[1], ...up[0]);
    c.closePath();
  }, { x: -0.1, y: -0.1, r: 1.5, w: 0.06 });

  markings(p, v, o, at);

  // 이빨: 뿌리는 제 턱 속에 숨고, 송곳니는 다물어도 반대쪽 턱 밖으로 삐져나온다
  teethAlong(p, low, { n: o.teeth - 1, from: 0.4, size: o.tooth * 0.94, fangs: [o.teeth - 2], fangScale: o.fang * 0.92, side: -1, shift: 0.5 });
  teethAlong(p, up, { n: o.teeth, from: 0.4, size: o.tooth, fangs: [o.teeth - 2], fangScale: o.fang, side: 1 });
  p.dot(...at(1.14, -0.22 - open * 0.08), 0.035, hsl(v.hue, 70, 18), 0);

  // 가슴지느러미(몸 위에 얹힌다)
  const fin = sin(v.t * 4) * 0.08;
  const root = at(-0.52, 0.3);
  const edge = [[-0.38, -0.22], [-0.6, -0.06], [-0.64, 0.14], [-0.5, 0.3]].map(([x, y]) => [root[0] + x, root[1] + y + fin]);
  p.body((c) => {
    c.moveTo(root[0], root[1] - 0.07);
    c.lineTo(...edge[0]);
    for (let i = 1; i < edge.length; i++) c.quadraticCurveTo((edge[i - 1][0] + edge[i][0]) / 2 + 0.06, (edge[i - 1][1] + edge[i][1]) / 2, ...edge[i]);
    c.lineTo(root[0], root[1] + 0.07);
    c.closePath();
  }, { x: root[0] - 0.28, y: root[1] + 0.04, r: 0.45, h: v.hue + 30, w: 0.035 });
  for (const e of edge) p.line((c) => { c.moveTo(...root); c.lineTo(...e); }, { color: hsl(v.hue + 30, 100, 85, 0.45), w: 0.02, glow: 0 });

  v.bits.forEach((b, i) => p.dot(...at(-0.5 + sin(i * 2.4 + v.t) * 0.3, 0.15 + cos(i * 1.7 + v.t) * 0.15), 0.09 * b.life, hsl(b.hue, 90, 66, 0.8 * b.life), 0));

  monsterEye(p, at(0.62, -0.34 - open * 0.06), o.eye, v.hue);
}
