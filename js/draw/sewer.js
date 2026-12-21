import { TAU } from '../util.js';
import { blobPath, curvePath, ribbon, oval, box, poly, circle } from './pen.js';

const { sin, cos } = Math;

const wavy = (t, n, len, amp, freq = 5) => Array.from({ length: n }, (_, i) => {
  const u = i / (n - 1);
  return [len - u * len * 2, sin(TAU * t - u * freq) * amp * (0.35 + u)];
});

export const sewerArt = {
  roach(p, c, t) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) p.line((x) => { x.moveTo(0.3 - i * 0.35, s * 0.3); x.lineTo(0.35 - i * 0.45 + sin(TAU * t + i * 2) * 0.12, s * 0.8); x.lineTo(0.15 - i * 0.5, s * 1.05); }, { w: 0.07 });
      p.line((x) => { x.moveTo(0.75, s * 0.1); x.quadraticCurveTo(1.3, s * 0.25, 1.45, s * 0.7 + sin(TAU * t) * 0.1); }, { w: 0.045 });
    }
    p.body(oval(-0.15, 0, 0.92, 0.5), {});
    p.body(oval(0.6, 0, 0.32, 0.38), { x: 0.6, r: 0.4 });
    p.line((x) => { x.moveTo(0.35, 0); x.lineTo(-1, 0); }, { w: 0.04, glow: 0 });
    p.dot(0.76, -0.16, 0.07); p.dot(0.76, 0.16, 0.07);
  },
  rat(p, c, t) {
    const tail = Array.from({ length: 8 }, (_, i) => [-0.8 - i * 0.16, 0.2 + sin(TAU * t + i * 0.7) * 0.05 * i]);
    p.line((x) => curvePath(x, tail), { w: 0.07 });
    for (const x0 of [-0.5, 0.35]) p.line((x) => { x.moveTo(x0, 0.4); x.lineTo(x0 + sin(TAU * t + x0 * 4) * 0.2, 0.78); }, { w: 0.11 });
    p.body((x) => blobPath(x, [[1.15, 0.12], [0.65, -0.32], [0, -0.6], [-0.7, -0.5], [-0.98, 0.05], [-0.55, 0.5], [0.4, 0.5]]), {});
    p.body(circle(0.42, -0.42, 0.24), { x: 0.42, y: -0.42, r: 0.24, h: p.hue + 40 });
    p.eye(0.72, -0.08, 0.11);
    p.dot(1.12, 0.1, 0.08);
    p.line((x) => { x.moveTo(1, 0.16); x.lineTo(0.75, 0.38); x.moveTo(1, 0.12); x.lineTo(0.62, 0.22); }, { w: 0.025, glow: 0 });
  },
  turtle(p, c, t) {
    const f = sin(TAU * t) * 0.3;
    for (const [x0, y0, a] of [[0.55, 0.45, 0.8 + f], [-0.6, 0.45, 2.2 - f], [0.55, -0.4, -0.8 - f], [-0.6, -0.35, -2.2 + f]]) {
      p.body(oval(x0 + cos(a) * 0.35, y0 + sin(a) * 0.3, 0.42, 0.18, a), { x: x0, y: y0, r: 0.6 });
    }
    p.body(oval(1.15, -0.05, 0.34, 0.26), { x: 1.15, r: 0.35 });
    p.eye(1.25, -0.12, 0.1);
    p.body(oval(0, 0, 0.98, 0.76), { h: p.hue + 25 });
    p.line((x) => {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; const X = cos(a) * 0.42; const Y = sin(a) * 0.34; if (i) x.lineTo(X, Y); else x.moveTo(X, Y); }
      x.closePath();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; x.moveTo(cos(a) * 0.42, sin(a) * 0.34); x.lineTo(cos(a) * 0.94, sin(a) * 0.72); }
    }, { w: 0.045, glow: 0.05 });
  },
  snake(p, c, t) {
    const pts = wavy(t, 22, 1.6, 0.42, 7);
    p.body((x) => blobPath(x, ribbon(pts, (u) => 0.27 * (1 - u * 0.86))), { r: 1.6 });
    for (let i = 3; i < 20; i += 2) p.dot(pts[i][0], pts[i][1], 0.09 * (1 - i / 26), p.pal.accent(p.hue - 30, 62), 0.05);
    const [hx, hy] = pts[0];
    p.line((x) => { x.moveTo(hx + 0.3, hy); x.lineTo(hx + 0.6, hy); x.lineTo(hx + 0.72, hy - 0.08); x.moveTo(hx + 0.6, hy); x.lineTo(hx + 0.72, hy + 0.08); }, { w: 0.035, color: p.pal.accent(350, 62) });
    p.body((x) => blobPath(x, [[hx + 0.42, hy], [hx + 0.2, hy - 0.26], [hx - 0.2, hy - 0.32], [hx - 0.3, hy], [hx - 0.2, hy + 0.32], [hx + 0.2, hy + 0.26]]), { x: hx, y: hy, r: 0.4 });
    p.eye(hx + 0.12, hy - 0.12, 0.1);
  },
  worker(p, c, t) {
    const s = sin(TAU * t) * 0.3;
    const cone = c.createLinearGradient(0.6, 0, 2.5, 0);
    cone.addColorStop(0, 'rgba(255,240,170,.6)'); cone.addColorStop(1, 'rgba(255,240,170,0)');
    p.fill(poly([0.68, -0.12], [2.5, -0.75], [2.5, 0.65], [0.68, 0.08]), cone);
    p.line((x) => { x.moveTo(-0.12, 0.6); x.lineTo(-0.15 - s, 1.42); x.moveTo(0.15, 0.6); x.lineTo(0.15 + s, 1.42); }, { w: 0.24, color: p.pal.mid(220) });
    p.body(box(-0.4, -0.5, 0.8, 1.2, 0.24), { r: 1 });
    p.line((x) => { x.moveTo(-0.36, 0.05); x.lineTo(0.36, 0.05); x.moveTo(-0.36, 0.28); x.lineTo(0.36, 0.28); }, { color: '#f4ffb0', w: 0.07 });
    p.line((x) => { x.moveTo(0.15, -0.25); x.lineTo(0.6, -0.02); }, { w: 0.17, color: p.pal.light(p.hue) });
    p.fill(box(0.5, -0.12, 0.25, 0.18, 0.04), '#e8eef7');
    p.body(circle(0.04, -0.82, 0.32), { x: 0, y: -0.82, r: 0.32, h: 25 });
    p.body((x) => { x.arc(0.04, -0.9, 0.38, Math.PI, 0); x.lineTo(0.56, -0.86); x.lineTo(-0.36, -0.86); x.closePath(); }, { y: -1, r: 0.4, h: 48 });
    p.dot(0.3, -1.12, 0.08, '#fffbe0', 0.4);
  },
  croc(p, c, t) {
    const sw = (x) => sin(TAU * t + x * 1.6) * 0.16 * Math.max(0, 0.5 - x) * 0.6;
    const pts = [[1, 0], [0.5, 0], [0, 0], [-0.5, 0], [-1, 0], [-1.5, 0], [-2, 0], [-2.5, 0]].map(([x]) => [x, sw(x)]);
    for (const [x0, k] of [[0.35, 1], [-0.75, -1]]) p.line((x) => { x.moveTo(x0, 0.3); x.lineTo(x0 - 0.2 + k * sin(TAU * t) * 0.2, 0.75); x.lineTo(x0 + 0.12 + k * sin(TAU * t) * 0.2, 0.86); }, { w: 0.18 });
    p.body((x) => blobPath(x, ribbon(pts, (u) => 0.52 * (1 - u ** 1.6) + 0.03)), { r: 2 });
    for (let i = 0; i < 10; i++) { const x0 = 0.8 - i * 0.3; const h = 0.5 * (1 - (i / 11) ** 1.6); p.body(poly([x0, sw(x0) - h * 0.95], [x0 - 0.14, sw(x0) - h - 0.2], [x0 - 0.26, sw(x0) - h * 0.88]), { x: x0, y: -h, r: 0.25, w: 0.03 }); }
    const jaw = 0.12 + 0.1 * sin(TAU * t);
    p.body((x) => blobPath(x, [[2.3, 0.22 + jaw], [1.5, 0.2 + jaw * 0.6], [0.8, 0.1], [0.7, 0.42], [1.5, 0.46 + jaw]]), { x: 1.5, y: 0.3, r: 0.8 });
    p.body((x) => blobPath(x, [[2.4, -0.06 - jaw], [2.2, -0.26 - jaw], [1.5, -0.24 - jaw * 0.6], [1.1, -0.52], [0.6, -0.42], [0.7, 0.1], [1.5, 0.04 - jaw * 0.4]]), { x: 1.4, y: -0.2, r: 0.9 });
    for (let i = 0; i < 8; i++) {
      const x0 = 1.15 + i * 0.145;
      p.fill(poly([x0, 0.04 - jaw * (i / 8)], [x0 + 0.1, 0.03 - jaw * (i / 8)], [x0 + 0.05, 0.17 - jaw * (i / 8)]), '#fff', 0.04);
      p.fill(poly([x0, 0.24 + jaw * (i / 8)], [x0 + 0.1, 0.24 + jaw * (i / 8)], [x0 + 0.05, 0.1 + jaw * (i / 8)]), '#fff', 0.04);
    }
    p.eye(1.05, -0.42, 0.13);
  },
};
