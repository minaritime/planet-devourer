import { TAU } from '../util.js';
import { oval, box, circle } from './pen.js';

const { sin, cos, PI } = Math;
const HEAD = '#fff3c4';
const BRAKE = 'hsl(352 100% 58%)';
const AMBER = 'hsl(36 100% 58%)';

/* ---------- 상태(먹이·위협·잠김)에 맞춘 색 ---------- */
const glassCol = (p) => ({ food: 'hsl(205 50% 17%)', danger: 'hsl(350 45% 10%)', locked: 'hsl(215 12% 13%)' }[p.mode]);
const shineCol = (p) => (p.mode === 'food' ? 'rgba(205,238,255,.38)' : 'rgba(230,220,230,.13)');
/** 흰 칠(경찰차, 탑차 지붕) */
const whiteCol = (p, l = 92) => {
  if (p.mode === 'food') return `hsl(215 28% ${l}%)`;
  if (p.mode === 'danger') return `hsl(350 14% ${l * 0.42}%)`;
  return `hsl(215 6% ${l * 0.36}%)`;
};
const lampCol = (p, col) => (p.mode === 'locked' ? 'rgba(160,165,175,.45)' : col);
const tireCol = (p) => (p.mode === 'food' ? '#15181f' : '#0b0b0f');

/* ---------- 모양 ---------- */
/** 둥근 모서리 다각형 */
const rpoly = (pts, r) => (c) => {
  const n = pts.length;
  c.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    c.arcTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, r);
  }
  c.closePath();
};
/** 앞(+x)이 둥근 차체 윤곽. 옆구리가 살짝 부푼다 */
const hull = (L, W, rf, rb, bulge = 0.03, taper = 0.06) => (c) => {
  const f = W - taper;
  c.moveTo(-L + rb, -f);
  c.quadraticCurveTo(0, -W - bulge * 2, L - rf, -f);
  c.quadraticCurveTo(L, -f, L, -f + rf);
  c.quadraticCurveTo(L + 0.05, 0, L, f - rf);
  c.quadraticCurveTo(L, f, L - rf, f);
  c.quadraticCurveTo(0, W + bulge * 2, -L + rb, f);
  c.quadraticCurveTo(-L, f, -L, f - rb);
  c.quadraticCurveTo(-L - 0.03, 0, -L, -f + rb);
  c.quadraticCurveTo(-L, -f, -L + rb, -f);
  c.closePath();
};
const rect = (x0, x1, y0, y1, r = 0.06) => box(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0), r);
const seg = (pairs) => (c) => pairs.forEach(([a, b]) => { c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); });

/* ---------- 차 부품 ---------- */
/** 차체 밑으로 살짝 삐져나온 바퀴 */
function tires(p, xs, W, { len = 0.44, wid = 0.13, out = 0.05 } = {}) {
  for (const x of xs) {
    for (const s of [-1, 1]) p.fill(rect(x - len / 2, x + len / 2, s * (W + out), s * (W + out - wid), 0.05), tireCol(p));
  }
}
/** 사이드미러 */
function mirrors(p, x, W, { arm = 0.06, size = 0.1 } = {}) {
  for (const s of [-1, 1]) {
    if (arm > 0.08) p.line(seg([[[x + 0.04, s * (W - 0.02)], [x, s * (W + arm)]]]), { w: 0.035, glow: 0, color: p.pal.dark(p.hue) });
    p.body(oval(x - 0.02, s * (W + arm + size * 0.3), size * 0.55, size), { x, y: s * W, r: 0.2, w: 0.025, glow: 0 });
  }
}
/** 전조등과 후미등 */
function lamps(p, L, W, { head = 0.2, tail = 0.2, inset = 0.17 } = {}) {
  for (const s of [-1, 1]) {
    p.fill(oval(L - 0.08, s * (W - inset), 0.06, head * 0.6, s * 0.3), lampCol(p, HEAD), 0.35);
    p.fill(oval(-L + 0.05, s * (W - inset), 0.045, tail * 0.6), lampCol(p, BRAKE), 0.25);
  }
}
/** 유리로 된 윗부분: 앞유리 → 옆유리 → 뒷유리. 그 위에 지붕을 얹는다 */
function cabinGlass(p, { hood, roofF, roofB, rear, wg, wr, roofH = p.hue }) {
  p.fill(rpoly([[hood, -wg * 0.88], [roofF, -wg], [roofB, -wg], [rear, -wg * 0.86], [rear, wg * 0.86], [roofB, wg], [roofF, wg], [hood, wg * 0.88]], 0.1), glassCol(p));
  p.line(seg([[[hood - 0.05, -wg * 0.55], [roofF + 0.1, -wg * 0.12]], [[hood - 0.12, -wg * 0.2], [roofF + 0.18, wg * 0.1]]]), { color: shineCol(p), w: 0.04, glow: 0 });
  p.body(rect(roofB, roofF, -wr, wr, 0.14), { x: (roofF + roofB) / 2, y: 0, r: Math.abs(roofF - roofB) * 0.7, h: roofH, w: 0.025, glow: 0, rim: p.pal.mid(roofH) });
}
/** 보닛 위 주름선 두 줄 */
function hoodCreases(p, x0, x1, y) {
  p.line(seg([[[x0, -y], [x1, -y * 0.8]], [[x0, y], [x1, y * 0.8]]]), { color: 'rgba(255,255,255,.12)', w: 0.03, glow: 0 });
}
/** 앞이 짧은 승용차 공통 */
function sedanTop(p, o) {
  const { L, W, h = p.hue, axles, rf = 0.42, rb = 0.34 } = o;
  tires(p, axles, W);
  p.body(hull(L, W, rf, rb), { x: 0.2, r: L, h });
  cabinGlass(p, { ...o, wg: W * 0.84, wr: W * 0.68, roofH: h });
  mirrors(p, o.hood - 0.1, W);
  lamps(p, L, W);
}

