/** 하수구 그림(sewer3.js, poses.js)이 함께 쓰는 작은 도구 */
import { TAU } from '../util.js';
import { curvePath } from './pen.js';

const { sin, cos, hypot, sqrt, max } = Math;

export const wave = (t, k = 0) => sin(TAU * (t + k));
export const open = (pts) => (x) => curvePath(x, pts);
export const ivory = (p) => p.pal.accent(48, 90);
export const withAlpha = (c, a, draw) => { const k = c.globalAlpha; c.globalAlpha = k * a; draw(); c.globalAlpha = k; };

/** 두 마디 다리의 관절 위치. bend 1 이면 관절이 뒤(-x)로 꺾인다 */
export function joint(a, b, len, bend) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = hypot(dx, dy) || 1;
  const h = sqrt(max(0, len * len - (d * d) / 4));
  return [(a[0] + b[0]) / 2 - (dy / d) * h * bend, (a[1] + b[1]) / 2 + (dx / d) * h * bend];
}

/** 걷는 발 끝: 들린 동안 앞으로 가고 땅에서는 뒤로 밀린다 */
export function step(x0, ground, t, k, stride, lift) {
  const a = TAU * (t + k);
  return [x0 - stride * cos(a), ground - max(0, sin(a)) * lift];
}

/** 테두리가 빛나는 팔다리. w 를 배열로 주면 마디마다 굵기가 달라진다 */
export function limb(p, pts, w, h = p.hue, tone = 'mid') {
  const ws = Array.isArray(w) ? w : pts.slice(1).map(() => w);
  const seg = (i) => (x) => { x.moveTo(pts[i][0], pts[i][1]); x.lineTo(pts[i + 1][0], pts[i + 1][1]); };
  ws.forEach((wi, i) => p.line(seg(i), { w: wi + 0.07, color: tone === 'dark' ? p.pal.mid(h) : p.pal.rim, glow: 0.05 }));
  ws.forEach((wi, i) => p.line(seg(i), { w: wi, color: p.pal[tone](h), glow: 0 }));
}

/** 점들을 지나는 매끈한 곡선 위의 점 (Catmull-Rom) */
export function smooth(pts, per = 5) {
  const out = [];
  const at = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < per; k++) {
      const s = k / per;
      const f = (j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * s + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * s * s + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * s ** 3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
