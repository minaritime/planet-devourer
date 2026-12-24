import { TAU } from '../util.js';
import { blobPath, curvePath, oval, box, poly, circle } from './pen.js';

/**
 * 뒷골목은 위에서 내려다본다. 이 파일의 그림은 위에서 본 모습이고, 머리(앞)가 +x 쪽이다.
 * 게임에서 움직이는 방향으로 돌려서 그린다.
 * 돌지 않는 물건(static)은 위에서 조금 비스듬히 본다: 윗면과 아래쪽(+y)을 향한 앞면이 보인다.
 */
const { sin, cos, PI } = Math;
const SKIN = 26;
const SOJU = 'hsl(135 75% 48% / .9)';
const TAIL = 'hsl(352 100% 60%)';

/** 색 상태에 따라 밝기를 줄인 무채색 */
const DIM = { food: 1, locked: 0.5, danger: 0.55 };
const gray = (p, l, a = 1, h = 220, s = 10) => `hsl(${h} ${s}% ${l * DIM[p.mode]}% / ${a})`;

/** 정해진 세 색으로 칠한 덩어리 (검은 옷, 흰 봉투처럼 색상표에 없는 색) */
function paint(p, path, [c0, c1, c2], { x = 0, y = 0, r = 1, w = 0.04, glow = 0.08 } = {}) {
  const { c } = p;
  c.beginPath();
  path(c);
  const g = c.createRadialGradient(x + r * 0.1, y - r * 0.5, r * 0.05, x, y, r * 1.25);
  g.addColorStop(0, c0);
  g.addColorStop(0.45, c1);
  g.addColorStop(1, c2);
  c.fillStyle = g;
  c.fill();
  if (w > 0) p.line(path, { w, glow });
}

/** 바닥 그림자 */
const shadow = (p, x, y, a, b) => p.fill(oval(x, y, a, b), 'rgba(0,0,0,.4)');