/* ---------- 트럭 앞머리(캡오버) ---------- */
/** 보닛 없이 바로 운전석인 트럭 머리. 앞유리가 거의 서 있어 위에서는 가늘게 보인다 */
function cabOver(p, x0, x1, W, { h = p.hue, white = false } = {}) {
  const cab = rpoly([[x1, -W + 0.2], [x1 - 0.06, -W], [x0, -W], [x0, W], [x1 - 0.06, W], [x1, W - 0.2]], 0.12);
  if (white) {
    p.body(cab, { x: (x0 + x1) / 2, r: x1 - x0, h });
    p.fill(rpoly([[x1 - 0.12, -W + 0.12], [x0 + 0.08, -W + 0.1], [x0 + 0.08, W - 0.1], [x1 - 0.12, W - 0.12]], 0.12), whiteCol(p, 88));
  } else {
    p.body(cab, { x: (x0 + x1) / 2, r: x1 - x0, h });
  }
  p.fill(rpoly([[x1 - 0.04, -W + 0.16], [x1 - 0.3, -W + 0.1], [x1 - 0.3, W - 0.1], [x1 - 0.04, W - 0.16]], 0.05), glassCol(p));
  p.line(seg([[[x1 - 0.08, -W * 0.5], [x1 - 0.26, -W * 0.2]]]), { color: shineCol(p), w: 0.035, glow: 0 });
  p.line(seg([[[x1 - 0.36, -W * 0.7], [x1 - 0.36, W * 0.7]]]), { color: 'rgba(0,0,0,.25)', w: 0.03, glow: 0 });
  mirrors(p, x1 - 0.14, W, { arm: 0.16, size: 0.13 });
  for (const s of [-1, 1]) p.fill(oval(x1 - 0.02, s * (W - 0.18), 0.04, 0.13), lampCol(p, HEAD), 0.3);
}

/* ---------- 경찰차 경광등 ---------- */
const FLASH = [[1, 0], [1, 0], [0, 1], [0, 1], [1, 0], [0, 1], [1, 0], [0, 1], [1, 1], [0, 0]];
function lightBar(p, c, x, w, t) {
  const [red, blue] = FLASH[Math.floor(t * 10) % 10];
  const spill = (y, col) => {
    const g = c.createRadialGradient(x, y, 0.05, x, y, 1.35);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    p.fill(circle(x, y, 1.35), g);
  };
  if (red && p.mode !== 'locked') spill(-w * 0.55, 'hsl(355 100% 60% / .5)');
  if (blue && p.mode !== 'locked') spill(w * 0.55, 'hsl(218 100% 62% / .5)');
  p.fill(rect(x - 0.13, x + 0.13, -w, w, 0.08), '#14161d');
  const dim = p.mode === 'locked';
  const on = (lit, hue) => (lit && !dim ? `hsl(${hue} 100% 64%)` : `hsl(${hue} ${dim ? 25 : 60}% ${dim ? 32 : 22}%)`);
  p.fill(rect(x - 0.1, x + 0.1, -w + 0.04, -0.03, 0.05), on(red, 355), red && !dim ? 0.5 : 0);
  p.fill(rect(x - 0.1, x + 0.1, 0.03, w - 0.04, 0.05), on(blue, 218), blue && !dim ? 0.5 : 0);
  p.fill(rect(x - 0.035, x + 0.035, -w + 0.1, w - 0.1, 0.02), 'rgba(255,255,255,.18)');
}

