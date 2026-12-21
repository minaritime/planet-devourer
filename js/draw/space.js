import { TAU, hash } from '../util.js';
import { blobPath, oval, box, poly, circle, hsl } from './pen.js';

const { sin, cos, PI } = Math;
const WARM = 'hsl(46 100% 72%)';

function rock(p, seed, n, craters) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const r = 0.86 + hash(i, seed) * 0.26;
    pts.push([cos(a) * r, sin(a) * r]);
  }
  p.body((c) => blobPath(c, pts), {});
  for (let i = 0; i < craters; i++) {
    const a = hash(i, seed, 1) * TAU;
    const d = hash(i, seed, 2) * 0.62;
    const r = 0.08 + hash(i, seed, 3) * 0.15;
    const x = cos(a) * d;
    const y = sin(a) * d;
    p.fill(oval(x, y, r, r * 0.86), 'rgba(0,0,0,.34)');
    p.line((c) => c.arc(x, y, r, 0.3, 2.6), { w: 0.03, glow: 0 });
  }
}

/** 행성: 구름띠나 대륙 무늬를 원 안에 잘라 넣고 한쪽에 그늘을 드리운다 */
function planet(p, surface) {
  const { c } = p;
  p.body(circle(0, 0, 1), { w: 0 });
  c.save();
  c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.clip();
  if (p.mode === 'danger') c.globalAlpha = 0.6;
  surface(c);
  c.globalAlpha = 1;
  const g = c.createRadialGradient(-0.35, -0.45, 0.2, 0.05, 0.1, 1.25);
  g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(0.4, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,10,.86)');
  c.fillStyle = g; c.fillRect(-1, -1, 2, 2);
  c.restore();
  p.line(circle(0, 0, 1), { w: 0.05, glow: p.pal.glow });
}
const base = (color) => (c) => { c.fillStyle = color; c.fillRect(-1, -1, 2, 2); };
const bands = (list, wob = 0.05) => (c) => {
  let y = -1;
  for (const [h, color] of list) {
    c.fillStyle = color;
    c.beginPath(); c.moveTo(-1, y);
    for (let x = -1; x <= 1.01; x += 0.1) c.lineTo(x, y + sin(x * 7 + y * 9) * wob);
    c.lineTo(1, y + h + 0.1); c.lineTo(-1, y + h + 0.1); c.fill();
    y += h;
  }
};
const patches = (list) => (c) => list.forEach(([x, y, a, b, r, color]) => {
  c.fillStyle = color; c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill();
});
const layers = (...fns) => (c) => fns.forEach((f) => f(c));

function halo(c, r, stops) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  stops.forEach(([k, color]) => g.addColorStop(k, color));
  c.fillStyle = g;
  c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
}