/** 작은 글씨. 단위가 1이라 글꼴이 깨지지 않게 100배로 키워 쓴다 */
function label(p, text, x, y, size, color, { glow = 0, weight = 'bold' } = {}) {
  const { c } = p;
  c.save();
  c.scale(0.01, 0.01);
  c.font = `${weight} ${size * 100}px "Malgun Gothic", sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (glow) { c.shadowColor = color; c.shadowBlur = glow * 100; }
  c.fillStyle = color;
  c.fillText(text, x * 100, y * 100);
  c.restore();
}

/** 비스듬히 본 상자: 윗면(x, y, w, d) 아래에 높이 hgt 의 앞면 */
function crate(p, x, y, w, d, hgt, { h = p.hue, r = 0.05 } = {}) {
  const fy = y + d;
  p.body(box(x, fy, w, hgt, r * 0.6), { x: x + w / 2, y: fy + hgt / 2, r: Math.max(w, hgt) * 0.75, h, flat: true });
  p.fill(box(x, fy, w, hgt, r * 0.6), 'rgba(0,0,0,.22)');
  p.body(box(x, y, w, d, r), { x: x + w / 2, y: y + d / 2, r: Math.max(w, d) * 0.7, h });
  return fy;
}

/* ───────────── 사람 ───────────── */

/** 발: 걸음에 따라 앞뒤로 번갈아 나온다 */
function feet(p, s, { y = 0.27, reach = 0.42, spread = 0 } = {}) {
  for (const k of [-1, 1]) {
    const fx = k * s * reach;
    const fy = k * (y + spread);
    paint(p, oval(fx, fy, 0.19, 0.1), [gray(p, 40), gray(p, 18), gray(p, 6)], { x: fx, y: fy, r: 0.2, w: 0 });
  }
}

/** 팔: 어깨에서 손까지 비스듬한 소매. 손은 살색 */
function arm(p, side, swing, h, { out = 0.74, bare = false } = {}) {
  const sy = side * out;
  const hx = swing + 0.06;
  const hy = side * (out + 0.14);
  const len = Math.hypot(hx, hy - sy) / 2 + 0.12;
  const ang = Math.atan2(hy - sy, hx);
  const mx = hx / 2;
  const my = (sy + hy) / 2;
  p.body(oval(mx, my, len, 0.12, ang), { x: mx, y: my, r: 0.3, h: bare ? SKIN : h, w: 0.03 });
  if (!bare) p.fill(oval(mx, my, len, 0.12, ang), 'rgba(0,0,0,.25)');
  p.body(circle(hx + cos(ang) * 0.1, hy + sin(ang) * 0.1, 0.1), { x: hx, y: hy, r: 0.1, h: SKIN, w: 0, glow: 0 });
}

/** 몸통: 어깨가 넓고 앞뒤가 얇다. 가슴 쪽이 조금 둥글다 */
const torso = (p, h, rx = 0.3, ry = 0.84) => p.body((c) => blobPath(c, [
  [rx * 1.1, -ry * 0.75], [rx * 1.2, 0], [rx * 1.1, ry * 0.75], [rx * 0.3, ry * 1.04],
  [-rx, ry * 0.8], [-rx * 1.05, 0], [-rx, -ry * 0.8], [rx * 0.3, -ry * 1.04],
]), { r: 0.9, h });

/** 머리: 살색 원 위에 머리카락을 뒤쪽으로 덮어 앞에 얼굴 테두리만 보이게 */
function head(p, style, hairH = 230, x = 0.05) {
  p.body(circle(x, 0, 0.3), { x, r: 0.3, h: SKIN, w: 0 });
  const dark = [gray(p, 48, 1, hairH, 35), gray(p, 24, 1, hairH, 35), gray(p, 9, 1, hairH, 30)];
  if (style === 'long') {
    paint(p, (c) => blobPath(c, [[x + 0.22, -0.2], [x, -0.31], [x - 0.36, -0.27], [x - 0.55, -0.14], [x - 0.56, 0.14], [x - 0.36, 0.27], [x, 0.31], [x + 0.22, 0.2]]), dark, { x: x - 0.2, r: 0.5, w: 0.03 });
    p.line((c) => { for (const k of [-0.1, 0.06]) { c.moveTo(x + 0.1, k); c.quadraticCurveTo(x - 0.25, k * 1.6, x - 0.58, k * 2.2); } }, { color: gray(p, 45, 0.5, hairH, 30), w: 0.02, glow: 0 });
    return;
  }
  if (style === 'cap') {
    p.body((c) => c.ellipse(x + 0.28, 0, 0.2, 0.27, 0, -PI / 2, PI / 2), { x: x + 0.3, r: 0.25, h: 210, w: 0.03 });
    p.body(circle(x - 0.04, 0, 0.3), { x: x - 0.04, r: 0.3, h: 210, w: 0.035 });
    p.line((c) => { c.moveTo(x - 0.3, 0); c.lineTo(x + 0.22, 0); }, { color: 'rgba(0,0,0,.35)', w: 0.03, glow: 0 });
    p.dot(x - 0.04, 0, 0.04, gray(p, 80));
    return;
  }
  paint(p, (c) => c.ellipse(x - 0.05, 0, 0.29, 0.3, 0, 0, TAU), dark, { x: x - 0.05, r: 0.3, w: 0 });
  p.line((c) => c.ellipse(x - 0.05, 0, 0.29, 0.3, 0, 0, TAU), { color: gray(p, 70, 0.6, hairH, 30), w: 0.02, glow: 0 });
  p.line((c) => { c.moveTo(x - 0.3, -0.06); c.quadraticCurveTo(x - 0.05, -0.12, x + 0.18, -0.08); }, { color: gray(p, 50, 0.45, hairH, 25), w: 0.025, glow: 0 });
}

/** 행인 네 가지 */
const PEOPLE = [
  { coat: 222, hair: 'short', collar: true },
  { coat: 348, hair: 'long', hairH: 22, bag: 30 },
  { coat: 150, hair: 'short', pack: 205, hood: true },
  { coat: 24, hair: 'cap' },
];

function person(p, t, v) {
  const o = PEOPLE[v % PEOPLE.length];
  const s = sin(TAU * t);
  feet(p, s);
  torso(p, o.coat);
  arm(p, -1, -s * 0.3, o.coat);
  arm(p, 1, s * 0.3, o.coat);
  if (o.collar) {
    p.fill(poly([0.34, -0.17], [0.16, 0], [0.34, 0.17]), gray(p, 92));
    p.fill(poly([0.34, -0.04], [0.2, 0], [0.34, 0.04]), p.pal.accent(350, 50));
  }
  if (o.bag) {
    p.line((c) => { c.moveTo(0.22, -0.62); c.lineTo(-0.2, 0.66); }, { color: p.pal.dark(o.bag), w: 0.06, glow: 0 });
    p.body(box(-0.32, 0.62, 0.36, 0.26, 0.06), { x: -0.14, y: 0.75, r: 0.25, h: o.bag, w: 0.03 });
  }
  if (o.hood) p.body(oval(-0.22, 0, 0.17, 0.36), { x: -0.22, r: 0.3, h: o.coat, w: 0.03 });
  if (o.pack) {
    p.body(box(-0.58, -0.44, 0.34, 0.88, 0.1), { x: -0.41, r: 0.5, h: o.pack, w: 0.04 });
    p.line((c) => { c.moveTo(-0.52, -0.3); c.lineTo(-0.52, 0.3); }, { color: 'rgba(0,0,0,.4)', w: 0.03, glow: 0 });
  }
  head(p, o.hair, o.hairH);
}

/** 취객: 비틀거리며 소주병을 든다. 머리엔 넥타이 머리띠 */
function drunk(p, t) {
  const { c } = p;
  const s = sin(TAU * t);
  c.save();
  c.translate(0, sin(TAU * t + 0.8) * 0.14);
  c.rotate(sin(TAU * t) * 0.2 + sin(TAU * 2 * t) * 0.06);
  feet(p, s * 0.7, { spread: 0.1, reach: 0.34 });
  bottleArm(p, s);
  torso(p, 215, 0.32, 0.8);
  arm(p, -1, -s * 0.35, 215, { out: 0.8 });
  p.fill(poly([0.34, -0.2], [0.12, 0], [0.34, 0.2]), gray(p, 92));
  p.line((c2) => { c2.moveTo(0.3, 0.02); c2.quadraticCurveTo(0.12, 0.2, -0.05, 0.36); }, { color: p.pal.accent(355, 55), w: 0.07, glow: 0 });
  head(p, 'short', 230, 0.07);
  tieBand(p, t);
  p.dot(0.34, 0, 0.07, `hsl(352 95% 62% / ${0.75 * DIM[p.mode]})`, 0.2);
  c.restore();
}

/** 소주병 든 팔: 옆으로 벌려 흔든다 */
function bottleArm(p, s) {
  const hx = 0.32 + s * 0.08;
  const hy = 1.02;
  p.line((c) => { c.moveTo(0, 0.7); c.lineTo(hx, hy); }, { color: p.pal.mid(215), w: 0.22, glow: 0.04 });
  p.body(circle(hx, hy, 0.1), { x: hx, y: hy, r: 0.1, h: SKIN, w: 0.025 });
  p.fill(box(hx + 0.02, hy - 0.07, 0.44, 0.14, 0.06), SOJU, 0.1);
  p.fill(box(hx + 0.36, hy - 0.045, 0.14, 0.09, 0.03), 'hsl(140 60% 80% / .9)');
  p.fill(box(hx + 0.08, hy - 0.06, 0.14, 0.12, 0.01), 'rgba(255,255,255,.55)');
}

/** 넥타이를 머리에 묶은 띠, 뒤로 끝이 늘어진다 */
function tieBand(p, t) {
  const red = p.pal.accent(355, 58);
  p.line((c) => c.ellipse(0.07, 0, 0.27, 0.3, 0, PI * 0.55, PI * 1.45), { color: red, w: 0.05, glow: 0 });
  const sw = sin(TAU * t) * 0.1;
  p.fill((c) => { c.moveTo(-0.22, -0.05); c.quadraticCurveTo(-0.45, -0.1 + sw, -0.62, -0.18 + sw); c.lineTo(-0.58, -0.04 + sw); c.quadraticCurveTo(-0.42, 0, -0.22, 0.03); c.closePath(); }, red);
  p.fill((c) => { c.moveTo(-0.22, 0.02); c.quadraticCurveTo(-0.4, 0.12 - sw, -0.52, 0.24 - sw); c.lineTo(-0.44, 0.3 - sw); c.quadraticCurveTo(-0.32, 0.16, -0.2, 0.08); c.closePath(); }, red);
}

/** 건달: 검은 반팔에 문신한 팔, 짧은 스포츠머리, 오른손에 야구방망이 */
function thug(p, t) {
  const s = sin(TAU * t);
  feet(p, s * 0.8, { y: 0.32, reach: 0.38 });
  const coat = [gray(p, 34, 1, 275, 12), gray(p, 13, 1, 275, 14), gray(p, 3)];
  paint(p, oval(0, 0, 0.42, 0.98), coat, { r: 1, w: 0.06, glow: 0.14 });
  p.line((c) => { c.moveTo(-0.3, -0.6); c.quadraticCurveTo(-0.05, -0.75, 0.12, -0.62); c.moveTo(-0.3, 0.6); c.quadraticCurveTo(-0.05, 0.75, 0.12, 0.62); }, { color: gray(p, 55, 0.5), w: 0.025, glow: 0 });
  p.line((c) => c.ellipse(0.26, 0, 0.12, 0.24, 0, -PI * 0.45, PI * 0.45), { color: `hsl(46 100% 60% / ${DIM[p.mode]})`, w: 0.04, glow: 0.12 });
  arm(p, -1, -s * 0.22, 275, { out: 0.86, bare: true });
  tattoo(p, -s * 0.11, -0.93);
  bat(p, t);
  buzzHead(p);
}

function tattoo(p, x, y) {
  p.line((c) => { c.moveTo(x - 0.18, y - 0.04); c.quadraticCurveTo(x - 0.05, y + 0.08, x + 0.05, y - 0.05); c.quadraticCurveTo(x + 0.12, y - 0.1, x + 0.18, y + 0.03); }, { color: 'hsl(220 60% 25% / .8)', w: 0.035, glow: 0 });
}

/** 야구방망이: 툭툭 흔들며 앞쪽으로 든다 */
function bat(p, t) {
  const { c } = p;
  const hx = 0.36;
  const hy = 0.92;
  c.save();
  c.translate(hx, hy);
  c.rotate(-0.22 + sin(TAU * t) * 0.12);
  const wood = [p.pal.accent(34, 78), p.pal.accent(30, 52), p.pal.accent(26, 30)];
  paint(p, poly([0, -0.05], [0.55, -0.075], [0.98, -0.11], [1.06, -0.08], [1.06, 0.08], [0.98, 0.11], [0.55, 0.075], [0, 0.05]), wood, { x: 0.5, r: 0.5, w: 0.04, glow: 0.12 });
  p.fill(box(-0.04, -0.06, 0.24, 0.12, 0.03), gray(p, 12));
  c.restore();
  p.body(oval(0.06, 0.88, 0.32, 0.13, 0.25), { x: 0.06, y: 0.88, r: 0.3, h: SKIN, w: 0.03 });
  tattoo(p, 0.06, 0.88);
  p.body(circle(hx, hy, 0.11), { x: hx, y: hy, r: 0.11, h: SKIN, w: 0.025 });
}

function buzzHead(p) {
  const x = 0.05;
  p.body(circle(x, 0, 0.33), { x, r: 0.33, h: SKIN, w: 0.04 });
  p.fill(circle(x - 0.04, 0, 0.29), 'rgba(15,12,20,.55)');
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    const rr = 0.08 + (i % 4) * 0.05;
    p.dot(x - 0.04 + cos(a) * rr, sin(a) * rr, 0.012, 'rgba(0,0,0,.5)', 0);
  }
  p.line((c) => { c.moveTo(x - 0.16, -0.14); c.lineTo(x - 0.02, -0.2); }, { color: `hsl(350 60% 70% / ${0.7 * DIM[p.mode]})`, w: 0.025, glow: 0 });
}

/* ───────────── 동물 ───────────── */

/** 길고양이(치즈 태비): 대각선 다리가 함께 움직이고 꼬리를 흔든다 */
function cat(p, t) {
  const s = sin(TAU * t);
  const sway = sin(TAU * t + 1);
  for (const [px, py, k] of [[0.42, -0.25, 1], [0.42, 0.25, -1], [-0.48, -0.26, -1], [-0.48, 0.26, 1]]) {
    const x = px + k * s * 0.16;
    p.body(oval(x, py * 1.12, 0.1, 0.075), { x, y: py, r: 0.1, h: 40, w: 0.025, glow: 0.03 });
  }
  p.line((c) => curvePath(c, [[-0.62, 0], [-0.95, sway * 0.12], [-1.25, sway * 0.32], [-1.5, sway * 0.42 + 0.12]]), { color: p.pal.light(28), w: 0.15, glow: 0.12 });
  for (const u of [0.3, 0.6]) {
    p.dot(-0.62 - u * 0.85, sway * 0.32 * u * 1.3, 0.06, p.pal.dark(24), 0);
  }
  p.body((c) => blobPath(c, [[0.55, -0.24], [0.1, -0.29], [-0.4, -0.31], [-0.7, -0.18], [-0.72, 0.18], [-0.4, 0.31], [0.1, 0.29], [0.55, 0.24]]), { r: 0.8 });
  p.line((c) => {
    for (const x of [-0.5, -0.32, -0.14, 0.04, 0.22]) {
      c.moveTo(x - 0.04, -0.24); c.quadraticCurveTo(x + 0.06, 0, x - 0.04, 0.24);
    }
    c.moveTo(-0.6, 0); c.lineTo(0.4, 0);
  }, { color: 'rgba(60,20,0,.45)', w: 0.045, glow: 0 });
  catHead(p);
}

function catHead(p) {
  for (const k of [-1, 1]) {
    p.body(poly([0.56, k * 0.14], [0.6, k * 0.37], [0.8, k * 0.18]), { x: 0.62, y: k * 0.25, r: 0.2, w: 0.03 });
    p.fill(poly([0.6, k * 0.18], [0.62, k * 0.3], [0.74, k * 0.19]), `hsl(350 70% 72% / ${0.7 * DIM[p.mode]})`);
  }
  p.body((c) => blobPath(c, [[0.98, 0], [0.92, -0.17], [0.72, -0.25], [0.5, -0.18], [0.5, 0.18], [0.72, 0.25], [0.92, 0.17]]), { x: 0.72, r: 0.3 });
  p.fill(oval(0.92, 0, 0.08, 0.1), gray(p, 92, 0.85));
  p.dot(0.99, 0, 0.03, `hsl(350 80% 70% / ${DIM[p.mode]})`, 0);
  p.line((c) => { c.moveTo(0.56, 0); c.lineTo(0.7, 0); c.moveTo(0.58, -0.09); c.lineTo(0.68, -0.07); c.moveTo(0.58, 0.09); c.lineTo(0.68, 0.07); }, { color: 'rgba(60,20,0,.5)', w: 0.03, glow: 0 });
  for (const k of [-1, 1]) {
    p.dot(0.86, k * 0.13, 0.04, p.mode === 'danger' ? p.pal.eye : 'hsl(80 100% 62%)', 0.2);
    p.line((c) => { c.moveTo(0.94, k * 0.08); c.lineTo(1.18, k * 0.22); c.moveTo(0.94, k * 0.1); c.lineTo(1.12, k * 0.3); }, { color: 'rgba(255,255,255,.45)', w: 0.012, glow: 0 });
  }
}

/** 비둘기 한 마리: 날개에 검은 줄 두 개, 목은 초록·보라로 반짝, 꼬리 끝에 검은 띠 */
function pigeon(p, t) {
  const bob = sin(TAU * t * 2);
  const hx = 0.66 + Math.max(0, bob) * 0.12;
  p.body(poly([-0.5, -0.17], [-1.16, -0.27], [-1.22, 0], [-1.16, 0.27], [-0.5, 0.17]), { x: -0.85, r: 0.4, h: 228 });
  p.fill(poly([-1.02, -0.25], [-1.16, -0.27], [-1.22, 0], [-1.16, 0.27], [-1.02, 0.25]), 'rgba(5,8,20,.75)');
  p.body(oval(0, 0, 0.66, 0.42), { r: 0.7 });
  for (const k of [-1, 1]) pigeonWing(p, k);
  const neck = p.c.createLinearGradient(0.3, -0.3, 0.55, 0.3);
  neck.addColorStop(0, `hsl(150 90% 50% / ${0.65 * DIM[p.mode]})`);
  neck.addColorStop(1, `hsl(290 90% 60% / ${0.65 * DIM[p.mode]})`);
  p.fill(oval(0.44, 0, 0.18, 0.29), neck, 0.1);
  p.body(oval(hx, 0, 0.21, 0.18), { x: hx, r: 0.2, w: 0.035 });
  p.fill(poly([hx + 0.17, -0.05], [hx + 0.36, 0], [hx + 0.17, 0.05]), gray(p, 25));
  p.dot(hx + 0.2, 0, 0.035, gray(p, 92), 0);
  for (const k of [-1, 1]) p.dot(hx + 0.06, k * 0.15, 0.035, `hsl(25 100% 55% / ${DIM[p.mode]})`, 0.1);
}

function pigeonWing(p, k) {
  const wing = (c) => blobPath(c, [[0.38, k * 0.1], [0.32, k * 0.42], [-0.2, k * 0.44], [-0.72, k * 0.26], [-1.02, k * 0.06], [-0.6, k * 0.04], [-0.1, k * 0.06]]);
  p.body(wing, { x: -0.2, y: k * 0.25, r: 0.6, h: 222, w: 0.035 });
  p.line((c) => {
    for (const x of [-0.1, -0.34]) { c.moveTo(x + 0.05, k * 0.08); c.quadraticCurveTo(x - 0.04, k * 0.3, x + 0.02, k * 0.42); }
  }, { color: 'rgba(5,8,20,.85)', w: 0.07, glow: 0 });
  p.fill((c) => blobPath(c, [[-0.58, k * 0.06], [-0.62, k * 0.27], [-0.8, k * 0.2], [-1.02, k * 0.06]]), 'rgba(5,8,20,.6)');
}

/* ───────────── 탈것 ───────────── */

/** 위에서 본 바퀴: 가는 고무 띠 */
function tyre(p, x, y, len, wid) {
  p.fill(box(x - len / 2, y - wid / 2, len, wid, wid / 2), gray(p, 12));
  p.line((c) => { c.moveTo(x - len / 2 + 0.05, y); c.lineTo(x + len / 2 - 0.05, y); }, { color: gray(p, 40), w: wid * 0.3, glow: 0 });
}

/** 공공자전거(따릉이 느낌): 흰 차체에 초록 띠, 앞 바구니, 헬멧 쓴 사람 */
function bicycle(p, t) {
  const s = sin(TAU * t);
  tyre(p, -0.78, 0, 0.82, 0.1);
  tyre(p, 0.8, 0, 0.82, 0.1);
  p.line((c) => { c.moveTo(-0.95, 0); c.lineTo(0.6, 0); }, { color: gray(p, 88), w: 0.12, glow: 0.08 });
  p.line((c) => { c.moveTo(-0.6, 0); c.lineTo(0.3, 0); }, { color: p.pal.accent(150, 55), w: 0.06, glow: 0.1 });
  for (const k of [-1, 1]) {
    const kx = 0.02 + k * s * 0.2;
    p.body(oval((kx - 0.32) / 2, k * 0.22, 0.24, 0.1, k * 0.15), { x: kx / 2, y: k * 0.22, r: 0.25, h: 220, w: 0.03 });
    p.body(oval(kx + 0.04, k * 0.26, 0.09, 0.06), { x: kx, y: k * 0.26, r: 0.1, h: 225, w: 0.02 });
  }
  p.line((c) => { c.moveTo(0.52, -0.46); c.quadraticCurveTo(0.6, 0, 0.52, 0.46); }, { color: gray(p, 70), w: 0.07, glow: 0.06 });
  for (const k of [-1, 1]) p.fill(box(0.42, k * 0.46 - 0.05, 0.16, 0.1, 0.04), gray(p, 15));
  basket(p);
  for (const k of [-1, 1]) {
    p.line((c) => { c.moveTo(-0.12, k * 0.3); c.lineTo(0.48, k * 0.42); }, { color: p.pal.light(200), w: 0.09, glow: 0.04 });
    p.body(circle(0.5, k * 0.43, 0.055), { x: 0.5, y: k * 0.43, r: 0.055, h: SKIN, w: 0.02 });
  }
  // 1 = 0.71 m. 어깨 0.45 m, 헬멧 0.27 m(걷는 사람과 같은 실제 크기, 12/24)
  p.body(oval(-0.18, 0, 0.2, 0.32, 0), { x: -0.18, r: 0.32, h: 200 });
  helmet(p, -0.02, 0.19, p.pal.light(150));
  p.dot(-1.12, 0, 0.05, TAIL, 0.3);
}

function basket(p) {
  p.fill(box(0.66, -0.24, 0.36, 0.48, 0.05), gray(p, 22, 0.9));
  p.line((c) => {
    c.roundRect(0.66, -0.24, 0.36, 0.48, 0.05);
    for (const y of [-0.12, 0, 0.12]) { c.moveTo(0.66, y); c.lineTo(1.02, y); }
    for (const x of [0.78, 0.9]) { c.moveTo(x, -0.24); c.lineTo(x, 0.24); }
  }, { color: gray(p, 82), w: 0.025, glow: 0.04 });
}

/** 위에서 본 헬멧: 둥근 껍데기에 숨구멍 줄 */
function helmet(p, x, r, color, visor = false) {
  paint(p, circle(x, 0, r), [color, color, 'rgba(0,0,0,.85)'], { x, r, w: 0.035 });
  if (visor) p.fill((c) => c.ellipse(x + r * 0.35, 0, r * 0.62, r * 0.8, 0, -PI / 2, PI / 2), 'rgba(10,20,40,.85)');
  p.line((c) => {
    for (const k of [-0.4, 0, 0.4]) { c.moveTo(x - r * 0.75, k * r * 0.9); c.lineTo(x + r * 0.55, k * r * 0.7); }
  }, { color: 'rgba(0,0,0,.35)', w: 0.03, glow: 0 });
  p.fill(oval(x - r * 0.25, -r * 0.4, r * 0.35, r * 0.15, -0.3), 'rgba(255,255,255,.35)');
}

/** 배달 스쿠터: 앞 가림막, 백미러, 뒤에 커다란 배달통 */
function moto(p, t) {
  const jitter = sin(TAU * t * 3) * 0.008;
  tyre(p, 1.06, 0, 0.42, 0.14);
  p.body((c) => blobPath(c, [[1.12, 0], [0.92, -0.26], [0.55, -0.36], [0.1, -0.32], [-0.5, -0.28], [-0.95, -0.22], [-0.95, 0.22], [-0.5, 0.28], [0.1, 0.32], [0.55, 0.36], [0.92, 0.26]]), { r: 1 });
  p.fill((c) => blobPath(c, [[0.95, 0], [0.82, -0.18], [0.62, -0.25], [0.62, 0.25], [0.82, 0.18]]), 'hsl(195 70% 80% / .35)');
  p.dot(1.06, 0, 0.07, 'hsl(48 100% 85%)', 0.4);
  p.line((c) => { c.moveTo(0.52, -0.54); c.lineTo(0.56, 0.54); }, { color: gray(p, 55), w: 0.07, glow: 0.05 });
  for (const k of [-1, 1]) {
    p.line((c) => { c.moveTo(0.56, k * 0.4); c.lineTo(0.72, k * 0.48); }, { color: gray(p, 55), w: 0.03, glow: 0 });
    p.body(oval(0.75, k * 0.5, 0.06, 0.1), { x: 0.75, y: k * 0.5, r: 0.1, h: 220, w: 0.025 });
  }
  p.c.save();
  p.c.translate(0, jitter);
  for (const k of [-1, 1]) {
    p.body(oval(0.22, k * 0.24, 0.24, 0.1), { x: 0.22, y: k * 0.24, r: 0.25, h: 230, w: 0.03 });
    p.line((c) => { c.moveTo(-0.12, k * 0.28); c.lineTo(0.5, k * 0.45); }, { color: gray(p, 30), w: 0.09, glow: 0.04 });
    p.body(circle(0.52, k * 0.46, 0.055), { x: 0.52, y: k * 0.46, r: 0.055, h: 230, w: 0.02 });
  }
  // 1 = 0.76 m. 어깨 0.45 m, 헬멧 0.3 m
  paint(p, oval(-0.2, 0, 0.2, 0.3), [gray(p, 40), gray(p, 18), gray(p, 6)], { x: -0.2, r: 0.3, w: 0.04 });
  p.line((c) => { c.moveTo(-0.34, -0.19); c.lineTo(-0.34, 0.19); }, { color: `hsl(60 100% 60% / ${DIM[p.mode]})`, w: 0.04, glow: 0.15 });
  helmet(p, -0.02, 0.2, p.pal.light(p.hue), true);
  p.c.restore();
  deliveryBox(p);
}

function deliveryBox(p) {
  p.body(box(-1.32, -0.42, 0.68, 0.84, 0.08), { x: -0.98, r: 0.6, h: 355 });
  p.line((c) => { c.roundRect(-1.24, -0.34, 0.52, 0.68, 0.05); c.moveTo(-0.7, -0.12); c.lineTo(-0.7, 0.12); }, { color: 'rgba(0,0,0,.4)', w: 0.03, glow: 0 });
  p.fill(box(-1.15, -0.1, 0.3, 0.2, 0.03), gray(p, 92, 0.8));
  for (const k of [-1, 1]) p.dot(-1.33, k * 0.3, 0.05, TAIL, 0.35);
}

/** 폐지 리어카: 납작한 상자를 쌓아 끈으로 묶고, 앞 손잡이 사이에서 할머니가 끈다 */
function cart(p, t) {
  const s = sin(TAU * t);
  for (const k of [-1, 1]) tyre(p, -0.42, k * 0.74, 0.58, 0.14);
  p.fill(box(-1.3, -0.64, 1.55, 1.28, 0.04), gray(p, 28));
  for (const k of [-1, 1]) {
    p.line((c) => { c.moveTo(0.2, k * 0.5); c.lineTo(1.2, k * 0.5); }, { color: gray(p, 70), w: 0.07, glow: 0.06 });
  }
  p.line((c) => { c.moveTo(1.2, -0.56); c.lineTo(1.2, 0.56); }, { color: gray(p, 70), w: 0.09, glow: 0.06 });
  cardboard(p);
  puller(p, s);
}

const BOXES = [[-1.32, -0.66, 0.92, 0.7, -0.04, 34], [-0.48, -0.6, 0.78, 0.62, 0.06, 38], [-1.25, 0.02, 0.86, 0.64, 0.05, 30], [-0.5, 0.0, 0.8, 0.66, -0.05, 36], [-0.95, -0.34, 0.95, 0.72, 0.1, 33]];

function cardboard(p) {
  const { c } = p;
  for (const [x, y, w, d, rot, h] of BOXES) {
    c.save();
    c.translate(x + w / 2, y + d / 2);
    c.rotate(rot);
    p.body(box(-w / 2, -d / 2, w, d, 0.02), { r: w * 0.7, h, w: 0.03, glow: 0.04 });
    p.line((g) => { g.moveTo(-w / 2 + 0.05, 0); g.lineTo(w / 2 - 0.05, 0); g.moveTo(0, -d / 2 + 0.05); g.lineTo(0, -0.08); }, { color: 'rgba(60,30,0,.45)', w: 0.025, glow: 0 });
    c.restore();
  }
  p.line((g) => { g.moveTo(-1.1, -0.7); g.lineTo(-0.9, 0.7); g.moveTo(-0.15, -0.7); g.lineTo(0.05, 0.7); }, { color: gray(p, 88, 0.8), w: 0.035, glow: 0 });
}

function puller(p, s) {
  feet(p, s * 0.6, { y: 0.18, reach: 0.25 });
  for (const k of [-1, 1]) {
    p.line((c) => { c.moveTo(0.8, k * 0.32); c.lineTo(1.12, k * 0.32); }, { color: p.pal.light(100), w: 0.11, glow: 0.04 });
    p.body(circle(1.15, k * 0.32, 0.06), { x: 1.15, y: k * 0.32, r: 0.06, h: SKIN, w: 0.02 });
  }
  // 1 = 0.62 m. 어깨 0.45 m, 챙 모자 0.3 m
  p.body(oval(0.84, 0, 0.21, 0.36), { x: 0.84, r: 0.36, h: 100 });
  p.body(circle(0.92, 0, 0.24), { x: 0.92, r: 0.24, h: 45, w: 0.03 });
  p.body(circle(0.92, 0, 0.14), { x: 0.92, r: 0.14, h: 45, w: 0.02 });
}

/* ───────────── 골목에 놓인 물건 ───────────── */

/** 초록 바퀴 쓰레기통과 옆에 쌓인 종량제 봉투 */
function bin(p) {
  shadow(p, 0, 0.75, 1.45, 0.4);
  const fy = crate(p, -1.25, -1.0, 1.05, 0.85, 1.0, { r: 0.08 });
  p.line((c) => { c.moveTo(-1.18, -0.94); c.lineTo(-0.27, -0.94); }, { color: gray(p, 15), w: 0.1, glow: 0 });
  p.line((c) => { c.roundRect(-1.12, -0.78, 0.79, 0.52, 0.05); }, { color: 'rgba(0,0,0,.3)', w: 0.03, glow: 0 });
  p.line((c) => { c.roundRect(-1.12, fy + 0.15, 0.79, 0.6, 0.04); }, { color: 'rgba(0,0,0,.35)', w: 0.03, glow: 0 });
  label(p, '일반', -0.72, fy + 0.45, 0.2, gray(p, 95, 0.9));
  for (const [x, y, sc] of [[0.42, -0.35, 1], [0.95, 0.15, 0.9], [0.18, 0.4, 1.05], [-0.55, 0.82, 0.8]]) bag(p, x, y, sc);
}

/** 묶은 종량제 봉투: 불룩한 흰 비닐에 파란 글씨 띠, 위에 묶은 매듭 */
function bag(p, x, y, k) {
  const pts = [[0.4, -0.3], [0.18, -0.42], [-0.2, -0.4], [-0.42, -0.22], [-0.44, 0.2], [-0.3, 0.4], [0.1, 0.44], [0.4, 0.3], [0.46, 0]];
  const path = (c) => blobPath(c, pts.map(([a, b]) => [x + a * k, y + b * k]));
  const white = [gray(p, 98, 0.96, 210, 20), gray(p, 84, 0.94, 210, 15), gray(p, 56, 0.92, 210, 15)];
  paint(p, path, white, { x, y, r: 0.5 * k, w: 0.03 });
  p.line((c) => { c.moveTo(x - 0.36 * k, y + 0.12 * k); c.lineTo(x + 0.4 * k, y + 0.12 * k); }, { color: `hsl(215 90% 55% / ${DIM[p.mode]})`, w: 0.1 * k, glow: 0 });
  label(p, '종량제', x, y + 0.12 * k, 0.07 * k, gray(p, 98, 0.95));
  p.line((c) => {
    c.moveTo(x - 0.25 * k, y - 0.25 * k); c.quadraticCurveTo(x - 0.1 * k, y - 0.05 * k, x + 0.05 * k, y - 0.2 * k);
    c.moveTo(x + 0.15 * k, y + 0.3 * k); c.quadraticCurveTo(x + 0.25 * k, y + 0.2 * k, x + 0.32 * k, y + 0.32 * k);
  }, { color: 'rgba(110,120,140,.55)', w: 0.02, glow: 0 });
  for (const s of [-1, 1]) {
    const ex = x + s * 0.1 * k;
    const ey = y - 0.48 * k;
    paint(p, oval(ex, ey, 0.07 * k, 0.12 * k, s * 0.6), white, { x: ex, y: ey, r: 0.12 * k, w: 0.02 });
  }
  p.dot(x, y - 0.42 * k, 0.05 * k, gray(p, 70), 0);
}

/** 음료 자판기: 앞면에 캔 진열창, 버튼, 동전 넣는 곳, 꺼내는 곳. 앞 바닥에 불빛 */
function vending(p) {
  const lit = DIM[p.mode];
  const spill = p.c.createRadialGradient(-0.05, 1.0, 0.05, -0.05, 1.05, 0.95);
  spill.addColorStop(0, `hsl(190 100% 85% / ${0.32 * lit})`);
  spill.addColorStop(1, 'hsl(190 100% 70% / 0)');
  p.fill(oval(-0.05, 1.08, 1.05, 0.45), spill);
  const fy = crate(p, -0.85, -1.25, 1.7, 0.5, 1.95);
  p.line((c) => { for (const x of [-0.5, -0.1, 0.3]) { c.moveTo(x, -1.18); c.lineTo(x + 0.3, -1.18); } }, { color: 'rgba(0,0,0,.35)', w: 0.03, glow: 0 });
  p.fill(box(-0.85, fy, 1.7, 0.12, 0.02), p.pal.accent(p.hue, 55), 0.1);
  p.fill(box(-0.74, fy + 0.2, 1.06, 0.9, 0.04), `rgba(8,16,28,.9)`);
  p.line(box(-0.74, fy + 0.2, 1.06, 0.9, 0.04), { color: `hsl(190 100% 80% / ${0.8 * lit})`, w: 0.025, glow: 0.2 });
  cans(p, -0.68, fy + 0.26, lit);
  payPanel(p, 0.42, fy + 0.22, lit);
  p.fill(box(-0.62, fy + 1.4, 0.9, 0.26, 0.04), 'rgba(0,0,0,.65)');
  p.line((c) => { c.moveTo(-0.5, fy + 1.45); c.lineTo(0.16, fy + 1.45); }, { color: gray(p, 60), w: 0.03, glow: 0 });
}

const CAN_HUES = [355, 30, 200, 120, 48, 280];

function cans(p, x0, y0, lit) {
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 6; i++) {
      const x = x0 + i * 0.16 + 0.02;
      const y = y0 + row * 0.28;
      p.fill(box(x, y, 0.11, 0.17, 0.03), p.pal.accent(CAN_HUES[(i + row * 2) % 6], 58));
      p.fill(box(x + 0.02, y + 0.02, 0.025, 0.12, 0.01), 'rgba(255,255,255,.45)');
      p.dot(x + 0.055, y + 0.22, 0.022, `hsl(${(i + row) % 3 ? 130 : 0} 100% 60% / ${lit})`, 0.1);
    }
  }
}

function payPanel(p, x, y, lit) {
  p.fill(box(x, y, 0.34, 0.18, 0.02), 'rgba(0,10,0,.85)');
  label(p, '1200', x + 0.17, y + 0.09, 0.12, `hsl(120 100% 60% / ${lit})`, { glow: 0.05 });
  p.fill(box(x + 0.04, y + 0.3, 0.26, 0.2, 0.03), 'rgba(0,0,0,.6)');
  p.line((c) => { c.moveTo(x + 0.08, y + 0.4); c.lineTo(x + 0.26, y + 0.4); }, { color: `hsl(120 100% 60% / ${lit})`, w: 0.025, glow: 0.1 });
  p.fill(box(x + 0.13, y + 0.62, 0.08, 0.14, 0.02), 'rgba(0,0,0,.7)');
  p.dot(x + 0.17, y + 0.88, 0.05, p.pal.accent(30, 55), 0.05);
}

/** 평상: 나무 판자를 깐 낮은 마루. 장기판과 막걸리, 앞에 슬리퍼 */
function bench(p) {
  shadow(p, 0, 0.72, 1.6, 0.32);
  const fy = crate(p, -1.4, -0.85, 2.8, 1.3, 0.34, { r: 0.04 });
  for (const x of [-1.32, 1.12]) p.body(box(x, fy + 0.05, 0.2, 0.42, 0.02), { x: x + 0.1, y: fy + 0.25, r: 0.25, w: 0.03 });
  p.line((c) => {
    for (let i = 1; i < 7; i++) { const y = -0.85 + i * (1.3 / 7); c.moveTo(-1.32, y); c.lineTo(1.32, y); }
    c.roundRect(-1.32, -0.78, 2.64, 1.16, 0.02);
  }, { color: 'rgba(40,15,0,.5)', w: 0.03, glow: 0 });
  janggi(p, -0.55, -0.3);
  makgeolli(p, 0.7, -0.25);
  for (const [x, y, h] of [[-0.35, 1.0, 200], [-0.05, 1.04, 200], [0.6, 0.98, 120]]) {
    p.body(box(x, y - 0.08, 0.26, 0.15, 0.07), { x: x + 0.13, y, r: 0.15, h, w: 0.025, glow: 0.05 });
  }
}

function janggi(p, x, y) {
  p.body(box(x - 0.42, y - 0.36, 0.84, 0.72, 0.03), { x, y, r: 0.6, h: 45, w: 0.03 });
  p.line((c) => {
    for (let i = 1; i < 8; i++) { const gx = x - 0.42 + i * 0.105; c.moveTo(gx, y - 0.32); c.lineTo(gx, y + 0.32); }
    for (let j = 1; j < 7; j++) { const gy = y - 0.36 + j * 0.103; c.moveTo(x - 0.38, gy); c.lineTo(x + 0.38, gy); }
  }, { color: 'rgba(60,30,0,.6)', w: 0.012, glow: 0 });
  for (const [dx, dy, hue] of [[-0.2, -0.2, 355], [0.1, -0.1, 355], [0.2, 0.2, 130], [-0.1, 0.15, 130], [0.3, -0.25, 355]]) {
    p.dot(x + dx, y + dy, 0.045, p.pal.accent(hue, 55), 0.05);
  }
}

function makgeolli(p, x, y) {
  p.body(circle(x, y, 0.34), { x, y, r: 0.34, h: 0, w: 0.03 });
  p.fill(circle(x, y, 0.28), gray(p, 75, 0.6, 40, 20));
  for (const [dx, dy] of [[-0.12, -0.05], [0.12, 0.1]]) {
    p.fill(circle(x + dx, y + dy, 0.09), gray(p, 92, 0.9, 40, 30));
    p.line(circle(x + dx, y + dy, 0.09), { color: gray(p, 50), w: 0.015, glow: 0 });
  }
  p.fill(box(x + 0.4, y - 0.08, 0.36, 0.16, 0.05), gray(p, 94, 0.95));
  p.fill(box(x + 0.5, y - 0.08, 0.12, 0.16, 0), p.pal.accent(130, 50));
}

/** 의류수거함: 초록 철제 함, 위쪽 투입구, 흰 글씨 */
function clothesBin(p) {
  shadow(p, 0, 0.95, 1.0, 0.25);
  const fy = crate(p, -0.78, -1.25, 1.56, 0.5, 2.05, { r: 0.08 });
  p.line((c) => { c.moveTo(-0.7, -1.12); c.lineTo(0.7, -1.12); c.moveTo(-0.7, -0.98); c.lineTo(0.7, -0.98); }, { color: 'rgba(255,255,255,.18)', w: 0.03, glow: 0 });
  p.body(box(-0.55, fy + 0.14, 1.1, 0.5, 0.06), { y: fy + 0.39, r: 0.5, w: 0.035, flat: true });
  p.fill(box(-0.48, fy + 0.2, 0.96, 0.22, 0.04), 'rgba(0,0,0,.7)');
  p.line((c) => { c.moveTo(-0.3, fy + 0.53); c.lineTo(0.3, fy + 0.53); }, { color: gray(p, 85), w: 0.07, glow: 0.05 });
  const ink = gray(p, 97, 0.92);
  label(p, '의류수거함', 0, fy + 0.86, 0.24, ink);
  shirtIcon(p, -0.3, fy + 1.22, ink);
  label(p, '헌옷·신발', 0.22, fy + 1.22, 0.13, ink, { weight: 'normal' });
  p.line((c) => { c.roundRect(-0.62, fy + 1.45, 1.24, 0.5, 0.04); }, { color: 'rgba(0,0,0,.4)', w: 0.03, glow: 0 });
  p.fill(box(0.38, fy + 1.62, 0.12, 0.16, 0.03), gray(p, 70));
}

function shirtIcon(p, x, y, color) {
  p.fill(poly([x - 0.07, y - 0.12], [x - 0.17, y - 0.06], [x - 0.12, y + 0.01], [x - 0.08, y - 0.02], [x - 0.08, y + 0.13], [x + 0.08, y + 0.13], [x + 0.08, y - 0.02], [x + 0.12, y + 0.01], [x + 0.17, y - 0.06], [x + 0.07, y - 0.12], [x, y - 0.08]), color);
}

/** 가게 앞 A자 입간판: 검은 판에 네온 글씨, 테두리 전구가 돈다 */
function signboard(p, c, t) {
  shadow(p, 0, 0.95, 0.85, 0.2);
  for (const k of [-1, 1]) p.line((g) => { g.moveTo(k * 0.56, -0.95); g.lineTo(k * 0.64, -1.2); }, { color: gray(p, 45), w: 0.06, glow: 0 });
  const board = poly([-0.62, -0.95], [0.62, -0.95], [0.72, 0.92], [-0.72, 0.92]);
  p.body(board, { y: 0, r: 1.1, flat: true, w: 0.05 });
  p.fill(poly([-0.52, -0.82], [0.52, -0.82], [0.6, 0.8], [-0.6, 0.8]), 'rgba(6,4,10,.88)');
  p.line((g) => { g.moveTo(-0.66, -1.0); g.lineTo(0.66, -1.0); }, { color: gray(p, 60), w: 0.08, glow: 0 });
  const lit = DIM[p.mode];
  const neon = p.pal.accent(p.hue, 70);
  label(p, '영업중', 0, -0.5, 0.3, neon, { glow: 0.12 * lit });
  label(p, '삼겹살', 0, -0.06, 0.2, `hsl(48 100% 70% / ${lit})`, { glow: 0.06 * lit });
  label(p, '소주·맥주', 0, 0.24, 0.16, `hsl(190 100% 75% / ${lit})`, { glow: 0.05 * lit });
  label(p, '♥', 0, 0.55, 0.16, neon);
  bulbs(p, t, lit);
}

/** 판 테두리를 따라 도는 전구. 5칸마다 2개가 켜져 10프레임에 이어진다 */
function bulbs(p, t, lit) {
  const frame = Math.round(t * 10);
  const edge = [[-0.66, -0.9], [0.66, -0.9], [0.76, 0.86], [-0.76, 0.86]];
  let n = 0;
  for (let e = 0; e < 4; e++) {
    const [ax, ay] = edge[e];
    const [bx, by] = edge[(e + 1) % 4];
    const steps = e % 2 ? 6 : 9;
    for (let i = 0; i < steps; i++, n++) {
      const u = i / steps;
      const on = (n + frame) % 5 < 2;
      p.dot(ax + (bx - ax) * u, ay + (by - ay) * u, 0.035, on ? `hsl(48 100% 75% / ${lit})` : 'rgba(80,60,30,.6)', on ? 0.25 * lit : 0);
    }
  }
}

/** 실외기 더미: 둘을 쌓고 하나를 앞에 둔다. 앞면에 둥근 팬 망 */
function acUnits(p) {
  shadow(p, 0, 1.12, 1.5, 0.22);
  acUnit(p, -1.3, -0.35, 1.32);
  acUnit(p, -1.18, -1.4, 1.32);
  acUnit(p, 0.05, 0.25, 1.28);
  p.line((c) => { c.moveTo(0.02, -0.9); c.bezierCurveTo(0.35, -1.1, 0.55, -0.6, 0.3, -0.45); c.bezierCurveTo(0.1, -0.3, 0.5, -0.15, 0.65, -0.3); }, { color: `hsl(22 80% 55% / ${DIM[p.mode]})`, w: 0.05, glow: 0.08 });
  p.line((c) => { c.moveTo(0.02, -0.82); c.bezierCurveTo(0.3, -0.95, 0.45, -0.65, 0.25, -0.52); }, { color: 'hsl(0 0% 85% / .6)', w: 0.04, glow: 0 });
}

/** 실외기 한 대: 윗면 + 앞면(왼쪽 팬 망, 오른쪽 옆 망) */
function acUnit(p, x, y, w) {
  const d = 0.32;
  const hgt = 0.68;
  const fy = crate(p, x, y, w, d, hgt, { r: 0.04 });
  const cx = x + w * 0.36;
  const cy = fy + hgt / 2;
  const r = hgt * 0.42;
  p.fill(circle(cx, cy, r), 'rgba(0,0,0,.8)');
  p.line((c) => {
    for (let i = 0; i < 3; i++) {
      const a = i * (TAU / 3) + 0.4;
      c.moveTo(cx, cy);
      c.quadraticCurveTo(cx + cos(a + 0.6) * r * 0.7, cy + sin(a + 0.6) * r * 0.7, cx + cos(a) * r * 0.9, cy + sin(a) * r * 0.9);
    }
  }, { color: gray(p, 55, 0.7), w: 0.07, glow: 0 });
  p.line((c) => {
    for (const k of [0.35, 0.65, 0.95]) { c.moveTo(cx + r * k, cy); c.arc(cx, cy, r * k, 0, TAU); }
    for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; c.moveTo(cx, cy); c.lineTo(cx + cos(a) * r, cy + sin(a) * r); }
  }, { color: gray(p, 85, 0.75), w: 0.018, glow: 0.04 });
  p.line((c) => { for (let i = 0; i < 5; i++) { const gx = x + w * 0.72 + i * 0.05; c.moveTo(gx, fy + 0.1); c.lineTo(gx, fy + hgt - 0.1); } }, { color: 'rgba(0,0,0,.35)', w: 0.02, glow: 0 });
  p.fill(box(x + w * 0.74, fy + 0.08, 0.16, 0.1, 0.01), gray(p, 92, 0.8));
}

export const alleyTopArt = {
  person(p, c, t, v) { person(p, t, v); },
  drunk(p, c, t) { drunk(p, t); },
  thug(p, c, t) { thug(p, t); },
  cat(p, c, t) { cat(p, t); },
  pigeons(p, c, t) { pigeon(p, t); },
  bicycle(p, c, t) { bicycle(p, t); },
  moto(p, c, t) { moto(p, t); },
  cart(p, c, t) { cart(p, t); },
  bin(p) { bin(p); },
  vending(p) { vending(p); },
  bench(p) { bench(p); },
  clothesBin(p) { clothesBin(p); },
  signboard,
  acUnits(p) { acUnits(p); },
};