/* ---------- 쓰레기차 부품 ---------- */
/** 지붕 위 노란 회전 경광등과 빛줄기 */
function beacon(p, c, x, y, a) {
  if (p.mode !== 'locked') {
    const g = c.createRadialGradient(x, y, 0.05, x, y, 1.3);
    g.addColorStop(0, 'hsl(40 100% 62% / .5)'); g.addColorStop(1, 'hsl(40 100% 55% / 0)');
    p.fill((k) => { k.moveTo(x, y); k.arc(x, y, 1.3, a - 0.32, a + 0.32); k.closePath(); }, g);
  }
  p.fill(circle(x, y, 0.13), '#2a2a2a');
  p.fill(circle(x, y, 0.1), lampCol(p, AMBER), 0.5);
  p.dot(x + cos(a) * 0.05, y + sin(a) * 0.05, 0.035, lampCol(p, '#fff6d8'), 0.2);
}
/** 뒤쪽 투입구에 보이는 종량제 봉투 */
function trashBags(p, x0, x1, W) {
  const cols = [whiteCol(p, 90), p.pal.accent(52, 72), p.pal.accent(200, 66), whiteCol(p, 80), p.pal.accent(28, 64)];
  const spots = [[0.2, -0.45, 0.2], [0.55, -0.05, 0.22], [0.25, 0.4, 0.2], [0.7, 0.5, 0.16], [0.75, -0.55, 0.15], [0.45, 0.2, 0.15]];
  spots.forEach(([u, v, r], i) => {
    const x = x0 + (x1 - x0) * u;
    p.fill(oval(x, v * W, r, r * 0.85, i), cols[i % cols.length]);
    p.line((k) => { k.moveTo(x + r * 0.5, v * W - r * 0.3); k.lineTo(x + r * 0.85, v * W - r * 0.55); }, { color: 'rgba(0,0,0,.35)', w: 0.03, glow: 0 });
  });
}

/* ---------- 포장마차·푸드트럭의 김 ---------- */
function steam(p, x, y, dx, dy, t) {
  for (let k = 0; k < 3; k++) {
    const u = (t + k / 3) % 1;
    p.fill(circle(x + dx * u, y + dy * u, 0.1 + u * 0.2), `rgba(235,235,240,${((1 - u) * 0.3 * (p.mode === 'locked' ? 0.4 : 1)).toFixed(3)})`);
  }
}

/* ---------- 1톤 트럭 짐칸 ---------- */
function cargoBed(p, x0, x1, W) {
  p.body(rect(x0, x1, -W, W, 0.05), { x: (x0 + x1) / 2, r: x1 - x0, h: 210, flat: true });
  p.fill(rect(x0 + 0.08, x1 - 0.08, -W + 0.08, W - 0.08, 0.03), p.pal.dark(215));
  const ribs = [];
  for (let y = -W + 0.24; y < W - 0.15; y += 0.22) ribs.push([[x0 + 0.1, y], [x1 - 0.1, y]]);
  p.line(seg(ribs), { color: p.pal.mid(215), w: 0.03, glow: 0 });
  const hinges = [x0 + (x1 - x0) / 3, x0 + (2 * (x1 - x0)) / 3].flatMap((x) => [[[x, -W], [x, -W + 0.08]], [[x, W], [x, W - 0.08]]]);
  p.line(seg(hinges), { color: 'rgba(0,0,0,.5)', w: 0.03, glow: 0 });
}
/** 짐칸 앞 보호대(격자) */
function headGuard(p, x, W) {
  p.fill(rect(x - 0.06, x + 0.06, -W, W, 0.03), p.pal.dark(210));
  const bars = [];
  for (let y = -W + 0.12; y < W; y += 0.16) bars.push([[x - 0.05, y], [x + 0.05, y]]);
  p.line(seg(bars), { color: p.pal.light(210), w: 0.025, glow: 0 });
}
function watermelons(p, x0, x1, W) {
  const spots = [[0.12, -0.5], [0.12, 0.05], [0.14, 0.55], [0.32, -0.3], [0.33, 0.3], [0.5, -0.55], [0.52, 0], [0.5, 0.52], [0.7, -0.28], [0.72, 0.3], [0.88, 0]];
  spots.forEach(([u, v], i) => {
    const x = x0 + (x1 - x0) * u;
    const y = v * W;
    const r = 0.21 + (i % 3) * 0.015;
    p.body(circle(x, y, r), { x, y, r, h: 118, w: 0.02, glow: 0 });
    p.line((k) => {
      for (let j = -1; j <= 1; j++) { k.moveTo(x - r * 0.8, y + j * r * 0.45); k.quadraticCurveTo(x, y + j * r * 0.45 + r * 0.18, x + r * 0.8, y + j * r * 0.45); }
    }, { color: p.pal.dark(125), w: 0.04, glow: 0 });
  });
}

