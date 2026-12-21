import { TAU, rand } from '../util.js';

const MAX = 420;

/** 알갱이와 떠오르는 글자 */
export function createEffects() {
  let parts = [];
  let labels = [];
  return {
    get parts() { return parts; },
    get labels() { return labels; },
    clear() { parts = []; labels = []; },
    burst(x, y, r, hue, n = 10, power = 5) {
      for (let i = 0; i < n && parts.length < MAX; i++) {
        const a = rand(0, TAU);
        const v = rand(0.3, 1) * power * r;
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: r * rand(0.06, 0.18), hue: hue + rand(-15, 15), life: 1, fade: rand(1.4, 2.6), drag: 3 });
      }
    },
    /** 한 점으로 빨려 드는 알갱이 */
    suck(x, y, tx, ty, r, hue) {
      if (parts.length >= MAX) return;
      const t = 0.45;
      parts.push({ x, y, vx: (tx - x) / t, vy: (ty - y) / t, r, hue, life: 1, fade: 1 / t, drag: 0 });
    },
    mote(x, y, vx, vy, r, hue, fade = 0.7) {
      if (parts.length < MAX) parts.push({ x, y, vx, vy, r, hue, life: 1, fade, drag: 0.4 });
    },
    ring(x, y, r, hue, grow = 6) {
      parts.push({ x, y, vx: 0, vy: 0, r, hue, life: 1, fade: 1.7, drag: 0, ring: grow });
    },
    label(x, y, text, big = false) {
      labels.push({ x, y, text, big, life: 1 });
      if (labels.length > 8) labels.shift();
    },
    update(dt, up) {
      for (const p of parts) {
        p.life -= p.fade * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vy *= k;
        if (p.ring) p.r += p.r * p.ring * dt;
      }
      parts = parts.filter((p) => p.life > 0);
      for (const l of labels) { l.life -= dt * 0.8; l.y -= up * dt; }
      labels = labels.filter((l) => l.life > 0);
    },
  };
}
