import { TAU, hash } from '../util.js';
import { blobPath, curvePath, ribbon, circle, oval, poly, hsl } from './pen.js';
import { monsterEye, BONE, FOOT_Y } from './monsterFish.js';
import { turnAround } from './jaws.js';
import { gait, stance, groundShadow, dust, backPlates } from './kaiju.js';

const { sin, cos, sqrt, max, PI } = Math;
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
  // 2단계: 종 모양 몸, 촉수 몇 가닥, 눈만 있는 기본 해파리
  const n = 5 + v.sub;
  p.c.save();
  p.c.rotate(cos(v.ang) * v.speed * 0.35);
  for (let i = 0; i < n; i++) arm(p, v, -0.7 + (i / (n - 1)) * 1.4, 0.25, PI / 2 + ((i / (n - 1)) - 0.5) * -0.5, 1.4 + 0.3 * sin(i * 2) + v.grow * 0.3, 0.07, i, 9);
  p.body((c) => {
    c.moveTo(-1.1 * s, 0.28); c.bezierCurveTo(-1.2 * s, -1.4, 1.2 * s, -1.4, 1.1 * s, 0.28);
    for (let i = 0; i < 6; i++) { const x1 = 1.1 * s - (i + 1) * (2.2 * s / 6); c.quadraticCurveTo(x1 + s * 0.18, 0.54, x1, 0.28); }
  }, { y: -0.25, r: 1.2, w: 0.06 });
  p.c.restore();
  p.c.save(); p.c.translate(0, -0.18); p.c.rotate(v.ang); p.eye(0, 0, 0.3); p.c.restore();
}

/** 빨판 달린 굵은 촉수. 땅(발바닥 높이) 아래로는 내려가지 않고 바닥을 따라 눕는다 */
function tentacle(p, v, x, y, a, len, w, i) {
  const pts = [];
  for (let j = 0; j <= 10; j++) {
    const u = j / 10;
    // 바깥쪽 촉수일수록 옆으로 뻗고 끝은 위로 말린다
    const side = Math.sign(cos(a)) || 1;
    const b = a - side * u * u * 1.5 + sin(v.t * 2.2 + i * 1.7 + u * 3.5) * 0.35 * u;
    pts.push([x + cos(b) * len * u - cos(v.ang) * v.speed * u * u, Math.min(FOOT_Y, y + sin(b) * len * u)]);
  }
  p.body((c) => blobPath(c, ribbon(pts, (u) => w * (1 - u * 0.8))), { x, y: y + 0.4, r: len, w: 0.04 });
  for (let j = 2; j < 10; j++) {
    const [px, py] = pts[j];
    const r = w * (1 - (j / 10) * 0.8) * 0.32;
    p.dot(px, py, r, hsl(v.hue + 30, 70, 85, 0.8), 0);
  }
}

/** 크라켄의 머리(외투막) */
function mantle(p, v) {
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const a = PI + (i / 20) * PI;
    const r = 1 + 0.03 * sin(v.t * 3);
    pts.push([cos(a) * 0.95 * r, -0.05 + sin(a) * 1.3 * r]);
  }
  // 옆지느러미
  for (const s of [-1, 1]) p.body(poly([s * 0.8, -0.9], [s * 1.25, -1.25 + sin(v.t * 3) * 0.08], [s * 0.88, -0.45]), { x: s, y: -0.9, r: 0.4, h: v.hue + 30, w: 0.035 });
  p.body((c) => {
    c.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) c.quadraticCurveTo(...pts[i - 1], (pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2);
    c.lineTo(...pts[pts.length - 1]);
    c.quadraticCurveTo(0.5, 0.55, 0, 0.5);
    c.quadraticCurveTo(-0.5, 0.55, ...pts[0]);
  }, { y: -0.4, r: 1.3, w: 0.06 });
}

