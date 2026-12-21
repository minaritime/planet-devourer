import { TAU, hash } from '../util.js';
import { blobPath, curvePath, ribbon, circle, oval, poly, hsl } from './pen.js';

const { sin, cos, sqrt, PI } = Math;
const GOLDEN = 2.39996;

function cell(p, x, y, r, h, eye = false) {
  p.body(circle(x, y, r), { x, y, r, h, w: 0.045 });
  p.fill(circle(x - r * 0.3, y - r * 0.35, r * 0.2), 'rgba(255,255,255,.6)');
  if (eye) p.eye(x, y, r * 0.62);
  else p.dot(x + r * 0.12, y + r * 0.12, r * 0.28, hsl(h + 40, 95, 74), 0);
}

function cluster(p, v) {
  const n = 7 + Math.round(v.grow * 9);
  const spots = [];
  for (let i = 0; i < n; i++) {
    const a = i * GOLDEN + v.t * 0.25;
    const d = 0.3 * sqrt(i) * (1 + 0.05 * sin(v.t * 2 + i));
    spots.push([cos(a) * d * (1 + v.speed * 0.12), sin(a) * d * (1 - v.speed * 0.1), 0.36 + 0.06 * sin(i * 2.1)]);
  }
  const g = p.c.createRadialGradient(0, 0, 0.5, 0, 0, 1.5);
  g.addColorStop(0, hsl(v.hue, 90, 50, 0.3)); g.addColorStop(1, hsl(v.hue, 90, 50, 0));
  p.fill(circle(0, 0, 1.5), g);
  for (let i = n - 1; i > 0; i--) {
    p.line((c) => { c.moveTo(0, 0); c.lineTo(spots[i][0], spots[i][1]); }, { color: hsl(v.hue, 90, 60, 0.5), w: 0.08, glow: 0 });
    cell(p, ...spots[i], v.hue + ((i * 23) % 50) - 25);
  }
  p.c.save();
  p.c.rotate(v.ang);
  cell(p, 0.12, 0, 0.44, v.hue, true);
  p.c.restore();
}

/** 끝으로 갈수록 가늘어지는 촉수. 움직이는 반대쪽으로 끌린다 */
function arm(p, v, x, y, a, len, w, i, beads) {
  const pts = [];
  for (let j = 0; j <= 9; j++) {
    const u = j / 9;
    const b = a + sin(v.t * 2.6 + i * 1.9 + u * 4) * 0.5 * u;
    pts.push([x + cos(b) * len * u - cos(v.ang) * v.speed * u * u * 1.1, y + sin(b) * len * u - sin(v.ang) * v.speed * u * u * 0.9]);
  }
  if (w > 0.06) p.body((c) => blobPath(c, ribbon(pts, (u) => w * (1 - u * 0.85))), { x, y, r: len, w: 0.04 });
  else p.line((c) => curvePath(c, pts), { w });
  for (let j = 3; j <= 9; j += beads) p.dot(pts[j][0], pts[j][1], 0.05 + w * 0.3, hsl(v.hue + 45, 100, 78), 0);
  return pts[9];
}

function bell(p, v) {
  const s = 1 + 0.07 * sin(v.t * 4);
  const n = 9 + v.sub * 3;
  p.c.save();
  p.c.rotate(cos(v.ang) * v.speed * 0.35);
  for (let i = 0; i < n; i++) arm(p, v, -0.8 + (i / (n - 1)) * 1.6, 0.25, PI / 2 + ((i / (n - 1)) - 0.5) * -0.5, 1.5 + 0.3 * sin(i * 2) + v.grow * 0.3, i % 3 === 0 ? 0.11 : 0.05, i, 2);
  p.body((c) => {
    c.moveTo(-1.1 * s, 0.28); c.bezierCurveTo(-1.2 * s, -1.4, 1.2 * s, -1.4, 1.1 * s, 0.28);
    for (let i = 0; i < 6; i++) { const x1 = 1.1 * s - (i + 1) * (2.2 * s / 6); c.quadraticCurveTo(x1 + s * 0.18, 0.54, x1, 0.28); }
  }, { y: -0.25, r: 1.2, w: 0.06 });
  for (let i = 0; i < 10; i++) { const a = PI + 0.3 + (i / 9) * (PI - 0.6); cell(p, cos(a) * 0.78 * s, sin(a) * 0.72 * s + 0.12, 0.17, v.hue + 40 - i * 7); }
  for (let i = 0; i < 4 + v.sub * 2; i++) cell(p, -0.45 + (i % 4) * 0.3, -0.02 - Math.floor(i / 4) * 0.28 + 0.05 * sin(v.t * 3 + i), 0.14, v.hue - 20);
  p.c.restore();
  p.c.save(); p.c.translate(0, -0.18); p.c.rotate(v.ang); p.eye(0, 0, 0.3); p.c.restore();
}

