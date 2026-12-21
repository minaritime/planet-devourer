import { TAU } from '../util.js';
import { blobPath, oval, box, poly, circle } from './pen.js';

const { sin, cos, PI } = Math;
const WARM = 'hsl(46 100% 72%)';
const HEAD = '#fff6cf';
const BRAKE = 'hsl(352 100% 60%)';

const wheel = (p, x, y, r, t = 0) => {
  p.body(circle(x, y, r), { x, y, r, h: 220, w: 0.05 });
  p.line((c) => {
    for (let i = 0; i < 3; i++) {
      const a = -t * TAU + i * (PI / 1.5);
      c.moveTo(x, y);
      c.lineTo(x + cos(a) * r * 0.6, y + sin(a) * r * 0.6);
    }
  }, { w: 0.035, glow: 0 });
};
const lights = (p, xf, xb, y) => {
  p.dot(xf, y, 0.08, HEAD, 0.45);
  p.dot(xb, y, 0.07, BRAKE, 0.35);
};

function sedan(p, t, { siren = false } = {}) {
  p.body((c) => {
    c.moveTo(-1.5, 0.28); c.lineTo(-1.52, -0.05); c.quadraticCurveTo(-1.45, -0.2, -1.05, -0.24);
    c.quadraticCurveTo(-0.7, -0.72, -0.25, -0.74); c.lineTo(0.3, -0.74); c.quadraticCurveTo(0.7, -0.66, 0.92, -0.24);
    c.quadraticCurveTo(1.45, -0.18, 1.55, 0.05); c.lineTo(1.52, 0.28); c.closePath();
  }, { r: 1.3 });
  p.fill(poly([-0.82, -0.25], [-0.52, -0.6], [-0.05, -0.62], [-0.05, -0.25]), 'rgba(190,235,255,.55)');
  p.fill(poly([0.08, -0.62], [0.32, -0.62], [0.66, -0.25], [0.08, -0.25]), 'rgba(190,235,255,.72)');
  p.line((c) => { c.moveTo(-1.4, 0.05); c.lineTo(1.45, 0.05); }, { w: 0.03, glow: 0 });
  wheel(p, -0.9, 0.28, 0.25, t); wheel(p, 0.95, 0.28, 0.25, t);
  lights(p, 1.48, -1.48, -0.02);
  if (!siren) return;
  const on = t < 0.5;
  p.fill(box(-0.9, 0.02, 1.7, 0.18, 0.02), '#eef4ff');
  p.dot(-0.12, -0.86, 0.13, on ? 'hsl(355 100% 62%)' : 'hsl(355 60% 25%)', on ? 0.9 : 0);
  p.dot(0.2, -0.86, 0.13, on ? 'hsl(220 60% 28%)' : 'hsl(220 100% 66%)', on ? 0 : 0.9);
}

function human(p, t, x, y, k, variant = 0) {
  const s = sin(TAU * t + variant) * 0.32;
  const shirt = [48, 340, 190, 110][variant % 4];
  p.line((c) => {
    c.moveTo(x - 0.06 * k, y + 0.42 * k); c.lineTo(x - s * k, y + 1.1 * k);
    c.moveTo(x + 0.06 * k, y + 0.42 * k); c.lineTo(x + s * k, y + 1.1 * k);
  }, { w: 0.2 * k, color: p.pal.light(225), glow: 0.04 });
  p.line((c) => {
    c.moveTo(x, y - 0.2 * k); c.lineTo(x + 0.42 * k, y - (0.5 + s) * k);
    c.moveTo(x, y - 0.2 * k); c.lineTo(x - 0.4 * k, y - (0.45 - s) * k);
  }, { w: 0.14 * k, color: p.pal.accent(shirt, 62), glow: 0.04 });
  p.body(box(x - 0.24 * k, y - 0.36 * k, 0.48 * k, 0.88 * k, 0.18 * k), { x, y, r: 0.6 * k, h: shirt, w: 0.05 * k });
  p.body(circle(x, y - 0.68 * k, 0.29 * k), { x, y: y - 0.68 * k, r: 0.29 * k, h: 28, w: 0.05 * k });
  p.fill((c) => c.arc(x - 0.03 * k, y - 0.74 * k, 0.29 * k, PI * 0.95, PI * 1.95), p.pal.dark([20, 30, 260, 10][variant % 4]));
}

