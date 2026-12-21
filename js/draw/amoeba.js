import { TAU } from '../util.js';
import { blobPath, curvePath, ribbon, oval, circle, poly, hsl } from './pen.js';

const { sin, cos, exp, PI } = Math;

/** 삼킨 먹이가 몸속에 잠깐 비친다 */
function swallowed(p, v, spread) {
  v.bits.forEach((b, i) => {
    const a = i * 2.4 + v.t * 0.7;
    const d = spread * (0.35 + 0.25 * sin(i * 1.7 + v.t));
    p.dot(cos(a) * d - 0.1, sin(a) * d, 0.1 * b.life, hsl(b.hue, 90, 66, 0.85 * b.life), 0);
  });
}

function drop(p, v) {
  const n = 40;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const near = Math.min(a, TAU - a);
    let r = 1 + 0.08 * sin(3 * a + v.t * 1.7) + 0.06 * sin(5 * a - v.t * 2.3) + 0.03 * sin(8 * a + v.t * 3.1);
    r += (0.12 + 0.2 * v.grow) * Math.max(0, sin(4 * a + v.t * 0.8)) ** 4;
    r -= v.mouth * 0.62 * exp(-((near / 0.42) ** 2));
    pts.push([cos(a) * r * (1 + v.speed * 0.1), sin(a) * r * (1 - v.speed * 0.08)]);
  }
  p.body((c) => blobPath(c, pts), { r: 1.1, w: 0.07 });
  p.line((c) => c.arc(0, 0, 0.82, 3.5, 4.6), { color: 'rgba(255,255,255,.5)', w: 0.05, glow: 0 });
  swallowed(p, v, 0.9);
  const nx = -0.32 + sin(v.t * 0.9) * 0.06;
  p.body(circle(nx, 0.12, 0.34), { x: nx, y: 0.12, r: 0.34, h: v.hue + 60, w: 0.04 });
  p.dot(nx + 0.04, 0.1, 0.12, hsl(v.hue + 60, 100, 82), 0.2);
  const eyes = v.grow > 0.55 ? [[0.42, -0.3, 0.2], [0.12, -0.56, 0.12]] : [[0.4, -0.26, 0.21]];
  for (const [x, y, r] of eyes) p.eye(x, y, r);
}