/** 3단계: 형상이 분명한 크라켄. 큰 머리, 큰 눈, 빨판 달린 굵은 촉수 여덟 */
function kraken(p, v) {
  const n = 8;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    tentacle(p, v, -0.6 + u * 1.2, 0.3, PI / 2 - (u - 0.5) * 1.8, 1.2 + 0.15 * sin(i * 2.3) + v.sub * 0.1, 0.2, i);
  }
  mantle(p, v);
  for (let i = 0; i < 7; i++) p.dot(-0.5 + (i % 4) * 0.33, -1.0 + Math.floor(i / 4) * 0.35 + 0.1 * sin(i), 0.07, hsl(v.hue + 40, 100, 78), 0);
  p.c.save(); p.c.translate(0.2, -0.2); p.c.rotate(v.ang); p.eye(0, 0, 0.3); p.c.restore();
}

/** 촉수 하나를 점들로: 뿌리에서 위로 휘었다가 땅을 짚고 끝이 말린다 */
function legTentacle(v, root, side, reach, phase) {
  const g = gait(v);
  const s = sin(g.ph + phase);
  const lift = max(0, s) * 0.16 * g.k;
  const gx = root[0] + side * reach + s * 0.18 * g.k;
  const gy = FOOT_Y - 0.08 - lift;
  const P = [root, [root[0] + side * 0.55, root[1] - 0.12], [gx - side * 0.12, gy - 0.65], [gx, gy]];
  const pts = [];
  for (let j = 0; j <= 10; j++) {
    const u = j / 10;
    const m = 1 - u;
    pts.push([0, 1].map((k) => m * m * m * P[0][k] + 3 * m * m * u * P[1][k] + 3 * m * u * u * P[2][k] + u * u * u * P[3][k]));
  }
  const curl = sin(v.t * 2 + phase) * 0.05;
  pts.push([gx + side * 0.25, gy + 0.04], [gx + side * 0.45, gy - 0.1 + curl], [gx + side * 0.48, gy - 0.3 + curl]);
  return pts;
}

/** 등에 진 소용돌이 껍데기. 테두리를 따라 빛나는 등판이 솟는다 */
function shell(p, v, [cx, cy], r) {
  const rim = [];
  for (let i = 0; i < 7; i++) {
    const a = -2.75 + i * 0.36;
    rim.push({ x: cx + cos(a) * r * 0.92, y: cy + sin(a) * r * 0.92, nx: cos(a), ny: sin(a), s: 0.34 + 0.16 * sin(i * 0.9 + 0.4) });
  }
  backPlates(p, v, rim, v.hue + 50);
  p.body(circle(cx, cy, r), { x: cx, y: cy, r, h: v.hue + 25, w: 0.06 });
  // 껍데기 띠와 소용돌이
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.3;
    p.line((c) => { c.moveTo(cx + cos(a) * r * 0.3, cy + sin(a) * r * 0.3); c.quadraticCurveTo(cx + cos(a + 0.5) * r * 0.7, cy + sin(a + 0.5) * r * 0.7, cx + cos(a + 0.35) * r * 0.97, cy + sin(a + 0.35) * r * 0.97); }, { color: hsl(v.hue + 25, 60, 25, 0.55), w: 0.05, glow: 0 });
  }
  p.line((c) => {
    for (let j = 0; j <= 60; j++) {
      const th = (j / 60) * 3.4 * PI;
      const rr = r * 0.08 * Math.exp(th * 0.235);
      const x = cx + cos(th + 1) * rr;
      const y = cy + sin(th + 1) * rr;
      if (j) c.lineTo(x, y); else c.moveTo(x, y);
    }
  }, { color: hsl(v.hue + 40, 100, 80, 0.7), w: 0.04, glow: 0.1 });
}

/**
 * 4단계: 촉수를 다리 삼아 몸을 높이 들어 올린 거대 크라켄 괴수.
 * 등에 단단한 소용돌이 껍데기, 앞으로 치켜든 갈고리 촉수 둘, 큰 부리.
 */