function rotor(p, x, y, w, t) {
  const k = cos(TAU * t * 2);
  p.line((c) => { c.moveTo(x - w * k, y); c.lineTo(x + w * k, y); }, { w: 0.05, glow: 0.15 });
  p.fill(oval(x, y, w, 0.05), 'rgba(200,240,255,.16)');
}

function copter(p, t, armed) {
  p.body(poly([-0.5, -0.2], [-1.8, -0.22], [-1.95, -0.55], [-1.75, -0.55], [-1.6, -0.05], [-0.5, 0.15]), { x: -1.2, r: 0.8 });
  rotor(p, -1.82, -0.36, 0.28, t + 0.2);
  p.body((c) => blobPath(c, [[1.1, 0.12], [0.75, -0.42], [0, -0.55], [-0.6, -0.35], [-0.65, 0.2], [0, 0.48], [0.8, 0.42]]), {});
  p.fill((c) => blobPath(c, [[1, 0.06], [0.68, -0.34], [0.22, -0.4], [0.24, 0.08], [0.7, 0.16]]), 'rgba(180,240,255,.75)');
  p.line((c) => {
    c.moveTo(0, -0.5); c.lineTo(0, -0.78); c.moveTo(-0.45, 0.74); c.lineTo(0.75, 0.74);
    c.moveTo(-0.15, 0.45); c.lineTo(-0.2, 0.74); c.moveTo(0.4, 0.45); c.lineTo(0.45, 0.74);
  }, { w: 0.06 });
  rotor(p, 0, -0.8, 1.7, t);
  if (!armed) return;
  p.body(box(-0.35, 0.2, 0.75, 0.22, 0.08), { y: 0.3, r: 0.4, h: 20 });
  p.dot(0.44, 0.31, 0.07, BRAKE, 0.3);
}

/** 건물: 폭, 높이, 창 배열만 바꾼다 */
function block(p, { w, h, cols, rows, base, seed = 1 }) {
  p.body(box(-w, base - h, w * 2, h, 0.05), { y: base - h / 2, r: h * 0.62, flat: true });
  p.windows(-w * 0.86, base - h + 0.1, w * 1.72, h - 0.25, cols, rows, p.mode === 'locked' ? 'hsl(46 40% 44%)' : WARM, seed);
  p.line((c) => { c.moveTo(w * 0.98, base - h + 0.04); c.lineTo(w * 0.98, base); }, { w: 0.03, glow: 0 });
}

