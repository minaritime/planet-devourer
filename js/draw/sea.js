import { TAU } from '../util.js';
import { blobPath, curvePath, ribbon, circle, oval, poly, hsl } from './pen.js';

const { sin, cos, PI } = Math;

/** 물고기 공통: 몸 길이와 높이, 무늬만 바꿔 여러 종류를 그린다 */
function fish(p, t, o) {
  const { len = 1.25, h = 0.55, sway = 0.12, tail = 0.5, dorsal = 0.3, stripes = 0, belly = true, eye = 0.13, back = 0.35 } = o;
  const N = 14;
  const wave = (x) => sin(TAU * t + (x / len) * 2.4) * sway * ((len - x) / (2 * len)) ** 1.4 * 1.6;
  const height = (u) => h * sin(PI * Math.min(1, u ** 0.72 * 0.94 + 0.05)) ** 0.85;
  const top = [];
  const bottom = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const x = len - u * 2 * len;
    top.push([x, wave(x) - height(u) * (1 + back * 0.2)]);
    bottom.push([x, wave(x) + height(u)]);
  }
  const tx = -len;
  const ty = wave(tx);
  const tsw = sin(TAU * t - 2.6) * 0.16;
  p.body(poly([tx + 0.18, ty], [tx - tail, ty - tail * 0.95 + tsw], [tx - tail * 0.62, ty + tsw], [tx - tail, ty + tail * 0.95 + tsw]), { x: tx - tail / 2, y: ty, r: tail });
  if (dorsal) {
    p.body((c) => {
      c.moveTo(len * 0.25, wave(0.3) - h * 0.85);
      c.quadraticCurveTo(-len * 0.1, -h - dorsal * 1.4, -len * 0.42, wave(-0.4) - h * 0.62 - dorsal * 0.4);
      c.lineTo(-len * 0.35, wave(-0.3) - h * 0.5);
      c.closePath();
    }, { y: -h, r: dorsal + 0.2 });
  }
  const outline = [...top, ...bottom.reverse()];
  p.body((c) => blobPath(c, outline), { r: len });
  if (belly) p.line((c) => curvePath(c, bottom.slice(2, -2).map(([x, y]) => [x, y * 0.58])), { color: p.pal.accent(p.hue, 70), w: 0.03, glow: 0 });
  for (let i = 0; i < stripes; i++) {
    const x = len * 0.35 - i * ((len * 1.25) / stripes);
    p.line((c) => { c.moveTo(x, wave(x) - h * 0.82); c.quadraticCurveTo(x - 0.12, wave(x) - h * 0.4, x + 0.02, wave(x) - h * 0.08); }, { w: 0.05, glow: 0 });
  }
  p.body(poly([len * 0.3, h * 0.25], [-len * 0.12, h * 0.8 + sin(TAU * t) * 0.08], [len * 0.05, h * 0.2]), { r: 0.4, w: 0.035 });
  p.line((c) => c.arc(len * 0.42, 0, h * 0.55, 2.2, 4.1), { w: 0.035, glow: 0 });
  p.eye(len * 0.66, -h * 0.2, eye);
}