function cloud(c, t, hue, hue2, seed, stars) {
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const a = hash(i, seed) * TAU;
    const d = hash(i, seed, 1) ** 0.7 * 1.05;
    const r = 0.3 + hash(i, seed, 2) * 0.55;
    const x = cos(a) * d;
    const y = sin(a) * d * 0.8;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hsl(i % 3 ? hue : hue2, 90, 58, 0.2)); g.addColorStop(1, hsl(hue, 90, 40, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  for (let i = 0; i < stars; i++) {
    const a = hash(i, seed, 5) * TAU;
    const d = hash(i, seed, 6) * 1.05;
    const k = 0.5 + 0.5 * sin(TAU * (t + hash(i, seed, 7)));
    c.fillStyle = `rgba(255,255,255,${0.45 + 0.5 * k})`;
    c.beginPath(); c.arc(cos(a) * d, sin(a) * d * 0.85, 0.02 + 0.03 * hash(i, seed, 8), 0, TAU); c.fill();
  }
  c.globalCompositeOperation = 'source-over';
}

function star(p, c, t, hue) {
  halo(c, 1.9, [[0, hsl(hue, 100, 72, 0.9)], [0.35, hsl(hue, 100, 55, 0.4)], [1, hsl(hue, 100, 45, 0)]]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const r = 1.12 + 0.16 * sin(TAU * t + i * 2.3);
    p.line((x) => {
      x.moveTo(cos(a) * 0.95, sin(a) * 0.95);
      x.quadraticCurveTo(cos(a + 0.1) * r, sin(a + 0.1) * r, cos(a + 0.24) * 0.95, sin(a + 0.24) * 0.95);
    }, { color: hsl(hue + 14, 100, 70), w: 0.045 });
  }
  const g = c.createRadialGradient(-0.2, -0.25, 0.05, 0, 0, 1);
  g.addColorStop(0, '#fffbe8'); g.addColorStop(0.45, hsl(hue + 14, 100, 68)); g.addColorStop(1, hsl(hue, 100, 40));
  p.fill(circle(0, 0, 1), g);
  for (let i = 0; i < 9; i++) p.fill(oval(cos(i * 2.4) * 0.55, sin(i * 2.4) * 0.6, 0.2, 0.07, i), hsl(hue - 6, 100, 36, 0.3));
  if (p.mode === 'danger') p.line(circle(0, 0, 1.06), { w: 0.07, glow: 0.4 });
}

export const spaceArt = {
  satellite(p, c, t) {
    for (const s of [-1, 1]) {
      const x0 = s > 0 ? 0.62 : -1.72;
      p.line((x) => { x.moveTo(0, 0); x.lineTo(s * 0.7, 0); }, { w: 0.08 });
      p.body(box(x0, -0.38, 1.1, 0.76, 0.04), { x: s * 1.2, r: 0.8, h: 225 });
      p.line((x) => {
        for (let i = 1; i < 4; i++) { x.moveTo(x0 + i * 0.275, -0.36); x.lineTo(x0 + i * 0.275, 0.36); }
        x.moveTo(s * 0.64, 0); x.lineTo(s * 1.7, 0);
      }, { w: 0.025, glow: 0 });
    }
    p.body(box(-0.38, -0.5, 0.76, 1, 0.1), { h: 44, r: 0.8 });
    p.line((x) => { x.arc(0, -0.86, 0.34, 0.2, PI - 0.2); x.moveTo(0, -0.52); x.lineTo(0, -1); }, { w: 0.07 });
    p.dot(0, -1.02, 0.09, t < 0.4 ? 'hsl(352 100% 62%)' : '#511', t < 0.4 ? 0.6 : 0);
  },
  station(p, c, t) {
    p.body(box(-1.75, -0.12, 3.5, 0.24, 0.1), { r: 1.6 });
    for (const x0 of [-1.5, -0.95, 0.95, 1.5]) {
      for (const s of [-1, 1]) p.body(box(x0 - 0.2, s > 0 ? 0.2 : -1.15, 0.4, 0.95, 0.03), { x: x0, y: s * 0.7, r: 0.7, h: 228, w: 0.04 });
    }
    p.body(circle(0, 0.62, 0.3), { y: 0.62, r: 0.3 }); p.body(circle(0, -0.62, 0.3), { y: -0.62, r: 0.3 });
    p.body(box(-0.52, -0.36, 1.04, 0.72, 0.3), { r: 0.7 });
    for (let i = 0; i < 4; i++) p.dot(-0.32 + i * 0.21, 0, 0.06, WARM, 0.2);
    p.dot(1.75, 0, 0.08, t < 0.5 ? 'hsl(130 100% 62%)' : '#143', t < 0.5 ? 0.5 : 0);
  },
  meteor(p, c, t) {
    for (let i = 0; i < 5; i++) {
      const y = (i - 2) * 0.32;
      const len = 1.7 + 0.35 * sin(TAU * t + i * 2) - Math.abs(i - 2) * 0.25;
      const g = c.createLinearGradient(0, 0, -len - 0.4, 0);
      g.addColorStop(0, 'hsl(34 100% 66% / .85)'); g.addColorStop(1, 'hsl(8 100% 50% / 0)');
      p.fill(poly([0, y - 0.3], [-len - 0.4, y * 0.6], [0, y + 0.3]), g);
    }
    c.save(); c.scale(0.85, 0.85); rock(p, 4, 11, 5); c.restore();
  },
  asteroid(p) { rock(p, 9, 12, 7); },
  bigAsteroid(p) {
    rock(p, 23, 16, 13);
    p.line((x) => { x.moveTo(-0.6, -0.4); x.lineTo(-0.1, -0.1); x.lineTo(0.05, 0.35); x.lineTo(0.5, 0.5); }, { w: 0.05 });
  },
  moon(p) {
    planet(p, layers(base('hsl(220 12% 66%)'),
      patches([[-0.3, -0.3, 0.42, 0.3, 0.3, 'rgba(70,74,92,.6)'], [0.32, -0.1, 0.3, 0.24, -0.4, 'rgba(70,74,92,.5)'], [-0.12, 0.42, 0.36, 0.2, 0.1, 'rgba(70,74,92,.45)']]),
      (c) => {
        for (let i = 0; i < 26; i++) {
          const a = hash(i, 3) * TAU;
          const d = hash(i, 3, 1) * 0.92;
          const r = 0.03 + hash(i, 3, 2) ** 2 * 0.13;
          c.fillStyle = 'rgba(40,42,58,.4)'; c.beginPath(); c.arc(cos(a) * d, sin(a) * d, r, 0, TAU); c.fill();
          c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 0.015; c.beginPath(); c.arc(cos(a) * d, sin(a) * d, r, 0.4, 2.7); c.stroke();
        }
      }));
  },
  pluto(p) { planet(p, patches([[0, 0, 1, 1, 0, 'hsl(28 40% 52%)'], [0.15, 0.2, 0.42, 0.36, 0.5, 'hsl(36 80% 84%)'], [-0.5, -0.1, 0.36, 0.5, 0.2, 'hsl(16 45% 30%)']])); },
  mercury(p) {
    const spots = Array.from({ length: 14 }, (_, i) => [cos(i * 2.4) * hash(i, 1) * 0.9, sin(i * 2.4) * hash(i, 1) * 0.9, 0.06 + hash(i, 2) * 0.14, 0.06 + hash(i, 2) * 0.12, 0, 'rgba(40,28,20,.4)']);
    planet(p, layers(base('hsl(30 22% 52%)'), patches(spots)));
  },
  venus(p) { planet(p, bands([[0.4, 'hsl(42 80% 68%)'], [0.35, 'hsl(34 74% 56%)'], [0.4, 'hsl(46 85% 74%)'], [0.4, 'hsl(32 70% 52%)'], [0.6, 'hsl(42 78% 62%)']], 0.1)); },
  earth(p) {
    planet(p, layers(base('hsl(212 85% 42%)'), patches([
      [-0.42, -0.35, 0.36, 0.3, 0.5, 'hsl(120 45% 40%)'], [-0.22, 0.35, 0.2, 0.42, -0.2, 'hsl(105 50% 42%)'],
      [0.45, -0.2, 0.42, 0.34, -0.3, 'hsl(80 45% 44%)'], [0.55, 0.42, 0.18, 0.2, 0, 'hsl(40 55% 50%)'],
      [0, -0.92, 0.5, 0.14, 0, '#fff'], [0, 0.95, 0.5, 0.12, 0, '#fff'], [-0.1, -0.05, 0.6, 0.06, -0.2, 'rgba(255,255,255,.75)'],
      [0.3, 0.2, 0.5, 0.05, 0.2, 'rgba(255,255,255,.65)'], [-0.5, 0.1, 0.3, 0.05, 0.3, 'rgba(255,255,255,.65)'],
    ])));
  },
  mars(p) {
    planet(p, patches([[0, 0, 1, 1, 0, 'hsl(14 72% 46%)'], [-0.2, 0.1, 0.6, 0.16, 0.2, 'hsl(10 60% 28%)'], [0.4, -0.35, 0.34, 0.18, -0.3, 'hsl(22 75% 58%)'], [0, -0.93, 0.34, 0.12, 0, '#fff'], [0.3, 0.5, 0.4, 0.13, 0, 'hsl(10 55% 32%)']]));
  },
  uranus(p) {
    planet(p, bands([[0.7, 'hsl(178 62% 74%)'], [0.6, 'hsl(184 60% 66%)'], [0.8, 'hsl(190 58% 58%)']], 0.02));
    p.line((c) => c.ellipse(0, 0, 0.34, 1.7, 0.25, -PI * 0.42, PI * 0.42), { w: 0.05 });
  },
  neptune(p) {
    planet(p, layers(bands([[0.5, 'hsl(222 85% 58%)'], [0.4, 'hsl(216 85% 48%)'], [0.5, 'hsl(226 85% 62%)'], [0.8, 'hsl(222 80% 44%)']], 0.05),
      patches([[0.2, 0.15, 0.28, 0.14, -0.1, 'hsl(230 80% 26%)'], [-0.3, -0.3, 0.3, 0.03, 0, 'rgba(255,255,255,.7)']])));
  },
  saturn(p) {
    const ring = (a, b) => {
      for (const [r, w, l] of [[2.15, 0.16, 70], [1.86, 0.2, 58], [1.55, 0.13, 46]]) {
        p.line((x) => x.ellipse(0, 0, r, r * 0.3, -0.3, a, b), { w, color: p.mode === 'danger' ? hsl(20, 45, l * 0.6) : hsl(42, 72, l), glow: 0.08 });
      }
    };
    ring(PI, TAU);
    planet(p, bands([[0.4, 'hsl(44 72% 70%)'], [0.25, 'hsl(36 60% 56%)'], [0.35, 'hsl(48 80% 76%)'], [0.3, 'hsl(34 55% 50%)'], [0.9, 'hsl(42 65% 62%)']]));
    ring(0, PI);
  },
  jupiter(p) {
    planet(p, layers(bands([[0.3, 'hsl(30 55% 62%)'], [0.22, 'hsl(16 60% 42%)'], [0.3, 'hsl(38 78% 80%)'], [0.24, 'hsl(14 62% 46%)'], [0.28, 'hsl(36 70% 74%)'], [0.2, 'hsl(18 52% 40%)'], [0.6, 'hsl(30 50% 56%)']]),
      patches([[0.32, 0.26, 0.3, 0.16, 0, 'hsl(8 80% 46%)'], [0.32, 0.26, 0.19, 0.09, 0, 'hsl(14 90% 60%)']])));
  },
  sun(p, c, t) { star(p, c, t, 34); },
  dwarf(p, c, t) { star(p, c, t, 18); },
  giant(p, c, t) { star(p, c, t, 4); },
  warship(p, c, t) {
    p.dot(-1.95, -0.16, 0.16 + 0.05 * sin(TAU * t * 2), 'hsl(195 100% 70%)', 0.9);
    p.dot(-1.95, 0.2, 0.16 + 0.05 * cos(TAU * t * 2), 'hsl(195 100% 70%)', 0.9);
    p.body(poly([-0.2, -0.45], [-0.45, -1], [-1.1, -1], [-1.2, -0.42]), { x: -0.7, y: -0.7, r: 0.6 });
    p.body(poly([-0.4, 0.45], [-0.9, 1.05], [-1.5, 1.05], [-1.4, 0.42]), { x: -1, y: 0.7, r: 0.6 });
    p.body(poly([2.1, 0.05], [0.9, -0.4], [-0.6, -0.5], [-1.85, -0.34], [-1.85, 0.38], [-0.5, 0.5], [1, 0.36]), { r: 1.8 });
    p.line((x) => { x.moveTo(1.6, 0.02); x.lineTo(-1.6, 0.02); }, { w: 0.05 });
    for (let i = 0; i < 6; i++) p.dot(0.7 - i * 0.3, -0.2, 0.05, WARM, 0.1);
    p.line((x) => { x.moveTo(0.5, 0.42); x.lineTo(1.5, 0.5); }, { w: 0.1 });
  },
  rival(p, c, t) {
    const jaw = 0.16 + 0.14 * sin(TAU * t);
    for (let i = 0; i < 6; i++) {
      const y0 = -0.6 + i * 0.24;
      p.line((x) => {
        x.moveTo(-0.7, y0);
        x.bezierCurveTo(-1.3, y0 + sin(TAU * t + i) * 0.35, -1.7, y0 * 1.5, -2.2, y0 * 1.3 + sin(TAU * t + i * 1.4) * 0.3);
      }, { w: 0.13 });
    }
    for (let i = 0; i < 5; i++) p.body(poly([0.6 - i * 0.35, -0.95 + i * 0.03], [0.35 - i * 0.38, -1.45 + i * 0.06], [0.3 - i * 0.35, -0.95 + i * 0.05]), { x: 0.3 - i * 0.35, y: -1.1, r: 0.3, w: 0.04 });
    p.body((x) => blobPath(x, [[1.7, -0.25 - jaw], [1, -0.85], [0, -1.05], [-0.95, -0.7], [-1.1, 0.1], [-0.8, 0.8], [0.1, 1], [1, 0.9], [1.65, 0.45 + jaw], [0.7, 0.32], [0.3, 0.1], [0.8, -0.12]]), { r: 1.4 });
    for (let i = 0; i < 5; i++) {
      const u = 0.75 + i * 0.18;
      const open = jaw * i * 0.16 + i * 0.03;
      p.fill(poly([u, -0.14 - open], [u + 0.15, -0.18 - open], [u + 0.11, 0.12 - jaw * i * 0.2]), '#fff', 0.05);
      p.fill(poly([u, 0.34 + open], [u + 0.15, 0.38 + open], [u + 0.09, 0.1 + jaw * i * 0.2]), '#fff', 0.05);
    }
    p.eye(0.65, -0.52, 0.17); p.eye(0.2, -0.62, 0.12); p.eye(-0.12, -0.55, 0.08);
  },
  nebula(p, c, t) { cloud(c, t, 175, 215, 11, 16); },
  bigNebula(p, c, t) { cloud(c, t, 312, 24, 37, 34); },
  cluster(p, c, t) {
    halo(c, 1.5, [[0, 'hsl(215 100% 74% / .5)'], [1, 'hsl(215 100% 50% / 0)']]);
    for (let i = 0; i < 90; i++) {
      const a = hash(i, 8) * TAU;
      const d = hash(i, 8, 1) ** 1.7 * 1.15;
      const k = 0.5 + 0.5 * sin(TAU * (t + hash(i, 8, 2)));
      p.dot(cos(a) * d, sin(a) * d, 0.02 + 0.045 * hash(i, 8, 3), hsl([210, 45, 15, 195][i % 4], 100, 78 + 14 * k), i % 6 ? 0 : 0.2);
    }
  },
  galaxy(p, c, t) {
    c.save(); c.rotate(-0.35); c.scale(1, 0.52);
    halo(c, 2.3, [[0, 'hsl(40 100% 86% / .95)'], [0.12, 'hsl(36 100% 70% / .65)'], [0.4, 'hsl(262 90% 60% / .3)'], [1, 'hsl(225 90% 50% / 0)']]);
    c.globalCompositeOperation = 'lighter';
    for (let arm = 0; arm < 4; arm++) {
      for (let i = 0; i < 130; i++) {
        const u = i / 130;
        const a = arm * (PI / 2) + u * 5 + t * (PI / 2) + (hash(i, 0) - 0.5) * 0.5;
        const d = 0.14 + u * 2;
        c.fillStyle = hsl(i % 2 ? 205 : 305 - u * 70, 100, 76, 0.75 * (1 - u * 0.6));
        c.beginPath(); c.arc(cos(a) * d, sin(a) * d, 0.02 + 0.05 * hash(i, 0, 3) * (1 - u * 0.5), 0, TAU); c.fill();
      }
    }
    c.restore();
    c.globalCompositeOperation = 'source-over';
  },
  blackhole(p, c, t) {
    const disk = (from, to, alpha) => {
      for (let i = 0; i < 5; i++) {
        p.line((x) => x.ellipse(0, 0, 1.25 + i * 0.25, (1.25 + i * 0.25) * 0.26, -0.18, from, to), { color: hsl(16 + i * 7, 100, 72 - i * 7, alpha * (1 - i * 0.13)), w: 0.12, glow: 0.2 });
      }
    };
    halo(c, 2.4, [[0, 'hsl(18 100% 55% / .5)'], [1, 'hsl(350 100% 40% / 0)']]);
    disk(PI, TAU, 0.85);
    p.fill(circle(0, 0, 0.92), '#000');
    p.line(circle(0, 0, 0.98), { color: 'hsl(36 100% 78%)', w: 0.06, glow: 0.5 });
    disk(0, PI, 0.95);
    const a = t * TAU;
    p.dot(cos(a) * 1.7, sin(a) * 0.42 - cos(a) * 0.3, 0.07, '#fff', 0.4);
  },
};