export const cityArt = {
  cat(p, c, t) {
    const s = sin(TAU * t) * 0.28;
    p.line((x) => { x.moveTo(-0.7, 0); x.bezierCurveTo(-1.3, 0, -1.1, -0.8 + s * 0.3, -1.4, -0.95); }, { w: 0.13 });
    p.line((x) => {
      x.moveTo(-0.5, 0.2); x.lineTo(-0.5 - s, 0.8); x.moveTo(0.4, 0.2); x.lineTo(0.4 + s, 0.8);
      x.moveTo(-0.3, 0.2); x.lineTo(-0.3 + s, 0.8); x.moveTo(0.55, 0.2); x.lineTo(0.55 - s, 0.8);
    }, { w: 0.13 });
    p.body(oval(-0.05, 0.02, 0.82, 0.36), {});
    p.body((x) => blobPath(x, [[0.55, -0.55], [0.62, -1], [0.8, -0.78], [1, -0.78], [1.2, -1], [1.25, -0.5], [1.1, -0.18], [0.72, -0.18]]), { x: 0.9, y: -0.5, r: 0.45 });
    p.eye(1.02, -0.52, 0.1);
  },
  bin(p) {
    p.body(poly([-0.72, -0.6], [0.72, -0.6], [0.58, 1], [-0.58, 1]), {});
    p.line((x) => { for (const k of [-0.36, 0, 0.36]) { x.moveTo(k, -0.4); x.lineTo(k * 0.84, 0.82); } }, { w: 0.05, glow: 0.04 });
    p.body(box(-0.85, -0.82, 1.7, 0.24, 0.1), { y: -0.7, r: 0.8 });
    p.body(box(-0.22, -1, 0.44, 0.2, 0.08), { y: -0.9, r: 0.3 });
    p.fill(poly([0.3, -0.84], [0.42, -1.2], [0.68, -1.1], [0.66, -0.84]), p.pal.accent(60, 70));
  },
  person(p, c, t, v) { human(p, t, 0, 0, 1.02, v); },
  crowd(p, c, t) {
    const spots = [[-1.1, 0.12, 0.52, 0], [-0.62, -0.02, 0.56, 1], [-0.1, 0.1, 0.54, 2], [0.42, -0.04, 0.56, 3], [0.92, 0.1, 0.52, 1], [1.32, 0.02, 0.5, 2]];
    spots.forEach(([x, y, k, v], i) => human(p, t + i * 0.17, x, y, k, v));
  },
  moto(p, c, t) {
    wheel(p, -0.72, 0.45, 0.4, t); wheel(p, 0.8, 0.45, 0.4, t);
    p.line((x) => { x.moveTo(0.8, 0.45); x.lineTo(0.5, -0.5); x.lineTo(0.25, -0.55); }, { w: 0.09 });
    p.body((x) => blobPath(x, [[0.55, -0.32], [0, -0.4], [-0.55, -0.22], [-1, -0.3], [-0.6, 0.12], [0, 0.42], [0.42, 0.2]]), {});
    p.line((x) => { x.moveTo(-0.2, 0.42); x.lineTo(-1.1, 0.36); }, { w: 0.1, color: p.pal.accent(30, 62) });
    p.body((x) => blobPath(x, [[-0.4, -0.3], [-0.32, -0.95], [0.02, -1.05], [0.42, -0.62], [0.1, -0.58], [0, -0.3]]), { y: -0.7, r: 0.5, h: 340 });
    p.body(circle(0.02, -1.22, 0.27), { y: -1.22, r: 0.27, h: 210 });
    p.dot(0.66, -0.38, 0.1, HEAD, 0.6);
  },
  stall(p, c, t) {
    p.body(box(-1.15, -0.1, 2.3, 0.85, 0.05), { y: 0.3 });
    p.line((x) => { x.moveTo(-1.1, -0.7); x.lineTo(-1.1, 0); x.moveTo(1.1, -0.7); x.lineTo(1.1, 0); }, { w: 0.07 });
    p.fill(box(-1.05, -0.62, 2.1, 0.55, 0), 'hsl(38 100% 60% / .42)');
    for (let i = 0; i < 6; i++) {
      const a = -1.32 + i * 0.44;
      p.body((x) => {
        x.moveTo(a * 0.92, -1.12); x.lineTo((a + 0.44) * 0.92, -1.12); x.lineTo(a + 0.44, -0.66);
        x.quadraticCurveTo(a + 0.22, -0.46, a, -0.66); x.closePath();
      }, { y: -0.9, r: 0.5, h: i % 2 ? 48 : 8, w: 0.035 });
    }
    for (const x0 of [-0.7, 0, 0.7]) p.dot(x0, -0.36, 0.09, WARM, 0.5);
    for (const s of [0, 0.4]) {
      p.line((x) => { x.moveTo(-0.4 + s, -0.12); x.quadraticCurveTo(-0.5 + s + sin(TAU * t + s) * 0.12, -0.35, -0.35 + s, -0.6); }, { w: 0.03, color: 'rgba(255,255,255,.5)', glow: 0 });
    }
    wheel(p, -0.7, 0.8, 0.2); wheel(p, 0.7, 0.8, 0.2);
  },
  parked(p) { sedan(p, 0); },
  car(p, c, t) { sedan(p, t); },
  police(p, c, t) { sedan(p, t, { siren: true }); },
  garbage(p, c, t) {
    p.body((x) => blobPath(x, [[-1.75, 0.35], [-1.75, -0.7], [-1.3, -1.12], [0.3, -1.12], [0.5, -0.9], [0.5, 0.4]]), { x: -0.6, r: 1.3 });
    for (let i = 0; i < 4; i++) p.line((x) => { x.moveTo(-1.35 + i * 0.45, -1); x.lineTo(-1.35 + i * 0.45, 0.35); }, { w: 0.05, glow: 0.03 });
    p.body((x) => {
      x.moveTo(0.55, 0.5); x.lineTo(0.55, -0.72); x.lineTo(1.2, -0.72);
      x.quadraticCurveTo(1.55, -0.3, 1.62, 0.1); x.lineTo(1.62, 0.5); x.closePath();
    }, { x: 1.1, r: 0.9, h: 170 });
    p.fill(poly([0.72, -0.56], [1.14, -0.56], [1.42, -0.12], [0.72, -0.12]), 'rgba(190,235,255,.7)');
    p.body(box(-1.8, 0.35, 3.4, 0.22, 0.05), { y: 0.45, r: 1.6 });
    for (const x0 of [-1.2, -0.62, 1.05]) wheel(p, x0, 0.6, 0.3, t);
    lights(p, 1.56, -1.76, 0.24);
    p.dot(-0.2, -1.24, 0.12, t < 0.5 ? 'hsl(38 100% 62%)' : 'hsl(38 70% 34%)', t < 0.5 ? 0.8 : 0);
  },
  bus(p, c, t) {
    p.body(box(-2, -0.82, 4, 1.35, 0.18), { r: 1.7 });
    for (let i = 0; i < 6; i++) p.fill(box(-1.85 + i * 0.52, -0.62, 0.44, 0.5, 0.05), i % 4 === 1 ? WARM : 'rgba(190,235,255,.66)');
    p.fill(box(1.38, -0.62, 0.5, 0.72, 0.05), 'rgba(200,240,255,.8)');
    p.line((x) => { x.moveTo(-1.95, 0.08); x.lineTo(1.95, 0.08); }, { w: 0.09 });
    wheel(p, -1.2, 0.55, 0.28, t); wheel(p, 1.15, 0.55, 0.28, t);
    lights(p, 1.94, -1.94, 0.3);
  },
  truck(p, c, t) {
    p.body(box(-2.25, -1.05, 3.05, 1.45, 0.08), { x: -0.7, r: 1.5 });
    p.line((x) => { for (let i = 1; i < 7; i++) { x.moveTo(-2.25 + i * 0.436, -0.92); x.lineTo(-2.25 + i * 0.436, 0.26); } }, { w: 0.035, glow: 0 });
    p.body((x) => {
      x.moveTo(0.95, 0.5); x.lineTo(0.95, -0.85); x.lineTo(1.55, -0.85);
      x.quadraticCurveTo(1.8, -0.2, 2.2, -0.12); x.lineTo(2.25, 0.5); x.closePath();
    }, { x: 1.6, r: 0.9, h: 200 });
    p.fill(poly([1.1, -0.68], [1.48, -0.68], [1.68, -0.18], [1.1, -0.18]), 'rgba(190,235,255,.75)');
    p.body(box(-2.25, 0.38, 4.5, 0.16, 0.04), { y: 0.45, r: 2 });
    for (const x0 of [-1.8, -1.25, 0.85, 1.75]) wheel(p, x0, 0.6, 0.29, t);
    lights(p, 2.2, -2.22, 0.24);
  },
  overpass(p) {
    p.body(box(-1.75, -0.65, 3.5, 0.32, 0.05), { y: -0.5, r: 1.6 });
    p.line((x) => {
      x.moveTo(-1.7, -1); x.lineTo(1.7, -1);
      for (let i = 0; i <= 12; i++) { x.moveTo(-1.7 + i * 0.283, -1); x.lineTo(-1.7 + i * 0.283, -0.65); }
    }, { w: 0.04 });
    for (const x0 of [-1.25, 1.02]) p.body(box(x0, -0.33, 0.25, 1.33, 0.03), { x: x0, y: 0.3, r: 0.8 });
    p.body(poly([-1.05, -0.33], [-0.3, 1], [-0.62, 1], [-1.38, -0.2]), { y: 0.3, r: 1 });
    for (let i = 0; i < 6; i++) p.line((x) => { x.moveTo(-1.06 + i * 0.12, -0.1 + i * 0.2); x.lineTo(-0.88 + i * 0.12, -0.1 + i * 0.2); }, { w: 0.04, glow: 0 });
  },
  gas(p) {
    p.body(box(-1.5, -0.95, 3, 0.36, 0.06), { y: -0.8, r: 1.4 });
    p.line((x) => { x.moveTo(-1.45, -0.68); x.lineTo(1.45, -0.68); }, { color: '#fff8d8', w: 0.06, glow: 0.4 });
    for (const x0 of [-1.1, 0.95]) p.body(box(x0, -0.6, 0.16, 1.6, 0.03), { x: x0, r: 0.8 });
    for (const x0 of [-0.55, 0.25]) {
      p.body(box(x0, 0.1, 0.42, 0.9, 0.06), { x: x0 + 0.2, y: 0.5, r: 0.5, h: 200 });
      p.fill(box(x0 + 0.08, 0.2, 0.26, 0.22, 0.03), WARM);
    }
    p.body(box(1.3, -1.6, 0.4, 0.62, 0.05), { x: 1.5, y: -1.3, r: 0.4, h: 48 });
  },
  armored(p, c, t) {
    p.body((x) => { x.moveTo(-1.35, 0.3); x.lineTo(-1.15, -0.42); x.lineTo(0.85, -0.42); x.lineTo(1.45, 0.02); x.lineTo(1.35, 0.34); x.closePath(); }, { r: 1.2 });
    p.body(box(-0.5, -0.78, 0.9, 0.36, 0.1), { y: -0.6, r: 0.5 });
    p.line((x) => { x.moveTo(0.35, -0.62); x.lineTo(1.35, -0.74); }, { w: 0.1 });
    for (const x0 of [-0.95, -0.32, 0.32, 0.95]) wheel(p, x0, 0.36, 0.27, t);
  },
  train(p, c, t) {
    for (const s of [-1.5, 1.5]) {
      p.body(box(s - 1.45, -0.72, 2.9, 1.3, 0.22), { x: s, r: 1.6 });
      for (let i = 0; i < 5; i++) p.fill(box(s - 1.28 + i * 0.52, -0.46, 0.4, 0.46, 0.06), 'rgba(255,238,170,.85)');
      p.line((x) => { x.moveTo(s - 1.4, 0.22); x.lineTo(s + 1.4, 0.22); }, { w: 0.08 });
      for (const k of [-0.9, 0.9]) wheel(p, s + k, 0.62, 0.2, t);
    }
    p.dot(2.9, 0.1, 0.1, HEAD, 0.8); p.dot(-2.9, 0.1, 0.09, BRAKE, 0.4);
    p.line((x) => { x.moveTo(-1.8, -0.75); x.lineTo(-1.5, -1.05); x.lineTo(-1.2, -0.75); }, { w: 0.05 });
  },
  house(p) {
    p.body(box(-0.8, -0.2, 1.6, 1.15, 0.03), { y: 0.3, h: 36 });
    p.body(box(0.42, -1, 0.22, 0.5, 0.02), { x: 0.5, y: -0.8, r: 0.3 });
    p.body(poly([-1.05, -0.15], [0, -1], [1.05, -0.15]), { y: -0.5 });
    p.fill(box(-0.6, 0.08, 0.42, 0.36, 0.02), WARM, 0.2); p.fill(box(0.22, 0.08, 0.42, 0.36, 0.02), WARM, 0.2);
    p.fill(box(-0.14, 0.42, 0.3, 0.53, 0.02), p.pal.dark(20));
  },
  shop(p) {
    p.body(box(-0.95, -0.95, 1.9, 1.95, 0.04), { r: 1.2 });
    p.windows(-0.85, -0.85, 1.7, 0.9, 4, 2, WARM, 2);
    p.fill(box(-0.88, 0.14, 1.76, 0.24, 0.04), p.pal.accent(330, 62), 0.4);
    p.fill(box(-0.8, 0.48, 0.95, 0.46, 0.02), 'rgba(190,240,255,.75)'); p.fill(box(0.3, 0.48, 0.42, 0.52, 0.02), p.pal.dark(265));
  },
  heli(p, c, t) { copter(p, t, false); },
  gunship(p, c, t) { copter(p, t, true); },
  plane(p, c, t) {
    p.body(poly([-1.5, -0.1], [-2.1, -0.95], [-1.75, -0.95], [-1.05, -0.18]), { x: -1.6, y: -0.5, r: 0.6 });
    p.body((x) => blobPath(x, [[2.05, 0.05], [1.65, -0.26], [0.5, -0.32], [-1.2, -0.28], [-2.05, -0.12], [-1.4, 0.2], [0.6, 0.3], [1.7, 0.26]]), { r: 1.7 });
    for (let i = 0; i < 11; i++) p.dot(1.15 - i * 0.22, -0.08, 0.05, WARM, 0.05);
    p.fill(poly([1.62, -0.18], [1.88, -0.05], [1.6, -0.02]), 'rgba(200,240,255,.9)');
    p.body(poly([0.45, 0.1], [-0.75, 0.95], [-1.05, 0.95], [-0.45, 0.08]), { y: 0.5, r: 0.8 });
    p.body(oval(-0.05, 0.5, 0.3, 0.13), { y: 0.5, r: 0.3 });
    p.dot(-0.95, 0.94, 0.07, t < 0.3 ? BRAKE : '#400', t < 0.3 ? 0.6 : 0);
  },
  apartment(p) {
    block(p, { w: 0.72, h: 2.9, cols: 4, rows: 12, base: 1.5, seed: 3 });
    p.body(box(-0.32, -1.62, 0.6, 0.24, 0.03), { y: -1.5, r: 0.4 });
  },
  building(p) {
    block(p, { w: 0.6, h: 3.3, cols: 5, rows: 16, base: 1.8, seed: 5 });
    p.line((x) => { x.moveTo(0.2, -1.5); x.lineTo(0.2, -2); }, { w: 0.05 });
    p.dot(0.2, -2.02, 0.07, BRAKE, 0.4);
  },
  skyscraper(p) {
    p.body(poly([-0.62, 2.3], [-0.62, -1.2], [-0.34, -1.75], [-0.2, -2.35], [0.2, -2.35], [0.34, -1.75], [0.62, -1.2], [0.62, 2.3]), { r: 2.2, flat: true });
    p.windows(-0.52, -1.15, 1.04, 3.3, 5, 20, p.mode === 'locked' ? 'hsl(200 35% 42%)' : 'hsl(200 100% 78%)', 4);
    p.line((x) => { x.moveTo(0, -2.35); x.lineTo(0, -2.65); }, { w: 0.05 });
    p.dot(0, -2.62, 0.07, BRAKE, 0.5);
  },
  stadium(p) {
    p.body((x) => { x.moveTo(-1.8, 0.7); x.lineTo(-1.6, -0.2); x.quadraticCurveTo(0, -0.62, 1.6, -0.2); x.lineTo(1.8, 0.7); x.closePath(); }, { r: 1.6 });
    p.fill(oval(0, -0.22, 1.42, 0.2), p.pal.accent(110, 46), 0.3);
    p.line((x) => { for (let i = 0; i <= 10; i++) { x.moveTo(-1.5 + i * 0.3, -0.05); x.lineTo(-1.68 + i * 0.336, 0.66); } }, { w: 0.045, glow: 0.05 });
    for (const x0 of [-1.6, 1.6]) {
      p.line((x) => { x.moveTo(x0, -0.2); x.lineTo(x0, -1); }, { w: 0.05 });
      p.fill(box(x0 - 0.2, -1.2, 0.4, 0.22, 0.04), HEAD, 0.6);
    }
  },
  tank(p, c, t) {
    p.body(box(-1.2, 0.02, 2.4, 0.56, 0.27), { y: 0.3, r: 1.2, h: 40 });
    for (let i = 0; i < 5; i++) wheel(p, -0.88 + i * 0.44, 0.32, 0.17, t);
    p.body((x) => { x.moveTo(-1.2, 0.02); x.lineTo(-1, -0.28); x.lineTo(1, -0.28); x.lineTo(1.32, 0.02); x.closePath(); }, { y: -0.1, r: 1.1 });
    p.body((x) => blobPath(x, [[-0.6, -0.3], [-0.5, -0.75], [0.3, -0.78], [0.55, -0.45], [0.45, -0.28]]), { y: -0.5, r: 0.6 });
    p.line((x) => { x.moveTo(0.45, -0.52); x.lineTo(1.7, -0.68); }, { w: 0.14 });
  },
  jet(p, c, t) {
    p.dot(-1.5, 0.02, 0.16 + 0.06 * sin(TAU * t * 2), 'hsl(28 100% 64%)', 0.9);
    p.body(poly([-1.05, -0.05], [-1.5, -0.75], [-1.15, -0.72], [-0.45, -0.12]), { x: -1.1, y: -0.4, r: 0.5 });
    p.body(poly([1.85, 0.06], [0.9, -0.2], [-1.2, -0.2], [-1.45, 0.02], [-1.2, 0.2], [0.8, 0.2]), { r: 1.4 });
    p.fill((x) => blobPath(x, [[1.05, -0.14], [0.7, -0.36], [0.25, -0.3], [0.3, -0.16]]), 'rgba(255,214,120,.85)');
    p.body(poly([0.4, 0.08], [-1, 0.72], [-1.2, 0.64], [-0.7, 0.06]), { y: 0.35, r: 0.8 });
  },
  tower(p, c, t) {
    p.body(poly([-0.5, 2.6], [-0.18, 0.2], [-0.14, -1.2], [0.14, -1.2], [0.18, 0.2], [0.5, 2.6]), { r: 2.2, flat: true });
    p.line((x) => {
      for (let i = 0; i < 9; i++) {
        const y = 2.4 - i * 0.38;
        const w = 0.45 * (1 - i / 11);
        x.moveTo(-w, y); x.lineTo(w * 0.8, y - 0.38); x.moveTo(w, y); x.lineTo(-w * 0.8, y - 0.38);
      }
    }, { w: 0.03, glow: 0.05 });
    p.body((x) => blobPath(x, [[-0.72, -0.62], [-0.55, -0.98], [0.55, -0.98], [0.72, -0.62], [0.42, -0.32], [-0.42, -0.32]]), { y: -0.65, r: 0.7 });
    for (let i = 0; i < 7; i++) p.dot(-0.5 + i * 0.167, -0.64, 0.055, WARM, 0.25);
    p.body(oval(0, -1.3, 0.4, 0.16), { y: -1.3, r: 0.4 });
    p.line((x) => { x.moveTo(0, -1.45); x.lineTo(0, -2.85); }, { w: 0.08 });
    p.dot(0, -2.84, 0.1, t < 0.5 ? BRAKE : 'hsl(352 70% 32%)', t < 0.5 ? 0.9 : 0);
  },
};