export const seaArt = {
  detritus(p, c, t) {
    const pts = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + t * 0.5;
      const r = 0.7 + 0.28 * sin(i * 4.7);
      pts.push([cos(a) * r, sin(a) * r]);
    }
    p.body((x) => blobPath(x, pts), { w: 0.07 });
    p.dot(0.15, 0.1, 0.13); p.dot(-0.25, -0.2, 0.09);
  },
  bacteria(p, c, t) {
    for (const y of [-0.2, 0.2]) {
      const pts = [];
      for (let i = 0; i <= 8; i++) pts.push([-0.75 - i * 0.1, y + sin(TAU * t + i * 0.9) * 0.16]);
      p.line((x) => curvePath(x, pts), { w: 0.05 });
    }
    p.body((x) => x.roundRect(-0.85, -0.45, 1.7, 0.9, 0.45), { w: 0.07 });
    p.dot(0.35, -0.05, 0.12); p.dot(-0.1, 0.1, 0.09); p.dot(-0.42, -0.08, 0.1);
  },
  ciliate(p, c, t) {
    const pts = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      const x = cos(a) * 1.15;
      const y = sin(a) * (0.62 + 0.1 * cos(a));
      pts.push([x, y]);
      const s = sin(TAU * t * 2 - i * 0.8) * 0.12;
      p.line((k) => { k.moveTo(x, y); k.lineTo(x * 1.12 - 0.06 + s, y * 1.32); }, { w: 0.03, glow: 0.05 });
    }
    p.body((x) => blobPath(x, pts), { r: 1.1 });
    p.line((x) => { x.moveTo(0.75, 0.1); x.quadraticCurveTo(0.35, 0.5, -0.05, 0.22); }, { w: 0.07 });
    p.body(oval(-0.25, -0.08, 0.3, 0.2), { x: -0.25, y: -0.08, r: 0.3, w: 0.035 });
    p.dot(-0.75, 0.05, 0.1 + 0.03 * sin(TAU * t)); p.dot(0.4, -0.25, 0.08);
  },
  copepod(p, c, t) {
    const beat = sin(TAU * t) * 0.22;
    for (const s of [-1, 1]) {
      p.line((x) => { x.moveTo(0.7, s * 0.12); x.quadraticCurveTo(0.6, s * 1.1, -0.35 + beat, s * 1.55); }, { w: 0.05 });
      for (let i = 0; i < 4; i++) p.line((x) => { x.moveTo(0.35 - i * 0.24, s * 0.35); x.lineTo(0.1 - i * 0.26 + beat, s * 0.85); }, { w: 0.045, glow: 0.05 });
    }
    p.line((x) => { x.moveTo(-0.8, 0); x.lineTo(-1.6, -0.3); x.moveTo(-0.8, 0); x.lineTo(-1.6, 0.3); }, { w: 0.05 });
    p.body((x) => { x.moveTo(1, 0); x.bezierCurveTo(0.7, -0.68, -0.4, -0.55, -0.95, -0.1); x.lineTo(-0.95, 0.1); x.bezierCurveTo(-0.4, 0.55, 0.7, 0.68, 1, 0); }, {});
    for (let i = 0; i < 4; i++) p.line((x) => { x.moveTo(0.2 - i * 0.27, -0.45 + i * 0.08); x.quadraticCurveTo(0.12 - i * 0.27, 0, 0.2 - i * 0.27, 0.45 - i * 0.08); }, { w: 0.03, glow: 0 });
    p.eye(0.66, 0, 0.15);
  },
  amphipod(p, c, t) { shrimpBody(p, t, { seg: 7, curl: 1.9, legs: 6, ant: 0.7 }); },
  shrimp(p, c, t) { shrimpBody(p, t, { seg: 9, curl: 1.45, legs: 8, ant: 1.35, claws: true }); },
  jelly(p, c, t) {
    const s = 1 + 0.1 * sin(TAU * t);
    for (let i = 0; i < 7; i++) {
      const x0 = -0.75 + i * 0.25;
      const pts = [];
      for (let j = 0; j <= 7; j++) pts.push([x0 + sin(TAU * t + j * 0.8 + i) * 0.12 * (j / 4), 0.1 + j * 0.27]);
      p.line((x) => curvePath(x, pts), { w: 0.045, color: i % 2 ? p.pal.rim : p.pal.accent(p.hue + 40, 70) });
    }
    p.body((x) => {
      x.moveTo(-s, 0.15); x.bezierCurveTo(-s, -1.25, s, -1.25, s, 0.15);
      for (let i = 0; i < 5; i++) { const x1 = s - (i + 1) * (2 * s / 5); x.quadraticCurveTo(x1 + s / 5, 0.38, x1, 0.15); }
    }, { y: -0.3, r: 1.1 });
    for (let i = 0; i < 4; i++) p.dot(-0.48 + i * 0.32, -0.32 - 0.12 * sin((i + 0.5) * PI / 4), 0.12, p.pal.accent(p.hue + 40, 72));
  },
  /** pose(0~1): 아래턱을 벌린 정도 */
  angler(p, c, t, variant, pose = 0) {
    const sw = sin(TAU * t) * 0.14;
    const gape = pose * 0.42;
    p.body(poly([-0.8, 0], [-1.6, -0.55 + sw], [-1.35, sw], [-1.6, 0.6 + sw]), { x: -1.2, r: 0.6 });
    p.body(poly([-0.1, -0.85], [-0.6, -1.3], [-0.75, -0.6]), { y: -0.9, r: 0.5 });
    p.body((x) => blobPath(x, [[1.15, -0.25], [0.7, -0.85], [-0.1, -1], [-0.85, -0.45], [-0.95, 0.3], [-0.2, 0.95], [0.75, 0.95 + gape], [1.3, 0.62 + gape]]), { r: 1.15 });
    p.fill((x) => blobPath(x, [[1.2, -0.12], [0.62, -0.18], [0.12, 0.3 + gape * 0.5], [0.6, 0.72 + gape], [1.28, 0.6 + gape]]), '#0a0104');
    for (let i = 0; i < 6; i++) {
      const x0 = 0.4 + i * 0.145;
      p.fill(poly([x0, -0.16 + (5 - i) * 0.05], [x0 + 0.12, -0.16 + (4 - i) * 0.05], [x0 + 0.08, 0.26]), '#fff3e8', 0.05);
      p.fill(poly([x0, 0.66 + gape], [x0 + 0.12, 0.68 + gape], [x0 + 0.05, 0.3 + gape]), '#fff3e8', 0.05);
    }
    p.eye(0.42, -0.5, 0.17);
    p.line((x) => { x.moveTo(0.1, -0.98); x.quadraticCurveTo(0.6, -1.75, 1.3, -1.15 + sw); }, { w: 0.05 });
    p.dot(1.32, -1.08 + sw, 0.17, 'hsl(168 100% 78%)', 0.7);
  },
  fry(p, c, t) { fish(p, t, { len: 0.95, h: 0.42, eye: 0.24, dorsal: 0.12, tail: 0.38, belly: false }); },
  anchovy(p, c, t) { fish(p, t, { len: 1.35, h: 0.32, dorsal: 0.16, tail: 0.36, eye: 0.14 }); },
  jack(p, c, t) { fish(p, t, { len: 1.2, h: 0.62, dorsal: 0.34, tail: 0.56, stripes: 0 }); p.line((x) => { x.moveTo(0.4, -0.12); x.quadraticCurveTo(-0.2, -0.3, -0.95, 0.02); }, { w: 0.05 }); },
  mackerel(p, c, t) { fish(p, t, { len: 1.4, h: 0.5, dorsal: 0.24, tail: 0.52, stripes: 7 }); },
  shark(p, c, t) {
    fish(p, t, { len: 1.9, h: 0.6, sway: 0.16, tail: 0.75, dorsal: 0.62, eye: 0.1 });
    for (let i = 0; i < 4; i++) p.line((x) => { x.moveTo(0.85 - i * 0.13, -0.2); x.lineTo(0.8 - i * 0.13, 0.18); }, { w: 0.035, glow: 0 });
    p.fill((x) => { x.moveTo(1.72, 0.14); x.quadraticCurveTo(1.35, 0.42, 1.05, 0.34); x.quadraticCurveTo(1.35, 0.22, 1.72, 0.14); }, '#12020a');
    for (let i = 0; i < 5; i++) p.fill(poly([1.15 + i * 0.1, 0.27 - i * 0.02], [1.23 + i * 0.1, 0.25 - i * 0.02], [1.19 + i * 0.1, 0.36 - i * 0.02]), '#fff');
  },
  whale(p, c, t) {
    const sw = sin(TAU * t) * 0.16;
    p.body(poly([-1.9, sw * 0.5], [-2.8, -0.45 + sw], [-2.45, 0.05 + sw], [-2.8, 0.5 + sw]), { x: -2.4, r: 0.7 });
    p.body((x) => blobPath(x, [[2.3, 0.1], [2, -0.7], [1, -0.95], [-0.4, -0.78], [-1.5, -0.25 + sw * 0.3], [-2.2, sw * 0.6], [-1.4, 0.35 + sw * 0.3], [0, 0.8], [1.4, 0.92], [2.2, 0.6]]), { r: 2 });
    for (let i = 0; i < 6; i++) p.line((x) => { x.moveTo(2.05 - i * 0.05, 0.32 + i * 0.09); x.quadraticCurveTo(0.9, 0.55 + i * 0.07, -0.1 + i * 0.12, 0.4 + i * 0.06); }, { w: 0.025, glow: 0 });
    p.line((x) => { x.moveTo(2.2, 0.2); x.quadraticCurveTo(1.5, 0.3, 1.2, 0.02); }, { w: 0.05 });
    p.body(poly([0.8, 0.5], [0.1, 1.35 + sw], [0.35, 0.5]), { y: 0.8, r: 0.6 });
    p.eye(1.18, -0.1, 0.09);
  },
  crab(p, c, t) {
    const st = sin(TAU * t) * 0.1;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) p.line((x) => { x.moveTo(s * 0.55, 0.05 + i * 0.1); x.lineTo(s * (1.05 + i * 0.05), -0.15 + i * 0.2 + st * (i % 2 ? 1 : -1)); x.lineTo(s * (1.25 - i * 0.12), 0.6); }, { w: 0.08 });
      p.line((x) => { x.moveTo(s * 0.6, -0.1); x.lineTo(s * 1.1, -0.5); }, { w: 0.12 });
      p.body((x) => { x.arc(s * 1.18, -0.78 + st, 0.34, s > 0 ? -0.9 : -1.6, s > 0 ? 4.1 : 3.9); x.closePath(); }, { x: s * 1.18, y: -0.78, r: 0.34 });
      p.line((x) => { x.moveTo(s * 0.22, -0.4); x.lineTo(s * 0.26, -0.72); }, { w: 0.05 });
      p.eye(s * 0.26, -0.78, 0.12, 0);
    }
    p.body((x) => blobPath(x, [[-0.95, -0.05], [-0.5, -0.52], [0.5, -0.52], [0.95, -0.05], [0.55, 0.42], [-0.55, 0.42]]), {});
    p.dot(-0.3, -0.12, 0.07); p.dot(0.3, -0.12, 0.07); p.dot(0, 0.12, 0.07);
  },
  squid(p, c, t) {
    for (let i = 0; i < 8; i++) {
      const long = i === 1 || i === 6;
      const n = long ? 9 : 6;
      const pts = [];
      for (let j = 0; j <= n; j++) pts.push([0.5 + j * 0.17, (i - 3.5) * 0.09 * (1 + j * 0.22) + sin(TAU * t + j * 0.8 + i) * 0.07 * (j / 3)]);
      p.line((x) => curvePath(x, pts), { w: long ? 0.05 : 0.09 });
      if (long) p.dot(pts[n][0], pts[n][1], 0.1);
    }
    p.body(poly([-1.1, 0], [-1.35, -0.72], [-0.6, -0.32], [-0.6, 0.32], [-1.35, 0.72]), { x: -1.1, r: 0.7 });
    p.body((x) => { x.moveTo(-1.6, 0); x.quadraticCurveTo(-0.7, -0.62, 0.3, -0.42); x.quadraticCurveTo(0.68, -0.3, 0.68, 0); x.quadraticCurveTo(0.68, 0.3, 0.3, 0.42); x.quadraticCurveTo(-0.7, 0.62, -1.6, 0); }, {});
    for (let i = 0; i < 6; i++) p.dot(-1 + i * 0.22, (i % 2 ? 0.14 : -0.14), 0.05);
    p.eye(0.44, -0.14, 0.16);
  },
  octopus(p, c, t) {
    for (let i = 0; i < 8; i++) {
      const s = i - 3.5;
      const pts = [];
      for (let j = 0; j <= 9; j++) {
        const u = j / 9;
        pts.push([s * 0.2 + s * u * 0.42 + sin(TAU * t + u * 5 + i * 1.3) * 0.22 * u, 0.3 + u * 1.35 - (Math.abs(s) > 2 ? u * 0.35 : 0)]);
      }
      p.body((x) => blobPath(x, ribbon(pts, (u) => 0.17 * (1 - u) + 0.025)), { y: 0.9, r: 1, w: 0.035 });
      for (let j = 2; j < 9; j += 2) p.dot(pts[j][0], pts[j][1], 0.045, p.pal.accent(p.hue + 20, 78), 0.05);
    }
    p.body((x) => blobPath(x, [[0, -1.55], [-0.8, -1.25], [-1, -0.5], [-0.62, 0.1], [-0.7, 0.45], [0, 0.6], [0.7, 0.45], [0.62, 0.1], [1, -0.5], [0.8, -1.25]]), { y: -0.5 });
    for (const [x, y, r] of [[-0.4, -1, 0.12], [0.2, -1.15, 0.09], [0.5, -0.8, 0.12], [-0.15, -0.72, 0.07]]) p.dot(x, y, r, p.pal.accent(p.hue + 20, 60), 0.06);
    p.eye(-0.32, 0.02, 0.2); p.eye(0.42, 0.02, 0.2);
  },
};

