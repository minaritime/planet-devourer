import { TAU, lerp } from '../util.js';
import { blobPath, hsl } from './pen.js';
import { FOOT_Y, BONE } from './monsterFish.js';
import { WALK, RUN, runAmount, moveAmount, gaitHz } from '../data/gait.js';

/**
 * 4단계 괴수들이 함께 쓰는 부위: 걸음, 발밑 그림자, 먼지, 근육 붙은 다리, 뿔, 빛나는 등판과 돛 지느러미.
 * 모두 몸 반지름 1, 앞이 +x 인 좌표에서 그리고, 발바닥은 FOOT_Y 에 닿는다.
 */
const { sin, cos, max, min, abs, hypot, PI } = Math;
const HORN_DARK = 'hsl(28 25% 15%)';
const HORN_TIP = 'hsl(40 40% 86%)';

/** 걸음 주기 0~1. 게임에서 쌓은 값(v.gait)이 있으면 그것을, 없으면(그림 모음) 시간으로 */
const phaseOf = (v) => v.gait ?? ((v.t * gaitHz(v.speed)) % 1);
const frac = (x) => x - Math.floor(x);
const ease = (q) => q * q * (3 - 2 * q);

/** 걷기에서 몸은 한 주기에 두 번 살짝 출렁이고, 갤럽에서는 뒷발로 찰 때 머리를 들고 앞발로 받을 때 숙이며 네 발이 뜰 때 솟는다 */
const WALK_BOB = 0.025;
const RUN_BOB = 0.09;
const RUN_PITCH = 0.1;
/** 내려앉을 때 몸이 눌리는 깊이, 공중에서 오르내림에 따라 머리를 드는 각도 */
const LAND_SQUASH = 0.22;
const AIR_TILT = 0.22;

/**
 * 몸통의 움직임(걸음에 따른 출렁임과 기울기, 내려앉은 뒤 눌림, 뛰어오를 때 기울기).
 * cx, cy 를 축으로 기울인다. airTilt 0 이면 공중 기울기를 쓰지 않는다(따로 기울이는 용).
 * @returns {{ bob: number, pitch: number, cx: number, cy: number, run: number }}
 */
export function bodyMotion(v, cx, cy, airTilt = AIR_TILT) {
  const ph = phaseOf(v);
  const run = runAmount(v.speed);
  const ground = (1 - (v.air ?? 0)) * moveAmount(v.speed);
  const walkBob = WALK_BOB * cos(4 * PI * ph);
  const runBob = RUN_BOB * cos(4 * PI * (ph - 0.2));
  const bob = lerp(walkBob, runBob, run) * ground + (v.land ?? 0) * LAND_SQUASH;
  const pitch = -RUN_PITCH * sin(2 * PI * ph) * run * ground + (v.air ?? 0) * (v.vy ?? 0) * airTilt;
  return { bob, pitch, cx, cy, run };
}

/** 몸 움직임 m 을 받은 점(어깨, 엉덩이 등) */
export function moved(m, [x, y]) {
  const dx = x - m.cx;
  const dy = y - m.cy;
  return [m.cx + dx * cos(m.pitch) - dy * sin(m.pitch), m.cy + dx * sin(m.pitch) + dy * cos(m.pitch) + m.bob];
}

/** 크라켄 촉수의 기는 주기(네 발 걸음새와 따로). 서 있으면 숨쉬듯 조금만, 빠를수록 크게 */
export function gait(v) {
  const k = 0.25 + v.speed * 0.75;
  const ph = v.t * (2.6 + v.speed * 2.4);
  return { k, ph, bob: -abs(sin(ph)) * 0.05 * k };
}

/** 괴수 자세: 보는 쪽으로 뒤집고 k배로 줄인다. 발바닥 높이는 그대로 둔다. 끝나면 p.c.restore() */
export function stance(p, v, k) {
  p.c.save();
  p.c.translate(0, FOOT_Y * (1 - k));
  p.c.scale(k * v.face, k);
}