/* ---------- 지게차 ---------- */
function forkliftGuard(p, x0, x1, W) {
  p.line((c) => { c.rect(x0, -W, x1 - x0, 2 * W); }, { color: p.pal.dark(220), w: 0.09, glow: 0 });
  p.line((c) => { c.rect(x0, -W, x1 - x0, 2 * W); }, { color: p.pal.light(220), w: 0.035, glow: 0.05 });
  const slats = [];
  for (let x = x0 + 0.13; x < x1 - 0.05; x += 0.13) slats.push([[x, -W + 0.04], [x, W - 0.04]]);
  p.line(seg(slats), { color: p.pal.mid(220), w: 0.035, glow: 0 });
}

/* ---------- 전봇대 ---------- */
/** 위에서 본 회색 원통(콘크리트 기둥 머리, 변압기 뚜껑) */
function greyDisc(p, c, x, y, r, glow = 0.05) {
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r * 1.1);
  g.addColorStop(0, whiteCol(p, 82)); g.addColorStop(1, whiteCol(p, 40));
  p.fill(circle(x, y, r), g);
  p.line((k) => k.arc(x, y, r, 0, TAU), { color: p.pal.rim, w: 0.035, glow });
}
function wire(p, c, pts, col, w, fade = 2.1) {
  const g = c.createLinearGradient(-fade, 0, fade, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.15, col); g.addColorStop(0.85, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  p.line((k) => { k.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) k.lineTo(pts[i][0], pts[i][1]); }, { color: g, w, glow: 0 });
}