function krakenKaiju(p, v) {
  const { bob } = gait(v);
  stance(p, v, 0.78);
  groundShadow(p, 0, 2.6);
  const lifted = (draw) => { p.c.save(); p.c.translate(0, bob); draw(); p.c.restore(); };
  const legs = [[-0.55, -1, 1.15, 0], [-0.25, -1, 0.75, PI], [0.1, 1, 0.7, 0], [0.45, 1, 1.1, PI], [-0.4, -1, 1.45, PI * 0.5], [0.3, 1, 1.4, PI * 1.5]];
  const drawLeg = ([x, side, reach, phase], far) => {
    const pts = legTentacle(v, [x, -0.6 + bob], side, reach, phase);
    const path = (c) => blobPath(c, ribbon(pts, (u) => 0.3 * (1 - u * 0.78)));
    p.body(path, { x, y: 0, r: 1.2, h: v.hue + (far ? -12 : 0), w: 0.045 });
    if (far) { p.fill(path, 'rgba(0,0,0,.3)'); return pts[10][0]; }
    for (let j = 4; j < pts.length - 1; j += 2) p.dot(pts[j][0] - side * 0.05, pts[j][1] + 0.07, 0.055, hsl(v.hue + 30, 70, 85, 0.8), 0);
    return pts[10][0];
  };
  lifted(() => {
    shell(p, v, [-0.55, -1.55], 0.95);
    // 앞으로 치켜든 두 갈고리 촉수
    [[0.55, 1.6, -2.05, 0], [0.35, 1.15, -2.4, 1.7]].forEach(([x, tx, ty, ph]) => {
      const sway = sin(v.t * 1.7 + ph) * 0.12;
      const pts = [];
      for (let j = 0; j <= 10; j++) {
        const u = j / 10;
        pts.push([x + (tx - x) * u + sin(u * PI) * 0.35, -0.75 + (ty + sway + 0.75) * u + sin(u * PI) * 0.15]);
      }
      p.body((c) => blobPath(c, ribbon(pts, (u) => 0.24 * (1 - u * 0.7))), { x: tx, y: ty, r: 1, w: 0.045 });
      const [ex, ey] = pts[10];
      p.fill(poly([ex - 0.08, ey + 0.04], [ex + 0.28, ey - 0.12], [ex + 0.1, ey + 0.12]), BONE);
    });
  });
  const feet = legs.slice(0, 2).concat(legs.slice(4)).map((l) => drawLeg(l, true));
  lifted(() => {
    p.body((c) => blobPath(c, [[1.1, -0.95], [0.95, -1.6], [0.3, -1.9], [-0.4, -1.7], [-0.68, -1.0], [-0.45, -0.42], [0.2, -0.3], [0.85, -0.5]]), { x: 0.25, y: -1.05, r: 1.1, w: 0.06 });
    for (let i = 0; i < 3; i++) p.line((c) => c.arc(0.2, -1.05, 0.45 + i * 0.16, -2.5, -1.2), { color: hsl(v.hue, 80, 85, 0.3), w: 0.03, glow: 0 });
    swallowed(p, v);
  });
  feet.push(...legs.slice(2, 4).map((l) => drawLeg(l, false)));
  lifted(() => {
    // 큰 부리: 아래 부리가 입꼬리를 중심으로 벌어진다
    const open = 0.1 + v.mouth * 0.45 + v.act * 0.25;
    const H = [0.62, -0.6];
    const turn = turnAround(H, open * 0.9);
    const horn = (path) => { p.fill(path, 'hsl(28 30% 20%)'); p.line(path, { color: 'hsl(40 45% 80%)', w: 0.03, glow: 0 }); };
    p.fill(poly(...[[0.62, -0.6], [0.95, -0.6], [1.02, -0.44], [0.66, -0.44]].map(turn)), '#14040e');
    horn(poly(...[[0.6, -0.62], [0.97, -0.6], [1.03, -0.42], [0.9, -0.48], [0.62, -0.46]].map(turn)));
    horn(poly([0.55, -0.8], [0.95, -0.82], [1.2, -0.68], [1.17, -0.48], [1.03, -0.58], [0.6, -0.6]));
    monsterEye(p, [0.66, -1.15], 0.15, v.hue);
  });
  dust(p, v, feet);
  p.c.restore();
}

/** 삼킨 먹이가 몸속에 잠깐 비친다 */
function swallowed(p, v) {
  v.bits.forEach((b, i) => p.dot(0.1 + sin(i * 2.4 + v.t) * 0.3, -1.0 + cos(i * 1.7 + v.t) * 0.25, 0.08 * b.life, hsl(b.hue, 90, 66, 0.8 * b.life), 0));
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
  // 2단계: 기본 해파리, 3단계: 크라켄, 4단계: 껍데기를 진 크라켄 괴수
  [cluster, bell, kraken, krakenKaiju, globe][form](p, v);
}
