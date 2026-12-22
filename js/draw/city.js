import { TAU } from '../util.js';
import { box, poly, circle } from './pen.js';

const { sin, cos, PI } = Math;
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

/** 도로의 사람과 경찰차(옆에서 본 모습). 다른 도시 그림은 road.js, road2.js, town.js, town2.js 에 있다 */
export const cityArt = {
  person(p, c, t, v) { human(p, t, 0, 0, 1.02, v); },
  police(p, c, t) { sedan(p, t, { siren: true }); },
};