/** 큰 입을 가진 몸. 바다에서는 물고기, 도시에서는 괴수가 된다 */
function maw(p, v, o) {
  const open = 0.16 + v.mouth * 0.62 + v.act * 0.3;
  const wag = sin(v.t * 5);
  if (o.legs) {
    for (let i = 0; i < o.legs; i++) {
      const x0 = 0.4 - (i / (o.legs - 1)) * 1.25;
      const pts = [];
      for (let j = 0; j <= 6; j++) {
        const u = j / 6;
        pts.push([x0 - u * 0.35 + sin(v.t * 4 + i * 1.3 + u * 3) * 0.2 * u, 0.6 + u * (0.95 + 0.15 * sin(i * 2))]);
      }
      p.body((c) => blobPath(c, ribbon(pts, (u) => 0.17 * (1 - u) + 0.03)), { y: 1, r: 0.8, w: 0.04 });
    }
  }
  const tail = [];
  for (let j = 0; j <= 8; j++) { const u = j / 8; tail.push([-0.6 - u * o.tail, sin(v.t * 5 - u * 3) * 0.28 * u]); }
  const [tx, ty] = tail[8];
  p.body(poly([tx + 0.2, ty], [tx - 0.5, ty - 0.52 + wag * 0.1], [tx - 0.25, ty], [tx - 0.5, ty + 0.52 + wag * 0.1]), { x: tx, y: ty, r: 0.6, h: v.hue + 30, w: 0.045 });
  p.body((c) => blobPath(c, ribbon(tail, (u) => 0.58 * (1 - u) + 0.07)), { x: -1, r: 1 });
  for (let i = 0; i < o.spikes; i++) {
    const a = -PI * 0.42 - (i / Math.max(1, o.spikes - 1)) * PI * 0.5;
    const len = o.spikeLen * (1 + 0.3 * sin(i * 1.9));
    p.body(poly([cos(a - 0.1) * 0.92, sin(a - 0.1) * 0.86], [cos(a - 0.12) * (1 + len), sin(a - 0.12) * (0.95 + len)], [cos(a + 0.12) * 0.92, sin(a + 0.12) * 0.86]), { x: cos(a), y: sin(a), r: 0.4, h: v.hue + 30, w: 0.04 });
  }
  const upper = [[1.12, -0.18 - open], [0.72, -0.62 - open * 0.55], [0, -1], [-0.7, -0.78], [-1, 0], [-0.7, 0.74], [0, 0.98], [0.7, 0.72 + open * 0.5], [1.1, 0.3 + open], [0.5, 0.34 + open * 0.35], [0.02, 0.05], [0.5, -0.16 - open * 0.35]];
  p.fill((c) => blobPath(c, [[0.95, -0.3 - open * 0.6], [0.1, -0.35], [-0.15, 0.05], [0.1, 0.45], [0.95, 0.4 + open * 0.6]]), 'hsl(340 80% 10%)');
  p.fill(circle(0.12, 0.05, 0.22), hsl(v.hue, 100, 62, 0.25 + v.mouth * 0.4));
  p.body((c) => blobPath(c, upper), { r: 1.15, w: 0.065 });
  for (let i = 0; i < o.teeth; i++) {
    const u = (i + 0.5) / o.teeth;
    const x = 0.24 + u * 0.72;
    const yu = -0.12 - u * (0.1 + open * 0.82);
    const yl = 0.18 + u * (0.12 + open * 0.82);
    const k = 0.15 + 0.07 * (i % 2);
    p.fill(poly([x - 0.06, yu], [x + 0.06, yu - 0.02], [x + 0.01, yu + k]), '#fff');
    p.fill(poly([x - 0.06, yl], [x + 0.06, yl + 0.02], [x + 0.01, yl - k]), '#fff');
  }
  swallowed(p, v, 0.55);
  p.fill(circle(-0.4, 0.3, 0.2 + 0.03 * sin(v.t * 3)), hsl(v.hue + 60, 100, 70, 0.55));
  for (let i = 0; i < o.dots; i++) p.dot(-0.72 + i * 0.2, -0.36 + 0.12 * sin(i * 1.4), 0.05, hsl(v.hue, 100, 80), 0);
  for (const [x, y, r] of o.eyes) p.eye(x, y - open * 0.3, r);
}

function allMouth(p, v) {
  const n = 48;
  const pulse = 1 + 0.03 * sin(v.t * 3);
  for (let i = 0; i < 16 + v.sub * 6; i++) {
    const a = (i / (16 + v.sub * 6)) * TAU + v.t * 0.12;
    const pts = [];
    for (let j = 0; j <= 6; j++) { const u = j / 6; const b = a + sin(v.t * 2.4 + i * 1.7 + u * 3) * 0.22 * u; pts.push([cos(b) * (0.9 + u * (0.55 + 0.2 * v.grow)), sin(b) * (0.9 + u * (0.55 + 0.2 * v.grow))]); }
    p.line((c) => curvePath(c, pts), { w: 0.1, color: hsl(v.hue, 80, 45) });
    p.dot(pts[6][0], pts[6][1], 0.06, hsl(v.hue + 40, 100, 78), 0);
  }
  const rim = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; const r = pulse * (1.02 + 0.05 * sin(9 * a + v.t * 1.4)); rim.push([cos(a) * r, sin(a) * r]); }
  p.body((c) => blobPath(c, rim), { r: 1.15, w: 0.06 });
  const open = 0.68 + v.mouth * 0.1 + v.act * 0.12;
  const g = p.c.createRadialGradient(0, 0, 0, 0, 0, open);
  g.addColorStop(0, hsl(v.hue, 100, 82)); g.addColorStop(0.16, hsl(v.hue + 20, 100, 45)); g.addColorStop(0.5, 'hsl(330 90% 14%)'); g.addColorStop(1, '#050006');
  p.fill(circle(0, 0, open), g);
  [[open, 20, 0.2, 0.5], [open * 0.74, 15, 0.16, -0.8], [open * 0.48, 11, 0.12, 1.2]].forEach(([r, k, len, spin]) => {
    for (let i = 0; i < k; i++) {
      const a = (i / k) * TAU + v.t * spin * 0.4;
      const w = (PI / k) * 0.62;
      p.fill(poly([cos(a - w) * r, sin(a - w) * r], [cos(a) * (r - len), sin(a) * (r - len)], [cos(a + w) * r, sin(a + w) * r]), 'hsl(45 60% 94%)');
    }
  });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2; p.eye(cos(a) * 0.87, sin(a) * 0.87, 0.1 + 0.03 * (i % 2), 0.2); }
  swallowed(p, v, 0.3);
}