/** 몸통만 걸음에 맞춰 들썩이며 그린다. m 은 bodyMotion 의 값(숫자면 위아래 출렁임만) */
export function lifted(p, m, draw) {
  p.c.save();
  if (typeof m === 'number') p.c.translate(0, m);
  else {
    p.c.translate(m.cx, m.cy + m.bob);
    p.c.rotate(m.pitch);
    p.c.translate(-m.cx, -m.cy);
  }
  draw();
  p.c.restore();
}

/** 발밑 그림자: 무게가 땅을 누르는 느낌 */
export function groundShadow(p, x, w, air = 0) {
  if (air >= 1) return;
  const { c } = p;
  c.save();
  c.translate(x, FOOT_Y + 0.02);
  c.scale(1, 0.16);
  const g = c.createRadialGradient(0, 0, 0.05, 0, 0, w);
  g.addColorStop(0, `rgba(0,0,0,${(0.55 * (1 - air)).toFixed(3)})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  p.fill((x0) => x0.arc(0, 0, w, 0, TAU), g);
  c.restore();
}

/** 걸을 때 발밑에서 이는 먼지 */
export function dust(p, v, xs) {
  if (v.speed < 0.15 || (v.air ?? 0) > 0.5) return;
  xs.forEach((x, i) => {
    const u = (v.t * 1.4 + i * 0.37) % 1;
    p.dot(x - u * 0.45, FOOT_Y - u * 0.3, 0.06 + u * 0.14, `rgba(210,200,180,${(0.28 * (1 - u) * v.speed).toFixed(3)})`, 0);
  });
}

/** a 에서 b 로 굵기가 wa 에서 wb 로 바뀌는 둥근 마디 윤곽 */
export function capsule(a, b, wa, wb) {
  const L = hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const tx = (b[0] - a[0]) / L;
  const ty = (b[1] - a[1]) / L;
  return [
    [a[0] - ty * wa, a[1] + tx * wa], [a[0] - tx * wa * 0.9, a[1] - ty * wa * 0.9], [a[0] + ty * wa, a[1] - tx * wa],
    [b[0] + ty * wb, b[1] - tx * wb], [b[0] + tx * wb * 0.9, b[1] + ty * wb * 0.9], [b[0] - ty * wb, b[1] + tx * wb],
  ];
}

/** 다리 마디 하나. far 면 몸 건너편이라 어둡게 */
export function part(p, v, pts, far, r) {
  const x = pts.reduce((s, q) => s + q[0], 0) / pts.length;
  const y = pts.reduce((s, q) => s + q[1], 0) / pts.length;
  const path = (c) => blobPath(c, pts);
  p.body(path, { x: x - r * 0.3, y: y - r * 0.3, r, h: v.hue + (far ? -12 : 6), w: 0.04 });
  if (far) p.fill(path, 'rgba(0,0,0,.32)');
}

/** 땅을 짚는 넓은 발과 갈고리 발톱 */
export function foot(p, v, [ax, ay], fx, fy, k, far) {
  part(p, v, [[ax - 0.13 * k, ay - 0.05 * k], [ax + 0.12 * k, ay - 0.07 * k], [fx + 0.34 * k, fy - 0.07 * k], [fx + 0.36 * k, fy], [fx - 0.22 * k, fy], [fx - 0.22 * k, fy - 0.08 * k]], far, 0.3 * k);
  for (const d of [0.08, 0.24, 0.4]) {
    const x = fx + d * k;
    const s = k * (d === 0.4 ? 1.15 : 1);
    p.fill((c) => { c.moveTo(x - 0.06 * s, fy - 0.09 * s); c.quadraticCurveTo(x + 0.14 * s, fy - 0.11 * s, x + 0.18 * s, fy + 0.01); c.lineTo(x - 0.02 * s, fy); c.closePath(); }, far ? 'hsl(40 20% 60%)' : BONE);
  }
}

/** 지느러미 다리: 마디 뒤쪽에 지느러미 살이 붙는다(물고기 괴수) */
export function finFringe(p, v, a, b, k, hue, phase) {
  const fl = sin(v.t * 3 + phase) * 0.04;
  const pts = [a, b, [b[0] - 0.3 * k, b[1] + 0.05 + fl], [(a[0] + b[0]) / 2 - 0.38 * k, (a[1] + b[1]) / 2 + fl], [a[0] - 0.22 * k, a[1] + 0.05]];
  p.body((c) => { pts.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.closePath(); }, { x: a[0] - 0.2, y: (a[1] + b[1]) / 2, r: 0.5 * k, h: hue, w: 0.03 });
  for (const q of pts.slice(2, 5)) p.line((c) => { c.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); c.lineTo(...q); }, { color: hsl(hue, 100, 85, 0.4), w: 0.02, glow: 0 });
}

/**
 * 걸음새에 맞춘 한 발의 앞뒤 자리(dx)와 들린 높이(lift). 땅을 딛는 동안은 앞에서 뒤로 밀려가고,
 * 드는 동안은 들어 올려 앞으로 내딛는다. 걷기와 달리기를 빠르기에 따라 섞는다.
 */
function footCycle(v, foot) {
  const ph = phaseOf(v);
  const one = (G) => {
    const u = frac(ph - G.offs[foot]);
    if (u < G.duty) return [G.len * (0.5 - u / G.duty), 0, 0];
    const q = (u - G.duty) / (1 - G.duty);
    return [G.len * (-0.5 + ease(q)), sin(PI * q) * G.lift, sin(PI * q)];
  };
  const w = one(WALK);
  const r = one(RUN);
  const run = runAmount(v.speed);
  const mv = moveAmount(v.speed);
  return { dx: lerp(w[0], r[0], run) * mv, lift: lerp(w[1], r[1], run) * mv, swing: lerp(w[2], r[2], run) * mv };
}

/**
 * 공중 자세(새, 익룡, 용 그림을 따름). 값은 어깨나 엉덩이에서 잰 마디 자리(k 기준), rot 는 발을 돌리는 각도, sx 는 발 좌우(−1 이면 뒤집어 발가락이 뒤로).
 * FLY: 날 때는 다리를 끌어올려 몸에 붙인다. 앞발은 가슴 밑에서 발가락이 앞아래를 향하게 오므리고(12/23 사용자 지적),
 *   뒷다리는 정강이와 발을 꼬리 쪽으로 뻗는다.
 * RISE: 뛰어오르는 동안 뒷다리는 땅을 찬 채 아래뒤로 뻗고, 앞다리는 접는다.
 * LAND: 땅에 가까워지며 떨어질 때는 새처럼 다리를 앞아래로 내밀어 받을 준비를 한다.
 */
const FLY_FORE = { elbow: [-0.26, 0.3], wrist: [0.1, 0.4], rot: 0.55, sx: 1 };
const RISE_FORE = { elbow: [-0.24, 0.32], wrist: [0.16, 0.34], rot: 0.7, sx: 1 };
const LAND_FORE = { elbow: [-0.1, 0.42], wrist: [0.26, 0.7], rot: 0.08, sx: 1 };
const FLY_HIND = { knee: [0.18, 0.3], hock: [-0.36, 0.44], ankle: [-0.58, 0.46], rot: -0.3, sx: -1 };
const RISE_HIND = { knee: [0.06, 0.42], hock: [-0.26, 0.7], ankle: [-0.4, 0.8], rot: -0.9, sx: -1 };
const LAND_HIND = { knee: [0.3, 0.36], hock: [0.12, 0.66], ankle: [0.22, 0.82], rot: 0, sx: 1 };
/** 떨어질 때 이 높이(몸 반지름 배)보다 낮으면 다리를 내밀기 시작한다 */
const LAND_REACH_ALT = 2.6;

const mixPt = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
function mixPose(a, b, t) {
  const out = {};
  for (const key of Object.keys(a)) out[key] = Array.isArray(a[key]) ? mixPt(a[key], b[key], t) : lerp(a[key], b[key], t);
  return out;
}

/** 공중에서 쓸 자세: 오를 때, 날 때, 내려앉기 직전을 위아래 빠르기와 높이로 섞는다 */
function airPose(v, fly, rise, land) {
  const vy = v.vy ?? 0;
  const rising = Math.min(1, max(0, -vy * 3));
  const falling = Math.min(1, max(0, vy * 3)) * Math.min(1, max(0, 1 - (v.alt ?? 9) / LAND_REACH_ALT));
  return mixPose(mixPose(fly, rise, rising), land, falling);
}

/** 땅 자세의 마디 g 에서 공중 자세의 마디(at 에서 d 만큼, k 배)로 v.air 만큼 옮긴다. 공중에선 천천히 흔들린다 */
function airJoint(v, g, at, d, k, phase) {
  const a = v.air ?? 0;
  if (a <= 0) return g;
  const sway = sin(v.t * 2.2 + phase) * 0.035 * k;
  return [lerp(g[0], at[0] + d[0] * k + sway, a), lerp(g[1], at[1] + d[1] * k + sway * 0.5, a)];
}

/** 발을 ank 를 축으로 돌리고(rot) 좌우를 sx 배로 그린다. 땅에서는 내딛는 동안 발끝이 조금 처진다 */
function footTurn(p, ank, rot, sx, draw) {
  if (rot === 0 && sx === 1) return draw();
  const { c } = p;
  c.save();
  c.translate(...ank);
  c.rotate(rot);
  c.scale(sx, 1);
  c.translate(-ank[0], -ank[1]);
  draw();
  c.restore();
}

/** 내딛는 발끝이 처지는 각도 */
const SWING_DROOP = 0.45;

/**
 * 앞다리: 두툼한 위팔(어깨 근육), 뒤로 꺾인 팔꿈치, 굵은 아래팔, 넓은 앞발.
 * at: 어깨, k: 크기, foot: 어느 발인지(LF 왼앞, RF 오른앞), m: 몸 움직임(bodyMotion), fin: 지느러미 살 색. 앞발 x 를 돌려준다.
 */
export function foreleg(p, v, { at, k = 1, foot: id = 'RF', m = null, far = false, fin = null }) {
  const air = v.air ?? 0;
  const fc = footCycle(v, id);
  const sh = m ? moved(m, at) : at;
  const gfx = at[0] + 0.12 * k + fc.dx * k;
  const gfy = FOOT_Y - fc.lift * k;
  const pose = airPose(v, FLY_FORE, RISE_FORE, LAND_FORE);
  const gWrist = [gfx - 0.04 * k, gfy - 0.22 * k];
  const wrist = airJoint(v, gWrist, sh, pose.wrist, k, id.length);
  const elbow = airJoint(v, [at[0] - 0.2 * k + fc.dx * 0.3 * k, sh[1] + (gWrist[1] - sh[1]) * 0.5 - fc.swing * 0.06 * k], sh, pose.elbow, k, id.length);
  const fx = wrist[0] + 0.04 * k;
  const fy = wrist[1] + 0.22 * k;
  if (fin) finFringe(p, v, elbow, wrist, k, fin, id.length);
  footTurn(p, wrist, lerp(fc.swing * SWING_DROOP, pose.rot, air), lerp(1, pose.sx, air), () => foot(p, v, wrist, fx, fy, k, far));
  part(p, v, capsule(elbow, wrist, 0.17 * k, 0.13 * k), far, 0.35 * k);
  part(p, v, capsule(sh, elbow, 0.3 * k, 0.19 * k), far, 0.45 * k);
  p.line((c) => c.arc(sh[0] - 0.02, sh[1] + 0.16 * k, 0.17 * k, 1.9, 3.6), { color: hsl(v.hue, 70, 20, 0.6), w: 0.03, glow: 0 });
  return fx;
}

/**
 * 뒷다리: 큰 넓적다리, 앞으로 나온 무릎, 뒤로 꺾인 발목(뒤꿈치를 든 다리), 넓은 뒷발.
 */
export function hindleg(p, v, { at, k = 1, foot: id = 'RH', m = null, far = false, fin = null }) {
  const air = v.air ?? 0;
  const fc = footCycle(v, id);
  const hip = m ? moved(m, at) : at;
  const gfx = at[0] + 0.1 * k + fc.dx * k;
  const gfy = FOOT_Y - fc.lift * k;
  const pose = airPose(v, FLY_HIND, RISE_HIND, LAND_HIND);
  const ph = id.length + 1;
  const knee = airJoint(v, [at[0] + 0.24 * k + fc.dx * 0.35 * k, hip[1] + 0.42 * k - fc.swing * 0.05 * k], hip, pose.knee, k, ph);
  const hock = airJoint(v, [gfx - 0.3 * k, gfy - 0.3 * k], hip, pose.hock, k, ph + 0.6);
  const ankle = airJoint(v, [gfx - 0.08 * k, gfy - 0.1 * k], hip, pose.ankle, k, ph + 1.2);
  const fx = ankle[0] + 0.08 * k;
  const fy = ankle[1] + 0.1 * k;
  if (fin) finFringe(p, v, knee, hock, k, fin, ph);
  footTurn(p, ankle, lerp(fc.swing * SWING_DROOP, pose.rot, air), lerp(1, pose.sx, air), () => foot(p, v, ankle, fx, fy, k, far));
  part(p, v, capsule(hock, ankle, 0.13 * k, 0.11 * k), far, 0.25 * k);
  part(p, v, capsule(knee, hock, 0.2 * k, 0.13 * k), far, 0.3 * k);
  part(p, v, capsule(hip, knee, 0.42 * k, 0.22 * k), far, 0.55 * k);
  p.line((c) => c.arc(hip[0] + 0.05, hip[1] + 0.12 * k, 0.26 * k, 0.6, 2.2), { color: hsl(v.hue, 70, 20, 0.55), w: 0.03, glow: 0 });
  return fx;
}

/** 뒤로 휜 뿔. 뿌리는 어둡고 끝은 뼈처럼 밝다 */
export function horn(p, base, ctrl, tip, w) {
  const L = hypot(tip[0] - base[0], tip[1] - base[1]) || 1;
  const nx = -(tip[1] - base[1]) / L;
  const ny = (tip[0] - base[0]) / L;
  const path = (c) => {
    c.moveTo(base[0] + nx * w, base[1] + ny * w);
    c.quadraticCurveTo(ctrl[0] + nx * w * 0.5, ctrl[1] + ny * w * 0.5, ...tip);
    c.quadraticCurveTo(ctrl[0] - nx * w * 0.5, ctrl[1] - ny * w * 0.5, base[0] - nx * w, base[1] - ny * w);
    c.closePath();
  };
  const g = p.c.createLinearGradient(...base, ...tip);
  g.addColorStop(0, HORN_DARK);
  g.addColorStop(0.6, 'hsl(32 25% 40%)');
  g.addColorStop(1, HORN_TIP);
  p.fill(path, g);
  p.line(path, { color: 'hsl(40 45% 78% / .8)', w: 0.022, glow: 0 });
}

/**
 * 등줄기 점들(머리에서 꼬리 쪽 순서)에서 위로 솟는 자리와 방향을 만든다.
 * size(u): 줄기를 따라 크기
 */
export function alongSpine(pts, size) {
  return pts.map(([x, y], i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const len = hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x, y, nx: (b[1] - a[1]) / len, ny: -(b[0] - a[0]) / len, s: size(i / max(1, pts.length - 1)) };
  }).map((q) => (q.ny > 0 ? { ...q, nx: -q.nx, ny: -q.ny } : q));
}

/** 빛나는 판 하나의 색: 뿌리는 어둡고 끝으로 갈수록 밝다. 숨쉬듯 밝아졌다 어두워진다 */
function glowFill(p, from, to, hue, pulse) {
  const g = p.c.createLinearGradient(...from, ...to);
  g.addColorStop(0, hsl(hue, 60, 22));
  g.addColorStop(0.55, hsl(hue, 90, 45 + pulse * 12));
  g.addColorStop(1, hsl(hue, 100, 78 + pulse * 10));
  return g;
}

/** 빛나는 등판(가장자리가 들쭉날쭉한 잎 모양). 몸보다 먼저 그려 뿌리를 묻는다 */
export function backPlates(p, v, plates, glowHue) {
  plates.forEach(({ x, y, nx, ny, s }, i) => {
    const at = (a, b) => [x - ny * a * s + nx * b * s, y + nx * a * s + ny * b * s];
    const shape = [[-0.34, -0.1], [-0.4, 0.42], [-0.2, 0.36], [-0.1, 1], [0.12, 0.5], [0.32, 0.58], [0.34, -0.1]].map(([a, b]) => at(a, b));
    const path = (c) => { shape.forEach((q, j) => (j ? c.lineTo(...q) : c.moveTo(...q))); c.closePath(); };
    const pulse = 0.55 + 0.45 * sin(v.t * 2 - i * 0.5);
    p.fill(path, glowFill(p, [x, y], at(-0.1, 1), glowHue, pulse));
    p.line(path, { color: hsl(glowHue, 100, 80, 0.55 + pulse * 0.4), w: 0.03, glow: 0.12 * pulse });
  });
}

/**
 * 등을 따라 이어진 돛 지느러미. 가시(빛나는 줄) 사이에 막이 있고 윗가장자리가 찢겨 있다.
 */
export function sailFin(p, v, spine, height, glowHue) {
  const pl = alongSpine(spine, height);
  const tips = pl.map(({ x, y, nx, ny, s }, i) => {
    const h = s * (1 + 0.1 * sin(i * 2.7 + v.t * 2));
    return [x + nx * h - ny * 0.08, y + ny * h + nx * 0.08];
  });
  const notch = tips.slice(1).map((t, i) => {
    const a = tips[i];
    const b = pl[i];
    return [(a[0] + t[0]) / 2 * 0.7 + b.x * 0.3, (a[1] + t[1]) / 2 * 0.7 + b.y * 0.3];
  });
  const path = (c) => {
    pl.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)));
    for (let i = tips.length - 1; i >= 0; i--) {
      c.lineTo(...tips[i]);
      if (i > 0) c.lineTo(...notch[i - 1]);
    }
    c.closePath();
  };
  const top = Math.min(...tips.map((t) => t[1]));
  const base = Math.max(...pl.map((q) => q.y));
  const pulse = 0.55 + 0.45 * sin(v.t * 2);
  p.fill(path, glowFill(p, [0, base], [0, top], glowHue, pulse));
  pl.forEach((q, i) => p.line((c) => { c.moveTo(q.x, q.y); c.lineTo(...tips[i]); }, { color: hsl(glowHue, 100, 85, 0.7), w: 0.03, glow: 0 }));
  p.line(path, { color: hsl(glowHue, 100, 80, 0.5 + pulse * 0.4), w: 0.03, glow: 0.12 * pulse });
}

/** 몸을 덮은 큰 비늘(갑옷) 무늬 */
export function armorScales(p, v, cells, r) {
  for (const [x, y] of cells) p.line((c) => c.arc(x, y, r, 0.35, Math.PI - 0.35), { color: hsl(v.hue, 80, 82, 0.28), w: 0.028, glow: 0 });
}
