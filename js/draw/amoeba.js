import { TAU } from '../util.js';
import { blobPath, curvePath, oval, circle, poly, hsl } from './pen.js';
import { monsterFish } from './monsterFish.js';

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
  // 바다와 하수구에서는 괴물 물고기, 사람 사는 곳에서는 다리로 걷는 괴물 물고기
  if (form === 1) {
    return monsterFish(p, v, { spikes: 4 + v.sub, spikeLen: 0.3 + v.sub * 0.06, teeth: 4 + (v.sub > 1), dots: 4 + v.sub, plates: 0, legs: 0, lure: v.sub > 1, extraEyes: [] });
  }
  if (form === 2) {
    return monsterFish(p, v, { spikes: 7 + v.sub, spikeLen: 0.45 + v.sub * 0.1, teeth: 5 + (v.sub > 1), dots: 7, plates: 2 + v.sub, legs: 2 + (v.sub > 0 ? 2 : 0), lure: true, extraEyes: [[0.36, -0.52, 0.07], [0.18, -0.6, 0.055], ...(v.sub > 1 ? [[0.0, -0.66, 0.045]] : [])] });
  }
  if (form === 3) return allMouth(p, v);
  return livingHole(p, v);
}