function forest(p, v) {
  const n = 11 + v.sub * 3;
  for (let i = 0; i < n; i++) {
    const a = PI * 0.06 + (i / (n - 1)) * PI * 0.88;
    arm(p, v, cos(a) * 0.55, sin(a) * 0.4 + 0.1, a + sin(i) * 0.1, 1.35 + 0.35 * sin(i * 2.7) + v.sub * 0.15, 0.2, i, 3);
  }
  for (let i = 0; i < 6 + v.sub; i++) {
    const a = -PI * 0.12 - (i / (5 + v.sub)) * PI * 0.76;
    const [x, y] = arm(p, v, cos(a) * 0.6, sin(a) * 0.55, a, 0.95 + 0.25 * sin(i * 3), 0.15, i + 20, 4);
    p.c.save(); p.c.translate(x, y); p.c.rotate(v.ang); p.eye(0, 0, 0.13); p.c.restore();
  }
  p.body((c) => {
    const pts = [];
    for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; const r = 0.92 + 0.1 * sin(i * 2.6) + 0.03 * sin(v.t * 3 + i); pts.push([cos(a) * r, sin(a) * r * 0.86]); }
    blobPath(c, pts);
  }, { r: 1.05, w: 0.06 });
  for (let i = 1; i < 16; i++) { const a = i * GOLDEN; const d = 0.2 * sqrt(i); cell(p, cos(a) * d, sin(a) * d * 0.86, 0.17 + 0.05 * sin(i * 1.7), v.hue + ((i * 23) % 60) - 30, i % 5 === 0); }
  p.c.save(); p.c.rotate(v.ang); p.eye(0.05, 0, 0.36); p.c.restore();
}

function fortress(p, v) {
  const rings = 2 + v.sub;
  for (let k = rings - 1; k >= 0; k--) {
    const r = 0.92 + k * 0.4;
    const n = 6 + k * 3;
    const spin = v.t * (k % 2 ? -0.22 : 0.3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + spin;
      const w = (PI / n) * 0.84;
      const r2 = r + 0.3;
      const at = (b, q) => [cos(b) * q, sin(b) * q];
      const cx = cos(a) * (r + 0.15);
      const cy = sin(a) * (r + 0.15);
      p.body(poly(at(a - w, r), at(a - w * 0.86, r2), at(a, r2 + 0.09), at(a + w * 0.86, r2), at(a + w, r)), { x: cx, y: cy, r: 0.4, h: v.hue + k * 18, w: 0.04 });
      p.dot(cx, cy, 0.05, hsl(46, 100, 78), 0);
      if (i % 3 === 0) p.line((c) => { c.moveTo(...at(a, r2 + 0.08)); c.lineTo(...at(a, r2 + 0.32)); }, { w: 0.05 });
    }
  }
  p.body(circle(0, 0, 0.84), { r: 0.84, w: 0.05 });
  for (let i = 0; i < 14; i++) { const a = i * GOLDEN; const d = 0.36 + 0.08 * sqrt(i); cell(p, cos(a) * d, sin(a) * d, 0.13, v.hue + ((i * 31) % 70) - 35); }
  p.c.save(); p.c.rotate(v.ang); p.eye(0, 0, 0.4); p.c.restore();
  for (let i = 0; i < 5; i++) { const a = v.t * 0.9 + (i / 5) * TAU; const d = 1.45 + rings * 0.22; cell(p, cos(a) * d, sin(a) * d * 0.8, 0.13, v.hue + 40); }
}

/** 행성 하나를 통째로 감싼 그물 */
function globe(p, v) {
  const { c } = p;
  const g = c.createRadialGradient(0, 0, 0.8, 0, 0, 2.5);
  g.addColorStop(0, hsl(v.hue, 100, 60, 0.5)); g.addColorStop(1, 'transparent');
  p.fill(circle(0, 0, 2.5), g);
  const ring = (from, to) => { for (let k = 0; k < 3; k++) p.line((x) => x.ellipse(0, 0, 1.55 + k * 0.28, 0.42 + k * 0.1, 0.3, from, to), { color: hsl(v.hue + k * 30, 100, 74 - k * 8, 0.7), w: 0.06, glow: k ? 0 : 0.1 }); };
  ring(PI, TAU);
  p.body(circle(0, 0, 1), { h: v.hue - 60, w: 0.05 });
  const pts = [];
  for (let i = 0; i < 56; i++) {
    const y = 1 - (2 * (i + 0.5)) / 56;
    const r = sqrt(1 - y * y);
    const a = i * GOLDEN + v.t * 0.35;
    if (sin(a) * r > -0.1) pts.push([cos(a) * r * 1.03, y * 1.03, sin(a) * r, i]);
  }
  p.line((x) => {
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1], pts[i][2] - pts[j][2]);
      if (d < 0.52) { x.moveTo(pts[i][0], pts[i][1]); x.lineTo(pts[j][0], pts[j][1]); }
    }
  }, { color: hsl(v.hue, 100, 72, 0.7), w: 0.045 });
  for (const [x, y, z, i] of pts) cell(p, x, y, 0.07 + 0.06 * z, v.hue + ((i * 23) % 70) - 35);
  p.c.save(); p.c.rotate(v.ang * 0.2); p.fill(oval(0, 0, 0.52, 0.3), '#07020d'); p.eye(cos(v.ang) * 0.12, sin(v.ang) * 0.06, 0.28); p.c.restore();
  ring(0, PI);
  for (let i = 0; i < 26; i++) { const a = v.t * (0.4 + hash(i, 1) * 0.4) + i; const d = 1.55 + (i % 3) * 0.28; const X = cos(a) * d; const Y = sin(a) * (0.42 + (i % 3) * 0.1); p.dot(X * cos(0.3) - Y * sin(0.3), X * sin(0.3) + Y * cos(0.3), 0.055, hsl(v.hue + i * 9, 100, 80), 0); }
}

export const drawClone = (p, v) => cluster(p, v);

export function drawColony(p, v, form) {
  [cluster, bell, forest, fortress, globe][form](p, v);
}