function shrimpBody(p, t, { seg, curl, legs, ant, claws }) {
  const beat = sin(TAU * t);
  const pts = [];
  for (let i = 0; i <= seg; i++) {
    const a = -0.35 - (i / seg) * curl;
    pts.push([cos(a - PI / 2 + 0.6) * 0.15 + 0.75 - i * (1.75 / seg), 0.55 * (1 - cos((i / seg) * curl)) - 0.25 + sin(TAU * t + i * 0.6) * 0.03]);
  }
  for (let i = 0; i < legs; i++) {
    const q = pts[Math.min(seg, 1 + Math.floor((i / legs) * (seg - 1)))];
    p.line((x) => { x.moveTo(q[0], q[1] + 0.2); x.quadraticCurveTo(q[0] + 0.1, q[1] + 0.55, q[0] - 0.12 + sin(TAU * t + i) * 0.14, q[1] + 0.82); }, { w: 0.045, glow: 0.05 });
  }
  for (const s of [-0.18, 0.06]) p.line((x) => { x.moveTo(0.85, -0.2); x.bezierCurveTo(1.3, -0.5 + s, 1.2 - ant * 0.6, -1.1 + s, 0.9 - ant, -1 + s * 2 + beat * 0.1); }, { w: 0.035 });
  if (claws) {
    p.line((x) => { x.moveTo(0.6, 0.1); x.lineTo(1.15, 0.5); x.lineTo(1.6, 0.2 + beat * 0.06); }, { w: 0.09 });
    p.body((x) => { x.arc(1.75, 0.12 + beat * 0.06, 0.24, 0.35, 5.6); x.closePath(); }, { x: 1.75, y: 0.12, r: 0.24 });
  }
  const tail = pts[seg];
  for (const a of [-0.5, 0, 0.5]) p.body(oval(tail[0] - 0.22, tail[1] + 0.1 + a * 0.3, 0.32, 0.12, a), { x: tail[0] - 0.2, y: tail[1], r: 0.35, w: 0.035 });
  p.body((x) => blobPath(x, ribbon(pts, (u) => 0.4 * (1 - u * 0.62))), { r: 1.1 });
  for (let i = 2; i < seg; i++) {
    const q = pts[i];
    const w = 0.38 * (1 - (i / seg) * 0.62);
    p.line((x) => { x.moveTo(q[0] + 0.04, q[1] - w); x.quadraticCurveTo(q[0] - 0.1, q[1], q[0] + 0.02, q[1] + w); }, { w: 0.035, glow: 0 });
  }
  p.body((x) => { x.moveTo(1.3, -0.35); x.quadraticCurveTo(0.7, -0.75, 0.2, -0.55); x.quadraticCurveTo(0.05, -0.1, 0.35, 0.22); x.quadraticCurveTo(0.85, 0.2, 1.05, -0.12); x.closePath(); }, { x: 0.6, y: -0.2, r: 0.7 });
  p.eye(0.86, -0.26, 0.14);
}

export { circle, hsl };