function livingHole(p, v) {
  const { c } = p;
  const halo = c.createRadialGradient(0, 0, 0.6, 0, 0, 2.7);
  halo.addColorStop(0, hsl(v.hue, 100, 60, 0.55)); halo.addColorStop(0.4, hsl(v.hue + 60, 100, 50, 0.16)); halo.addColorStop(1, 'transparent');
  p.fill(circle(0, 0, 2.7), halo);
  const disk = (from, to) => {
    for (let i = 0; i < 8; i++) {
      const r = 1.2 + i * 0.17;
      p.line((x) => x.ellipse(0, 0, r, r * 0.3, -0.24 + sin(v.t * 0.5) * 0.05, from, to), { color: hsl(v.hue + i * 14, 100, 80 - i * 6, 0.85 - i * 0.09), w: 0.1, glow: i < 3 ? 0.1 : 0 });
    }
  };
  disk(PI, TAU);
  p.fill(circle(0, 0, 1), '#000');
  p.line(circle(0, 0, 1.03), { color: hsl(v.hue, 100, 86), w: 0.05 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU - v.t * 0.5;
    const r = 0.94 - v.mouth * 0.08;
    p.fill(poly([cos(a - 0.1) * r, sin(a - 0.1) * r], [cos(a) * (r - 0.26), sin(a) * (r - 0.26)], [cos(a + 0.1) * r, sin(a + 0.1) * r]), hsl(v.hue, 70, 88, 0.55));
  }
  p.fill(oval(0, -0.05, 0.44, 0.2 + 0.03 * sin(v.t * 2)), hsl(v.hue, 100, 72));
  p.fill(oval(0.06, -0.05, 0.08, 0.2), '#000');
  disk(0, PI);
  for (let i = 0; i < 14; i++) { const a = i * 0.45 + v.t * (1.5 - i * 0.05); const r = 1.3 + (i % 7) * 0.17; const x = cos(a) * r; const y = sin(a) * r * 0.3 - x * 0.24; if (sin(a) > 0) p.dot(x, y, 0.045, '#fff', 0); }
}

export function drawAmoeba(p, v, form) {
  if (form === 0) return drop(p, v);
  if (form === 1) {
    return maw(p, v, { tail: 1 + v.sub * 0.2, spikes: 2 + v.sub * 2, spikeLen: 0.28, teeth: 5 + v.sub, dots: 5, legs: v.sub ? 3 : 0, eyes: v.sub ? [[0.34, -0.55, 0.19], [0.02, -0.7, 0.12]] : [[0.34, -0.52, 0.2]] });
  }
  if (form === 2) {
    return maw(p, v, { tail: 1.3, spikes: 5 + v.sub * 2, spikeLen: 0.42 + v.sub * 0.12, teeth: 7 + v.sub, dots: 6, legs: 4 + v.sub, eyes: [[0.4, -0.52, 0.17], [0.1, -0.68, 0.13], [-0.18, -0.72, 0.1], ...(v.sub > 1 ? [[-0.42, -0.62, 0.08]] : [])] });
  }
  if (form === 3) return allMouth(p, v);
  return livingHole(p, v);
}