/** 뒷골목의 차와 큰 물건을 위에서 본 모습. 머리(앞)가 +x 쪽이다 */
export const alleyTopArt2 = {
  /** 주황 천막 포장마차: 아치 뼈대, 비닐 창으로 새는 불빛, 밖에 둔 플라스틱 의자와 은색 원탁 */
  stall(p, c, t) {
    const glow = 0.22 + 0.07 * sin(TAU * t);
    if (p.mode !== 'locked') {
      const g = c.createRadialGradient(0, 0.2, 0.3, 0, 0.2, 2);
      g.addColorStop(0, `hsl(38 100% 62% / ${glow})`); g.addColorStop(1, 'hsl(38 100% 55% / 0)');
      p.fill(circle(0, 0.2, 2), g);
    }
    // 손님: 1 = 1.09 m 라서 어깨 0.45 m, 머리 0.18 m(걷는 사람과 같은 실제 크기, 12/24)
    p.body(oval(0.25, 1.3, 0.13, 0.21), { x: 0.25, y: 1.3, r: 0.21, h: 210, w: 0.03, glow: 0 });
    p.fill(circle(0.27, 1.3, 0.085), whiteCol(p, 70));
    [[-0.2, 1.2, 355], [0.7, 1.18, 355], [0.25, 1.75, 215], [-0.1, 1.68, 355]].forEach(([x, y, h]) => p.fill(rect(x - 0.1, x + 0.1, y - 0.1, y + 0.1, 0.04), p.pal.accent(h, 52)));
    p.body(circle(-1.58, -0.62, 0.17), { x: -1.58, y: -0.62, r: 0.17, h: 210, w: 0.03, glow: 0 });
    p.dot(-1.58, -0.62, 0.05, whiteCol(p, 80), 0);
    p.body(rect(-1.42, 1.42, -0.95, 0.95, 0.32), { r: 1.6, h: 18 });
    p.fill(rect(-1.3, 1.3, 0.72, 0.9, 0.05), p.mode === 'locked' ? 'rgba(200,190,170,.18)' : `hsl(42 100% 75% / ${glow + 0.25})`, 0.3);
    p.fill(rect(-1.3, 1.3, -0.9, -0.72, 0.05), p.mode === 'locked' ? 'rgba(200,190,170,.12)' : `hsl(42 100% 75% / ${glow + 0.12})`, 0.2);
    const ribs = [-0.95, -0.32, 0.32, 0.95].map((x) => [[x, -0.93], [x, 0.93]]);
    p.line(seg(ribs), { color: p.pal.dark(14), w: 0.05, glow: 0 });
    p.line(seg([[[-1.38, 0], [1.38, 0]]]), { color: p.pal.accent(28, 72), w: 0.04, glow: 0 });
    p.fill(circle(-0.75, -0.35, 0.09), '#22201e');
    steam(p, -0.75, -0.35, -0.55, -0.45, t);
  },
  /** 경차(캐스퍼·모닝): 짧은 보닛, 큰 지붕과 루프랙, 동그란 등 */
  kcar(p) {
    const L = 1.76;
    const W = 0.82;
    sedanTop(p, { L, W, hood: 0.92, roofF: 0.48, roofB: -1.18, rear: -1.48, axles: [1.12, -1.12], rf: 0.5, rb: 0.36 });
    p.line(seg([[[0.42, -0.5], [-1.12, -0.5]], [[0.42, 0.5], [-1.12, 0.5]]]), { color: p.pal.light(p.hue), w: 0.05, glow: 0.05 });
    for (const s of [-1, 1]) p.fill(circle(L - 0.2, s * (W - 0.2), 0.1), lampCol(p, HEAD), 0.4);
    hoodCreases(p, 1.62, 1.0, 0.3);
  },
  /** 1톤 트럭(포터): 캡오버 운전석, 보호대, 수박을 실은 짐칸 */
  minitruck(p) {
    const W = 0.86;
    tires(p, [1.95], W - 0.02);
    tires(p, [-1.0], W + 0.03, { len: 0.5 });
    cabOver(p, 1.38, 2.55, W - 0.04);
    p.fill(rect(1.22, 1.4, -0.5, 0.5, 0.02), '#101216');
    cargoBed(p, -2.55, 1.24, W + 0.04);
    headGuard(p, 1.17, W + 0.04);
    watermelons(p, -2.4, 1.0, W - 0.12);
    for (const s of [-1, 1]) p.fill(rect(-2.6, -2.5, s * (W - 0.28), s * (W - 0.08), 0.02), lampCol(p, BRAKE), 0.2);
  },
  /** 푸드트럭(포터 개조): 탑 위 환풍기, 옆으로 들어 올린 줄무늬 차양, 꼬마전구 */
  foodtruck(p, c, t) {
    const W = 0.88;
    const frame = Math.floor(t * 10);
    tires(p, [1.95, -1.0], W);
    cabOver(p, 1.38, 2.55, W - 0.04);
    p.fill(rect(1.2, 1.4, -0.5, 0.5, 0.02), '#101216');
    p.fill(rect(-1.75, 0.85, W - 0.05, W + 0.7, 0.03), 'rgba(0,0,0,.35)');
    p.body(rect(-2.55, 1.22, -W, W, 0.1), { x: -0.6, r: 1.9, flat: true });
    p.fill(rect(-2.45, 1.12, -W + 0.1, W - 0.1, 0.08), whiteCol(p, 86));
    p.body(rect(-0.2, 0.5, -0.5, 0.1, 0.06), { x: 0.15, y: -0.2, r: 0.4, h: 210, w: 0.03, glow: 0 });
    p.line((k) => k.arc(0.15, -0.2, 0.2, 0, TAU), { color: p.pal.dark(210), w: 0.04, glow: 0 });
    p.line(seg([[[0.15, -0.4], [0.15, 0]], [[-0.05, -0.2], [0.35, -0.2]]]), { color: p.pal.dark(210), w: 0.03, glow: 0 });
    p.fill(circle(-1.7, -0.35, 0.12), '#222');
    steam(p, -1.7, -0.35, -0.5, -0.5, t);
    awning(p, -1.7, 0.85, W, W + 0.62, frame);
  },
  /** 콘크리트 전봇대: 완금과 애자, 변압기 두 통, 보안등, 엉킨 통신선 */
  pole(p, c) {
    wire(p, c, [[-2.1, 0.25], [-0.9, 0.36], [0.6, 0.42], [2.1, 0.5]], p.mode === 'food' ? '#2c303a' : '#1a1b20', 0.16);
    wire(p, c, [[-2.1, 0.33], [0, 0.48], [2.1, 0.6]], '#111116', 0.09);
    p.line((k) => k.ellipse(0.55, 0.62, 0.22, 0.14, 0.2, 0, TAU), { color: p.mode === 'food' ? '#2c303a' : '#1a1b20', w: 0.07, glow: 0 });
    for (const y of [-0.9, -0.3, 0.9]) wire(p, c, [[-2.1, y], [2.1, y]], p.mode === 'food' ? 'hsl(40 15% 62%)' : 'hsl(220 6% 34%)', 0.035);
    p.line(seg([[[0.05, 0.2], [1.25, 0.95]]]), { color: p.pal.mid(40), w: 0.07, glow: 0 });
    if (p.mode !== 'locked') {
      const g = c.createRadialGradient(1.3, 1.0, 0.05, 1.3, 1.0, 0.9);
      g.addColorStop(0, 'hsl(45 100% 80% / .5)'); g.addColorStop(1, 'hsl(45 100% 70% / 0)');
      p.fill(circle(1.3, 1.0, 0.9), g);
    }
    p.fill(oval(1.32, 1.0, 0.2, 0.1, 0.55), lampCol(p, '#fff3c8'), 0.6);
    p.body(rect(-0.08, 0.08, -1.08, 1.08, 0.03), { r: 1, h: 220, w: 0.035, glow: 0 });
    for (const y of [-0.9, -0.3, 0.9]) p.body(circle(0, y, 0.08), { y, r: 0.08, h: 200, w: 0.02, glow: 0 });
    for (const [x, y] of [[-0.42, -0.5], [-0.42, 0.42]]) {
      p.line(seg([[[x, y], [0, y * 0.4]]]), { color: p.pal.dark(220), w: 0.05, glow: 0 });
      greyDisc(p, c, x, y, 0.27);
      p.line((k) => k.arc(x, y, 0.19, 0, TAU), { color: 'rgba(0,0,0,.35)', w: 0.025, glow: 0 });
      for (const k of [-1, 0, 1]) p.fill(circle(x + 0.1 * k, y + 0.08 * k, 0.04), '#3a3f49');
    }
    p.line(seg([[[-0.34, -0.56], [0, -0.9]], [[-0.34, 0.36], [0, -0.3]]]), { color: '#111', w: 0.02, glow: 0 });
    greyDisc(p, c, 0, 0, 0.24, 0.1);
    p.fill(circle(0, 0, 0.1), 'rgba(0,0,0,.4)');
  },
  /** 세워 둔 승용차(쏘나타급 세단): 긴 보닛, 선루프, 트렁크 */
  parked(p) {
    const L = 2.2;
    const W = 0.88;
    sedanTop(p, { L, W, hood: 0.82, roofF: 0.28, roofB: -0.78, rear: -1.4, axles: [1.38, -1.32] });
    p.fill(rect(-0.25, 0.15, -0.36, 0.36, 0.06), glassCol(p));
    hoodCreases(p, 2.05, 0.95, 0.42);
    p.line(seg([[[-1.48, -0.6], [-1.48, 0.6]]]), { color: 'rgba(0,0,0,.25)', w: 0.03, glow: 0 });
  },
  /** 승합차(스타리아): 아주 짧은 코, 앞 가로 등줄, 긴 지붕과 미닫이문 레일 */
  van(p) {
    const L = 2.4;
    const W = 0.92;
    tires(p, [1.6, -1.45], W);
    p.body(hull(L, W, 0.42, 0.22), { x: 0.2, r: L, h: p.hue });
    cabinGlass(p, { hood: 1.98, roofF: 1.4, roofB: -2.1, rear: -2.28, wg: W * 0.88, wr: W * 0.74 });
    p.fill(rect(1.0, 0.35, -0.42, 0.42, 0.06), glassCol(p));
    p.fill(rect(0.05, -0.6, -0.42, 0.42, 0.06), glassCol(p));
    p.line(seg([[[-0.5, -W + 0.02], [-1.6, -W + 0.02]], [[-0.5, W - 0.02], [-1.6, W - 0.02]]]), { color: 'rgba(0,0,0,.45)', w: 0.03, glow: 0 });
    mirrors(p, 1.88, W);
    p.fill(rect(L - 0.1, L - 0.03, -W + 0.18, W - 0.18, 0.02), lampCol(p, HEAD), 0.4);
    lamps(p, L, W, { head: 0.14 });
  },
  /** 지게차: 뒤의 무거운 평형추, 운전석 덮개 격자, 앞의 마스트와 포크 두 개 */
  forklift(p) {
    for (const y of [-0.32, 0.32]) {
      p.body(rect(0.9, 1.82, y - 0.07, y + 0.07, 0.02), { x: 1.3, y, r: 0.5, h: 220, w: 0.03, glow: 0.04 });
    }
    tires(p, [0.5], 0.72, { len: 0.52, wid: 0.2, out: 0.08 });
    tires(p, [-0.95], 0.66, { len: 0.4, wid: 0.15, out: 0.06 });
    p.body(rect(0.72, 0.98, -0.62, 0.62, 0.04), { x: 0.85, r: 0.6, h: 220, w: 0.035, glow: 0.04 });
    p.line(seg([[[0.85, -0.55], [0.85, 0.55]]]), { color: p.pal.light(220), w: 0.03, glow: 0 });
    p.body(rpoly([[0.78, -0.68], [0.78, 0.68], [-1.0, 0.7], [-1.45, 0.5], [-1.5, -0.5], [-1.0, -0.7]], 0.18), { x: -0.2, r: 1.2 });
    p.body(rpoly([[-0.85, -0.68], [-0.85, 0.68], [-1.32, 0.56], [-1.48, 0], [-1.32, -0.56]], 0.2), { x: -1.15, r: 0.6, h: p.hue - 6, w: 0.03, glow: 0 });
    p.fill(rect(-0.45, 0.15, -0.32, 0.32, 0.12), '#111318');
    p.line((k) => k.arc(0.3, 0, 0.13, 0, TAU), { color: '#2b2f36', w: 0.04, glow: 0 });
    forkliftGuard(p, -0.6, 0.6, 0.58);
    for (const s of [-1, 1]) p.fill(oval(-1.44, s * 0.4, 0.04, 0.09), lampCol(p, BRAKE), 0.2);
    for (const s of [-1, 1]) p.fill(circle(0.7, s * 0.62, 0.06), lampCol(p, HEAD), 0.3);
  },
  /** 작은 컨테이너: 가로 골판 지붕, 네 귀의 주물 모서리, 녹물, 지붕에 올린 헌 타이어 */
  container(p) {
    const L = 1.6;
    const W = 0.95;
    p.body(rect(-L, L, -W, W, 0.04), { r: L, flat: true });
    const ribs = [];
    for (let x = -L + 0.2; x < L - 0.1; x += 0.16) ribs.push([[x, -W + 0.08], [x, W - 0.08]]);
    p.line(seg(ribs), { color: p.pal.dark(p.hue), w: 0.045, glow: 0 });
    p.line(seg(ribs.map(([a, b]) => [[a[0] + 0.05, a[1]], [b[0] + 0.05, b[1]]])), { color: p.pal.light(p.hue), w: 0.02, glow: 0 });
    p.line((k) => k.rect(-L + 0.05, -W + 0.05, 2 * L - 0.1, 2 * W - 0.1), { color: p.pal.mid(p.hue), w: 0.06, glow: 0 });
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      p.fill(rect(x * L, x * (L - 0.2), y * W, y * (W - 0.2), 0.02), p.pal.dark(p.hue + 8));
      p.fill(oval(x * (L - 0.1), y * (W - 0.1), 0.045, 0.025), '#060606');
    }
    p.fill(oval(0.6, 0.55, 0.42, 0.12, 0.1), 'hsl(28 60% 22% / .45)');
    p.fill(oval(-0.9, -0.5, 0.3, 0.09, -0.2), 'hsl(28 60% 22% / .4)');
    p.fill(circle(-0.4, 0.3, 0.34), '#16171b');
    p.fill(circle(-0.4, 0.3, 0.18), p.pal.dark(p.hue));
    p.line((k) => k.arc(-0.4, 0.3, 0.27, 0, TAU), { color: '#2a2c33', w: 0.04, glow: 0 });
  },
  /** 경찰차: 흰 차체에 남색 옆줄, 지붕 위 빨강·파랑 경광등이 번갈아 번쩍인다 */
  police(p, c, t) {
    const L = 2.25;
    const W = 0.9;
    tires(p, [1.42, -1.35], W);
    p.body(hull(L, W, 0.42, 0.34), { x: 0.2, r: L, h: 225 });
    p.fill(hull(L - 0.1, W - 0.17, 0.4, 0.3, 0.01), whiteCol(p));
    p.line(seg([[[L - 0.35, -W + 0.12], [-L + 0.3, -W + 0.12]], [[L - 0.35, W - 0.12], [-L + 0.3, W - 0.12]]]), { color: p.mode === 'food' ? 'hsl(62 95% 55%)' : p.pal.accent(62, 50), w: 0.035, glow: 0.05 });
    cabinGlass(p, { hood: 0.84, roofF: 0.3, roofB: -0.8, rear: -1.42, wg: W * 0.82, wr: W * 0.66 });
    p.fill(rect(-0.78, 0.28, -W * 0.64, W * 0.64, 0.12), whiteCol(p, 94));
    hoodCreases(p, 2.1, 1.0, 0.42);
    mirrors(p, 0.74, W);
    lamps(p, L, W);
    lightBar(p, c, 0.1, W * 0.62, t);
  },
  /** 압축 쓰레기차(진개차): 흰 캡과 노란 경광등, 둥근 초록 적재함, 뒤 투입구의 봉투와 유압 실린더 */
  garbage(p, c, t) {
    const W = 0.98;
    tires(p, [2.2], W - 0.04, { len: 0.5 });
    tires(p, [-0.6, -1.15], W + 0.02, { len: 0.48 });
    cabOver(p, 1.72, 2.9, W - 0.06, { h: 140, white: true });
    p.fill(rect(1.5, 1.74, -0.55, 0.55, 0.02), '#0e1013');
    p.body(rect(-2.05, 1.58, -W, W, 0.22), { x: -0.2, y: 0, r: W, flat: true });
    const bands = [-1.6, -1.0, -0.4, 0.2, 0.8, 1.35].map((x) => [[x, -W + 0.04], [x, W - 0.04]]);
    p.line(seg(bands), { color: p.pal.dark(140), w: 0.07, glow: 0 });
    p.line(seg(bands.map(([a, b]) => [[a[0] + 0.05, a[1]], [b[0] + 0.05, b[1]]])), { color: p.pal.light(140), w: 0.025, glow: 0 });
    p.fill(rect(-1.8, 1.4, -0.12, 0.12, 0.05), whiteCol(p, 80));
    p.body(rpoly([[-2.0, -W - 0.04], [-2.0, W + 0.04], [-2.72, W - 0.04], [-2.9, W - 0.2], [-2.9, -W + 0.2], [-2.72, -W + 0.04]], 0.1), { x: -2.4, r: 0.9, h: 132 });
    p.fill(rect(-2.85, -2.35, -W + 0.18, W - 0.18, 0.08), '#0b0c0e');
    trashBags(p, -2.82, -2.38, W - 0.25);
    for (const s of [-1, 1]) {
      p.line(seg([[[-1.75, s * (W + 0.02)], [-2.6, s * (W - 0.02)]]]), { color: p.pal.dark(210), w: 0.1, glow: 0 });
      p.line(seg([[[-1.75, s * (W + 0.02)], [-2.25, s * W]]]), { color: whiteCol(p, 85), w: 0.045, glow: 0 });
      p.fill(oval(-2.93, s * (W - 0.12), 0.04, 0.1), lampCol(p, BRAKE), 0.25);
    }
    p.line(seg([[[-2.98, -W + 0.15], [-2.98, W - 0.15]]]), { color: p.pal.light(48), w: 0.05, glow: 0.05 });
    beacon(p, c, 2.18, -0.5, t * TAU);
    beacon(p, c, 2.18, 0.5, t * TAU + PI);
  },
};

/** 푸드트럭 옆 차양과 꼬마전구 */
function awning(p, x0, x1, y0, y1, frame) {
  const n = 8;
  const dx = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const col = i % 2 ? whiteCol(p, 90) : p.pal.accent(p.hue, 56);
    p.fill(rect(x0 + i * dx, x0 + (i + 1) * dx, y0, y1, 0), col);
  }
  p.line((k) => k.rect(x0, y0, x1 - x0, y1 - y0), { color: p.pal.rim, w: 0.035, glow: 0.08 });
  p.fill(rect(x0, x1, y0, y0 + 0.08, 0), 'rgba(0,0,0,.3)');
  for (let i = 0; i <= 10; i++) {
    const x = x0 + ((x1 - x0) * i) / 10;
    const on = (i + frame) % 5 !== 0;
    p.dot(x, y1 + 0.03 + (i % 2) * 0.03, 0.045, on ? lampCol(p, 'hsl(46 100% 72%)') : 'rgba(80,70,40,.6)', on ? 0.3 : 0);
  }
}
