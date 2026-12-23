import { TAU } from '../util.js';
import { hsl } from './pen.js';
import { FOOT_Y, BONE } from './monsterFish.js';

/**
 * 4단계 괴수들이 함께 쓰는 부위: 걸음, 발밑 그림자, 먼지, 굵은 다리, 빛나는 등판.
 * 모두 몸 반지름 1, 앞이 +x 인 좌표에서 그리고, 발바닥은 FOOT_Y 에 닿는다.
 */
const { sin, max, abs, hypot } = Math;

/** 걸음 주기. 서 있으면 숨쉬듯 조금만, 빠를수록 크게 디딘다 */
export function gait(v) {
  const k = 0.25 + v.speed * 0.75;
  const ph = v.t * (2.6 + v.speed * 2.4);
  return { k, ph, bob: -abs(sin(ph)) * 0.05 * k };
}

/**
 * 괴수 자세: 보는 쪽으로 뒤집고 k배로 줄인다. 발바닥 높이는 그대로 둔다.
 * 끝나면 반드시 p.c.restore() 한다.
 */
export function stance(p, v, k) {
  p.c.save();
  p.c.translate(0, FOOT_Y * (1 - k));
  p.c.scale(k * v.face, k);
}

/** 발밑 그림자: 무게가 땅을 누르는 느낌 */
export function groundShadow(p, x, w) {
  const { c } = p;
  c.save();
  c.translate(x, FOOT_Y + 0.02);
  c.scale(1, 0.16);
  const g = c.createRadialGradient(0, 0, 0.05, 0, 0, w);
  g.addColorStop(0, 'rgba(0,0,0,.55)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  p.fill((x0) => x0.arc(0, 0, w, 0, TAU), g);
  c.restore();
}

/** 걸을 때 발밑에서 이는 먼지 */
export function dust(p, v, xs) {
  if (v.speed < 0.15) return;
  xs.forEach((x, i) => {
    const u = (v.t * 1.4 + i * 0.37) % 1;
    p.dot(x - u * 0.45, FOOT_Y - u * 0.3, 0.06 + u * 0.14, `rgba(210,200,180,${(0.28 * (1 - u) * v.speed).toFixed(3)})`, 0);
  });
}

/**
 * 굵은 다리 하나. 넓적다리에서 무릎을 거쳐 땅을 짚는 넓은 발과 발톱.
 * far: 몸 건너편 다리(어둡게), fin: 팔꿈치 뒤 지느러미 색(물고기 괴수).
 */
export function limb(p, v, { hip, thick, phase, far = false, knee = 1, fin = null }) {
  const g = gait(v);
  const s = sin(g.ph + phase);
  const lift = max(0, s) * 0.14 * g.k;
  const hx = hip[0];
  const hy = hip[1] + g.bob;
  const fx = hx + s * 0.22 * g.k;
  const fy = FOOT_Y - lift;
  const kx = (hx + fx) / 2 + 0.16 * knee;
  const ky = (hy + fy) / 2;
  const t = thick;
  const path = (c) => {
    c.moveTo(hx - t, hy);
    c.quadraticCurveTo(kx - t * 0.95, ky, fx - t * 0.75, fy - 0.12);
    c.lineTo(fx - t * 0.85, fy);
    c.lineTo(fx + t * 1.25, fy);
    c.quadraticCurveTo(fx + t * 0.9, fy - 0.2, kx + t * 0.75, ky);
    c.quadraticCurveTo(hx + t * 1.1, hy + 0.1, hx + t, hy);
    c.closePath();
  };
  if (fin) {
    const fl = sin(v.t * 3 + phase) * 0.05;
    p.body((c) => { c.moveTo(kx - t * 0.6, ky - 0.15); c.lineTo(kx - t - 0.42, ky + 0.05 + fl); c.lineTo(kx - t - 0.2, ky + 0.2 + fl); c.lineTo(kx - t * 0.6, ky + 0.25); c.closePath(); }, { x: kx - t, y: ky, r: 0.4, h: fin, w: 0.03 });
  }
  p.body(path, { x: hx, y: (hy + fy) / 2, r: 0.7, h: v.hue + (far ? -12 : 6), w: 0.045 });
  if (far) p.fill(path, 'rgba(0,0,0,.32)');
  // 무릎과 발목의 갑옷 마디
  for (const [x, y, r] of [[kx, ky, t * 0.8], [(kx + fx) / 2 + 0.03, (ky + fy) / 2 + 0.05, t * 0.7]]) {
    p.line((c) => c.arc(x, y, r, 3.6, 5.8), { color: hsl(v.hue, 70, 20, 0.7), w: 0.03, glow: 0 });
  }
  for (const d of [0, 0.55, 1.05]) {
    const x = fx + t * (0.15 + d);
    p.fill((c) => { c.moveTo(x - 0.06, fy - 0.07); c.quadraticCurveTo(x + 0.14, fy - 0.08, x + 0.16, fy + 0.01); c.lineTo(x - 0.02, fy); c.closePath(); }, far ? 'hsl(40 20% 60%)' : BONE);
  }
  return fx;
}

/**
 * 등줄기 점들(머리에서 꼬리 쪽 순서)에서 위로 솟는 판 자리와 방향을 만든다.
 * size(u): 줄기를 따라 판의 크기
 */
export function alongSpine(pts, size) {
  return pts.map(([x, y], i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const len = hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const tx = (b[0] - a[0]) / len;
    const ty = (b[1] - a[1]) / len;
    return { x, y, nx: -ty, ny: tx, s: size(i / max(1, pts.length - 1)) };
  });
}

/**
 * 빛나는 등판. 몸보다 먼저 그려 뿌리가 몸속에 묻히게 한다.
 * 판은 가장자리가 들쭉날쭉한 잎 모양이고, 숨쉬듯 천천히 밝아졌다 어두워진다.
 */
export function backPlates(p, v, plates, glowHue) {
  plates.forEach(({ x, y, nx, ny, s }, i) => {
    const wx = -ny;
    const wy = nx;
    const at = (a, b) => [x + wx * a * s + nx * b * s, y + wy * a * s + ny * b * s];
    const shape = [[-0.34, -0.1], [-0.4, 0.42], [-0.2, 0.36], [-0.1, 1], [0.12, 0.5], [0.32, 0.58], [0.34, -0.1]].map(([a, b]) => at(a, b));
    const path = (c) => { shape.forEach((q, j) => (j ? c.lineTo(...q) : c.moveTo(...q))); c.closePath(); };
    const pulse = 0.55 + 0.45 * sin(v.t * 2 - i * 0.5);
    const tip = at(-0.1, 1);
    const g = p.c.createLinearGradient(x, y, tip[0], tip[1]);
    g.addColorStop(0, hsl(glowHue, 60, 22));
    g.addColorStop(0.55, hsl(glowHue, 90, 45 + pulse * 12));
    g.addColorStop(1, hsl(glowHue, 100, 78 + pulse * 10));
    p.fill(path, g);
    p.line(path, { color: hsl(glowHue, 100, 80, 0.55 + pulse * 0.4), w: 0.03, glow: 0.12 * pulse });
    p.line((c) => { c.moveTo(...at(0, 0.05)); c.lineTo(...at(-0.08, 0.8)); }, { color: hsl(glowHue, 100, 90, 0.5 * pulse), w: 0.025, glow: 0 });
  });
}

/** 몸을 덮은 큰 비늘(갑옷) 무늬 */
export function armorScales(p, v, cells, r) {
  for (const [x, y] of cells) p.line((c) => c.arc(x, y, r, 0.35, Math.PI - 0.35), { color: hsl(v.hue, 80, 82, 0.28), w: 0.028, glow: 0 });
}

/** 수평으로 이어진 배 갑판(악어 배처럼) */
export function bellyBands(p, v, from, to, n, lift = 0) {
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = from[0] + (to[0] - from[0]) * u;
    const y = from[1] + (to[1] - from[1]) * u;
    p.line((c) => { c.moveTo(x, y - 0.18 - lift); c.quadraticCurveTo(x + 0.06, y, x, y + 0.14); }, { color: hsl(v.hue + 20, 60, 85, 0.3), w: 0.025, glow: 0 });
  }
}
