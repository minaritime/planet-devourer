import { TAU } from '../util.js';
import { blobPath, oval, box, poly, circle } from './pen.js';

const { sin, cos, PI } = Math;
const WARM = 'hsl(46 100% 72%)';
const COOL = 'hsl(192 90% 86%)';
const HEAD = '#fff6cf';
const RED = 'hsl(352 100% 60%)';
const RED_OFF = 'hsl(352 60% 24%)';
const GLASS = 'rgba(190,235,255,.72)';
const SHADE = 'rgba(0,0,0,.45)';

/** 같은 자리에는 늘 같은 값이 나오는 0~1 난수 */
const hash = (a, b, s = 1) => {
  const v = sin(a * 12.99 + b * 78.23 + s * 37.7) * 43758.55;
  return v - Math.floor(v);
};
/** 아직 못 먹는 물건은 불빛을 어둡게 */
const lamp = (p, col) => (p.mode === 'locked' ? 'hsl(46 30% 42%)' : col);
const segs = (list) => (c) => {
  for (const [x1, y1, x2, y2] of list) { c.moveTo(x1, y1); c.lineTo(x2, y2); }
};
const blink = (p, x, y, r, on, col = RED) => p.dot(x, y, r, on ? col : RED_OFF, on ? 0.9 : 0);

/** 불 켜진 창 격자. 일부는 꺼 두고 몇 개는 다른 색 */
function panes(p, x, y, w, h, cols, rows, { seed = 1, col = WARM, alt = COOL, on = 0.72, gap = 0.24, banded = false } = {}) {
  const cw = w / cols;
  const rh = h / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      // banded: 사무실처럼 층 단위로 켜지고 꺼진다
      const k = banded ? hash(0, j, seed) * 0.75 + hash(i, j, seed) * 0.25 : hash(i, j, seed);
      p.c.fillStyle = k > on ? SHADE : lamp(p, k < on * 0.25 ? alt : col);
      p.c.fillRect(x + i * cw + (cw * gap) / 2, y + j * rh + (rh * gap) / 2, cw * (1 - gap), rh * (1 - gap));
    }
  }
}

function wheel(p, x, y, r, t = 0) {
  p.body(circle(x, y, r), { x, y, r, h: 220, w: 0.04 });
  p.line((c) => {
    for (let i = 0; i < 3; i++) {
      const a = -t * TAU + (i * TAU) / 3;
      c.moveTo(x, y); c.lineTo(x + cos(a) * r * 0.6, y + sin(a) * r * 0.6);
    }
  }, { w: 0.03, glow: 0 });
}

/** 가는 미사일(옆모습): 꼬리 x0, 길이 len */
function missile(p, x0, y, len, th = 0.07, h = 40) {
  p.body((c) => {
    c.moveTo(x0, y - th); c.lineTo(x0 + len * 0.85, y - th);
    c.quadraticCurveTo(x0 + len, y - th, x0 + len, y); c.quadraticCurveTo(x0 + len, y + th, x0 + len * 0.85, y + th);
    c.lineTo(x0, y + th); c.closePath();
  }, { x: x0 + len / 2, y, r: len / 2, h, w: 0.025, glow: 0.05 });
  p.fill(poly([x0, y - th], [x0 - 0.06, y - th * 2.4], [x0 + 0.12, y - th]), p.pal.mid(h));
  p.fill(poly([x0, y + th], [x0 - 0.06, y + th * 2.4], [x0 + 0.12, y + th]), p.pal.mid(h));
}

/* ───────── 공격 헬기 (AH-64 아파치) ───────── */

/** 옆에서 본 주 회전날개 4장. 1/4바퀴마다 같은 모양이라 0.75바퀴씩 돌린다 */
function mainRotor(p, x, y, R, t) {
  p.fill(oval(x, y, R, 0.07), 'rgba(200,240,255,.1)');
  const a0 = t * TAU * 0.75;
  for (let i = 0; i < 4; i++) {
    const a = a0 + (i * PI) / 2;
    const near = sin(a) > 0;
    p.line((c) => { c.moveTo(x, y); c.lineTo(x + cos(a) * R, y + sin(a) * 0.08); },
      { w: near ? 0.07 : 0.045, glow: 0.1, color: near || p.mode === 'danger' ? p.pal.rim : p.pal.light(p.hue) });
  }
}

/** 꼬리 회전날개는 옆에서 정면으로 보인다. 아파치는 날개가 X자(55도) */
function tailRotor(p, x, y, r, t) {
  p.fill(circle(x, y, r), 'rgba(200,240,255,.1)');
  const a0 = t * TAU * 1.5;
  p.line((c) => {
    for (const d of [0, 0.96, PI, PI + 0.96]) {
      c.moveTo(x, y); c.lineTo(x + cos(a0 + d) * r, y + sin(a0 + d) * r);
    }
  }, { w: 0.05, glow: 0.1 });
  p.dot(x, y, 0.05, p.pal.light(p.hue), 0);
}

function apache(p, t) {
  // 꼬리 수직날개, 수평 안정판
  p.body(poly([-1.5, -0.2], [-1.84, -0.88], [-2.08, -0.9], [-2.06, -0.56], [-1.95, -0.06]), { x: -1.9, y: -0.5, r: 0.6 });
  p.body(poly([-1.78, -0.06], [-2.26, -0.1], [-2.28, 0.0], [-1.8, 0.05]), { x: -2, r: 0.3, w: 0.035 });
  // 몸통: 앞은 낮은 사수석, 뒤는 높은 조종석(계단식 복좌)
  p.body(poly([1.7, 0.3], [1.64, -0.05], [1.5, -0.2], [1.25, -0.33], [0.98, -0.37], [0.88, -0.52], [0.62, -0.64],
    [0.28, -0.63], [0.1, -0.5], [-0.5, -0.44], [-0.95, -0.3], [-1.95, -0.17], [-1.98, 0.04], [-1.0, 0.1],
    [-0.45, 0.3], [0.4, 0.4], [1.25, 0.4]), { r: 1.9 });
  // 옆구리 전자장비 상자(볼 페어링)
  p.body(box(0.05, -0.02, 1.25, 0.3, 0.08), { x: 0.6, y: 0.1, r: 0.7, w: 0.035, glow: 0.05 });
  p.line(segs([[-0.5, -0.12, -1.9, -0.06], [0.3, 0.06, 1.2, 0.06]]), { w: 0.02, glow: 0 });
  // 엔진 덮개, 배기구
  p.body(box(-0.6, -0.5, 0.82, 0.27, 0.13), { x: -0.2, y: -0.37, r: 0.45, w: 0.04 });
  p.fill(oval(0.2, -0.365, 0.05, 0.1), p.pal.dark(p.hue));
  p.fill(oval(-0.62, -0.38, 0.08, 0.11, -0.3), '#05070c');
  p.dot(-0.64, -0.38, 0.04, 'hsl(20 90% 50% / .5)', 0.2);
  // 유리창
  p.fill(poly([1.48, -0.19], [1.25, -0.31], [1.0, -0.34], [1.0, -0.1], [1.42, -0.08]), GLASS);
  p.fill(poly([0.86, -0.42], [0.76, -0.54], [0.56, -0.6], [0.32, -0.58], [0.3, -0.36], [0.84, -0.34]), GLASS);
  p.line(segs([[1.2, -0.31, 1.2, -0.09], [0.56, -0.6, 0.56, -0.35], [1.0, -0.36, 1.0, -0.08]]), { w: 0.03, glow: 0 });
  // 코의 표적 조준 장치(TADS)와 야간 투시 장치(PNVS)
  p.body(box(1.6, -0.06, 0.44, 0.38, 0.13), { x: 1.8, y: 0.12, r: 0.3, w: 0.04 });
  p.fill(box(1.96, 0.0, 0.07, 0.12, 0.02), '#0a1622');
  p.fill(box(1.96, 0.16, 0.07, 0.1, 0.02), '#0a1622');
  p.dot(2.0, 0.06, 0.025, 'hsl(160 100% 60%)', 0.3);
  p.body(circle(1.64, -0.16, 0.08), { x: 1.64, y: -0.16, r: 0.08, w: 0.03 });
  // 턱 밑 30mm 기관포
  p.body(circle(1.2, 0.44, 0.09), { x: 1.2, y: 0.44, r: 0.09, w: 0.03 });
  p.line(segs([[1.2, 0.47, 1.82, 0.52]]), { w: 0.055, glow: 0.05 });
  p.dot(1.83, 0.52, 0.03, p.pal.accent(30, 60), 0.2);
  // 작은 날개와 무장: 로켓 포드(뒤) + 헬파이어 4발(앞)
  p.body(poly([0.55, 0.06], [-0.32, 0.06], [-0.36, 0.15], [0.6, 0.13]), { y: 0.1, r: 0.5, w: 0.03 });
  p.line(segs([[0.0, 0.13, 0.0, 0.2], [0.35, 0.13, 0.35, 0.22]]), { w: 0.035, glow: 0 });
  p.body(box(-0.5, 0.17, 0.82, 0.27, 0.12), { x: -0.1, y: 0.3, r: 0.4, h: p.hue + 20, w: 0.035 });
  p.line(segs([[-0.3, 0.17, -0.3, 0.44], [0.1, 0.17, 0.1, 0.44]]), { w: 0.02, glow: 0 });
  missile(p, -0.18, 0.28, 0.85, 0.05, 30);
  missile(p, -0.12, 0.42, 0.85, 0.05, 30);
  // 착륙 바퀴
  p.line(segs([[0.82, 0.38, 0.98, 0.66], [-1.42, 0.08, -1.52, 0.26]]), { w: 0.05, glow: 0 });
  wheel(p, 0.98, 0.7, 0.13);
  wheel(p, -1.53, 0.29, 0.07);
  // 회전날개 축과 롱보우 레이더 돔
  p.line(segs([[0.18, -0.62, 0.18, -0.95]]), { w: 0.07, glow: 0 });
  p.body(oval(0.18, -1.08, 0.24, 0.11), { x: 0.18, y: -1.08, r: 0.24, w: 0.035 });
  mainRotor(p, 0.18, -0.94, 2.0, t);
  tailRotor(p, -1.98, -0.66, 0.36, t);
  blink(p, -2.0, -0.9, 0.05, t < 0.3);
  p.dot(0.5, 0.15, 0.035, 'hsl(140 100% 60%)', 0.4);
}

/* ───────── 전투기 (KF-21 보라매) ───────── */

/** 애프터버너 불꽃: 충격파 마름모 무늬가 흔들린다 */
function afterburner(p, x, r, len, t) {
  const c = p.c;
  const fl = len * (0.9 + 0.12 * sin(TAU * t * 3));
  const g = c.createLinearGradient(x, 0, x - fl, 0);
  const a = p.mode === 'locked' ? 0.45 : 1;
  g.addColorStop(0, `rgba(255,250,230,${a})`);
  g.addColorStop(0.25, `rgba(255,190,90,${0.9 * a})`);
  g.addColorStop(0.7, `rgba(255,110,40,${0.5 * a})`);
  g.addColorStop(1, 'rgba(255,80,30,0)');
  c.beginPath();
  c.moveTo(x, -r); c.quadraticCurveTo(x - fl * 0.4, -r * 1.15, x - fl, 0); c.quadraticCurveTo(x - fl * 0.4, r * 1.15, x, r);
  c.closePath();
  c.fillStyle = g; c.fill();
  const s = (t * 3) % 1;
  for (let i = 0; i < 3; i++) {
    const u = 0.18 + i * 0.22 + s * 0.04;
    p.dot(x - fl * u, 0, r * (0.55 - i * 0.13), `rgba(255,255,220,${(0.75 - i * 0.2) * a})`, 0.3);
  }
}

function fighter(p, t) {
  afterburner(p, -1.64, 0.1, 0.78, t);
  // 먼 쪽 꼬리날개(안쪽으로 기울어진 쌍수직꼬리)
  p.body(poly([-0.62, -0.22], [-1.08, -0.8], [-1.3, -0.8], [-1.24, -0.2]), { x: -1, y: -0.5, r: 0.5, w: 0.035 });
  // 동체
  p.body(poly([2.15, 0.03], [1.75, -0.07], [1.25, -0.17], [0.4, -0.28], [-0.3, -0.27], [-1.55, -0.15],
    [-1.64, -0.12], [-1.64, 0.12], [-1.2, 0.17], [0.3, 0.21], [1.0, 0.17], [1.65, 0.1]), { r: 1.5 });
  p.line(segs([[2.15, 0.03, 0.9, 0.04]]), { w: 0.02, glow: 0 }); // 기수 옆 모서리(차인)
  // 금빛 캐노피
  p.fill((c) => blobPath(c, [[1.3, -0.16], [1.0, -0.36], [0.68, -0.44], [0.3, -0.3], [0.28, -0.24], [1.28, -0.14]]), 'rgba(255,210,120,.85)');
  p.line((c) => { c.moveTo(1.3, -0.16); c.quadraticCurveTo(0.8, -0.5, 0.28, -0.27); c.moveTo(0.98, -0.36); c.lineTo(1.0, -0.16); }, { w: 0.03, glow: 0.05 });
  // 공기 흡입구
  p.fill(poly([0.86, -0.06], [0.52, -0.09], [0.44, 0.17], [0.76, 0.18]), '#05070c');
  p.line(segs([[0.86, -0.06, 0.76, 0.18], [0.52, -0.09, 0.44, 0.17]]), { w: 0.025, glow: 0.05 });
  // 가까운 쪽 날개, 꼬리날개, 수평꼬리
  p.body(poly([0.45, 0.12], [-0.5, 0.6], [-0.9, 0.6], [-1.0, 0.16]), { x: -0.5, y: 0.35, r: 0.6 });
  missile(p, -0.95, 0.66, 0.6, 0.035, 210);
  p.body(poly([-0.78, -0.24], [-1.26, -0.88], [-1.5, -0.88], [-1.44, -0.16]), { x: -1.2, y: -0.5, r: 0.5 });
  p.body(poly([-1.12, 0.1], [-1.42, 0.4], [-1.66, 0.4], [-1.62, 0.1]), { x: -1.4, y: 0.25, r: 0.3, w: 0.04 });
  // 배 밑 반매립 미사일
  missile(p, -0.55, 0.27, 1.0, 0.05, 210);
  // 배기구
  p.body(box(-1.72, -0.13, 0.14, 0.26, 0.04), { x: -1.65, r: 0.2, h: 30, w: 0.03 });
  // 태극 마크
  p.dot(-0.05, -0.02, 0.09, '#f4f6ff', 0);
  p.fill((c) => c.arc(-0.05, -0.02, 0.065, PI, TAU), 'hsl(355 80% 50%)');
  p.fill((c) => c.arc(-0.05, -0.02, 0.065, 0, PI), 'hsl(220 80% 45%)');
  blink(p, -1.48, -0.88, 0.04, t < 0.3);
}

/* ───────── 여객기 ───────── */

function airliner(p, t) {
  // 꼬리날개
  p.body(poly([-1.2, -0.26], [-1.9, -1.02], [-2.2, -1.04], [-2.12, -0.22]), { x: -1.8, y: -0.6, r: 0.6 });
  p.fill(circle(-1.85, -0.68, 0.13), p.pal.accent(p.hue + 160, 62), 0.2);
  // 동체
  p.body((c) => {
    c.moveTo(2.25, 0.08); c.bezierCurveTo(2.25, -0.2, 2.0, -0.3, 1.6, -0.3);
    c.lineTo(-1.3, -0.3); c.quadraticCurveTo(-2.0, -0.28, -2.34, -0.12); c.lineTo(-2.34, -0.05);
    c.quadraticCurveTo(-1.8, 0.2, -1.1, 0.28); c.lineTo(1.6, 0.3); c.bezierCurveTo(2.05, 0.3, 2.25, 0.22, 2.25, 0.08); c.closePath();
  }, { r: 2, flat: true });
  p.fill(box(-1.6, 0.04, 3.4, 0.05, 0.02), p.pal.accent(p.hue + 160, 60), 0.1); // 띠
  p.fill(poly([2.05, -0.12], [1.92, -0.2], [1.78, -0.2], [1.78, -0.11]), '#0a1420'); // 조종석 창
  p.c.fillStyle = lamp(p, WARM);
  for (let i = 0; i < 26; i++) p.c.fillRect(1.55 - i * 0.12, -0.14, 0.05, 0.06);
  p.line(segs([[1.66, -0.2, 1.66, 0.0], [0.6, -0.2, 0.6, 0.0], [-0.9, -0.2, -0.9, 0.0], [-1.6, -0.18, -1.6, 0.0]]), { w: 0.02, glow: 0 });
  // 날개 아래 날개뿌리 덮개
  p.body(oval(0.1, 0.24, 0.7, 0.12), { y: 0.24, r: 0.6, w: 0.03, glow: 0.05 });
  // 가까운 쪽 날개와 수평꼬리
  p.body(poly([0.62, 0.12], [-0.62, 0.9], [-0.9, 0.92], [-0.42, 0.18]), { x: -0.2, y: 0.5, r: 0.7 });
  p.body(poly([-1.62, -0.02], [-2.05, 0.3], [-2.22, 0.3], [-2.0, -0.02]), { x: -1.9, y: 0.1, r: 0.3, w: 0.04 });
  // 엔진(터보팬)
  p.line(segs([[0.2, 0.32, 0.05, 0.45]]), { w: 0.06, glow: 0 });
  p.body((c) => {
    c.moveTo(0.85, 0.32); c.lineTo(-0.15, 0.34); c.quadraticCurveTo(-0.35, 0.46, -0.15, 0.6); c.lineTo(0.85, 0.62);
    c.quadraticCurveTo(0.92, 0.47, 0.85, 0.32); c.closePath();
  }, { x: 0.35, y: 0.47, r: 0.5, h: p.hue + 10 });
  p.fill(oval(0.87, 0.47, 0.05, 0.14), '#05070c');
  p.fill(poly([-0.3, 0.42], [-0.5, 0.47], [-0.3, 0.52]), p.pal.dark(p.hue));
  // 불빛: 꼬리 위아래 회전등, 날개 끝 섬광등
  blink(p, 0.2, -0.32, 0.05, t < 0.25);
  blink(p, -0.1, 0.36, 0.05, t >= 0.5 && t < 0.75);
  p.dot(-0.88, 0.92, 0.05, t < 0.15 ? '#ffffff' : 'hsl(140 90% 45%)', 0.5);
}

/* ───────── 빌딩·고층 빌딩·가장 높은 탑 ───────── */

function office(p) {
  // 저층 로비
  p.body(box(-0.84, 1.28, 1.68, 0.52, 0.03), { y: 1.5, r: 0.9, flat: true });
  p.fill(box(-0.74, 1.38, 1.48, 0.42, 0.02), lamp(p, 'hsl(44 90% 78% / .75)'), 0.2);
  p.line(segs([-0.5, -0.25, 0, 0.25, 0.5].map((x) => [x, 1.38, x, 1.8])), { w: 0.025, glow: 0 });
  p.body(box(-0.4, 1.3, 0.8, 0.07, 0.02), { y: 1.33, r: 0.4, w: 0.03 });
  // 몸통: 커튼월, 오른쪽은 어두운 옆면
  p.body(box(-0.7, -1.72, 1.4, 3.02, 0.02), { y: -0.2, r: 1.9, flat: true });
  p.fill(box(0.42, -1.72, 0.28, 3.0, 0), 'rgba(0,0,0,.3)');
  panes(p, -0.65, -1.64, 1.04, 2.9, 7, 19, { seed: 5, col: COOL, alt: WARM, on: 0.62, gap: 0.18, banded: true });
  panes(p, 0.44, -1.64, 0.24, 2.9, 2, 19, { seed: 5, col: 'hsl(195 45% 55%)', alt: 'hsl(46 60% 50%)', on: 0.62, gap: 0.2, banded: true });
  p.line(segs([0, 0.42].map((x) => [x, -1.72, x, 1.28])), { w: 0.025, glow: 0.05 });
  // 옥상 기계실과 안테나
  p.body(box(-0.5, -1.98, 0.92, 0.28, 0.02), { y: -1.85, r: 0.5, w: 0.035 });
  p.line(segs([0, 1, 2, 3, 4, 5].map((i) => [-0.42 + i * 0.15, -1.92, -0.42 + i * 0.15, -1.76])), { w: 0.02, glow: 0 });
  p.line(segs([[-0.7, -1.72, 0.7, -1.72]]), { w: 0.04, color: p.pal.accent(p.hue, 70), glow: 0.3 });
  p.line(segs([[0.25, -1.98, 0.25, -2.3]]), { w: 0.035 });
  blink(p, 0.25, -2.32, 0.05, true);
}

function glassTower(p) {
  const top = (x) => -1.95 - (x + 0.5) * 0.5; // 비스듬히 잘린 꼭대기
  p.body(poly([-0.6, 1.9], [-0.5, -1.95], [0.5, -2.45], [0.6, 1.9]), { r: 2.4, flat: true });
  // 유리 반사 그라데이션
  const c = p.c;
  const g = c.createLinearGradient(-0.6, -2, 0.6, 1);
  g.addColorStop(0, 'rgba(160,220,255,.28)'); g.addColorStop(0.5, 'rgba(160,220,255,0)'); g.addColorStop(1, 'rgba(160,220,255,.12)');
  p.fill(poly([-0.6, 1.9], [-0.5, -1.95], [0.5, -2.45], [0.6, 1.9]), g);
  // 세로 멀리언과 층 줄
  p.line(segs([-0.3, -0.1, 0.1, 0.3].map((x) => [x, top(x), x * 1.14, 1.9])), { w: 0.018, glow: 0.04 });
  for (let i = 0; i < 26; i++) {
    const y = -1.8 + i * 0.145;
    const w = 0.5 + ((y + 1.95) / 3.85) * 0.1;
    for (let k = 0; k < 8; k++) {
      const x = -w + (k + 0.15) * (w / 4);
      if (y < top(x + 0.1) + 0.06) continue;
      const v = hash(k, i, 4);
      c.fillStyle = v > 0.62 ? 'rgba(0,0,0,.3)' : lamp(p, v < 0.12 ? WARM : 'hsl(200 100% 80%)');
      c.fillRect(x, y, w / 4 * 0.7, 0.07);
    }
  }
  // 하늘 정원 띠
  for (const y of [-0.45, 0.85]) p.fill(box(-0.56, y, 1.13, 0.1, 0), lamp(p, 'hsl(150 80% 60% / .8)'), 0.3);
  // 비스듬한 꼭대기의 LED 테두리와 첨탑
  p.line(segs([[-0.5, -1.95, 0.5, -2.45]]), { w: 0.05, color: p.pal.accent(p.hue, 75), glow: 0.5 });
  p.line(segs([[0.45, -2.42, 0.45, -2.78]]), { w: 0.035 });
  blink(p, 0.45, -2.8, 0.05, true);
  // 로비
  p.body(box(-0.82, 1.9, 1.64, 0.4, 0.03), { y: 2.1, r: 0.9, flat: true });
  p.fill(box(-0.72, 1.98, 1.44, 0.32, 0.02), lamp(p, 'hsl(44 90% 78% / .75)'), 0.2);
}

/** 볼록하게 가늘어지는 초고층 탑의 절반 폭 (u: 0=바닥, 1=꼭대기) */
const taper = (u) => 0.1 + 0.52 * (1 - u ** 2.2);
const BASE = 2.25;
const H = 5.2;

function supertall(p, t) {
  const yAt = (u) => BASE - u * H;
  const side = [];
  for (let i = 0; i <= 20; i++) side.push([taper(i / 20), yAt(i / 20)]);
  const outline = (c) => {
    side.forEach(([w, y], i) => (i ? c.lineTo(w, y) : c.moveTo(w, y)));
    for (let i = side.length - 1; i >= 0; i--) c.lineTo(-side[i][0], side[i][1]);
    c.closePath();
  };
  // 저층부(쇼핑몰 건물)
  p.body(box(-1.0, 2.0, 2.0, 0.6, 0.06), { y: 2.3, r: 1, flat: true, h: p.hue + 20 });
  p.fill(box(-0.94, 2.12, 1.88, 0.12, 0.02), lamp(p, 'hsl(44 90% 74% / .7)'), 0.2);
  p.body(box(-0.66, 2.1, 1.32, 0.5, 0.03), { y: 2.3, r: 0.7, flat: true });
  p.body(outline, { y: 0, r: 2.8, flat: true });
  // 세로 줄: 몸을 따라 모아진다
  p.line((c) => {
    for (const k of [-0.75, -0.5, -0.25, 0.25, 0.5, 0.75]) {
      side.forEach(([w, y], i) => (i ? c.lineTo(w * k, y) : c.moveTo(w * k, y)));
    }
  }, { w: 0.015, glow: 0.03, color: 'rgba(200,235,255,.35)' });
  // 층마다 켜진 창
  const c = p.c;
  for (let i = 0; i < 44; i++) {
    const u = (i + 0.5) / 46;
    const w = taper(u) * 0.9;
    const y = yAt(u);
    for (let k = 0; k < 6; k++) {
      const v = hash(k, i, 7);
      if (v > 0.66) continue;
      c.fillStyle = lamp(p, v < 0.1 ? WARM : 'hsl(200 100% 82% / .85)');
      c.fillRect(-w + (k / 6) * 2 * w + 0.02, y - 0.03, (2 * w) / 6 - 0.04, 0.045);
    }
  }
  // 가운데 솔기: 꼭대기에서 갈라진다
  const split = 0.86;
  p.line((c) => {
    c.moveTo(0, yAt(0)); c.lineTo(0, yAt(split));
    c.lineTo(-taper(1) * 0.8, yAt(1)); c.moveTo(0, yAt(split)); c.lineTo(taper(1) * 0.8, yAt(1));
  }, { w: 0.035, color: p.pal.accent(p.hue, 82), glow: 0.4 });
  // 위로 훑는 빛 띠
  const su = (t * 0.85) % 0.85;
  p.fill(box(-taper(su), yAt(su) - 0.06, taper(su) * 2, 0.12, 0), lamp(p, 'hsl(195 100% 85% / .55)'), 0.4);
  // 전망대 띠와 등불(꼭대기 격자)
  p.fill(box(-taper(0.82), yAt(0.83), taper(0.82) * 2, 0.08, 0), lamp(p, WARM), 0.4);
  const pulse = 0.55 + 0.45 * sin(TAU * t);
  p.fill((c) => {
    c.moveTo(-taper(split), yAt(split)); c.lineTo(-taper(1), yAt(1)); c.lineTo(taper(1), yAt(1)); c.lineTo(taper(split), yAt(split)); c.closePath();
  }, lamp(p, `hsl(190 100% 80% / ${0.25 + 0.3 * pulse})`), 0.6 * pulse);
  p.line((c) => {
    for (let i = 0; i <= 4; i++) {
      const u0 = split + (i / 4) * (1 - split);
      const u1 = Math.min(1, u0 + (1 - split) / 4);
      c.moveTo(-taper(u0), yAt(u0)); c.lineTo(taper(u1), yAt(u1));
      c.moveTo(taper(u0), yAt(u0)); c.lineTo(-taper(u1), yAt(u1));
    }
  }, { w: 0.02, glow: 0.1 });
  p.line(segs([[0, yAt(1), 0, yAt(1) - 0.14]]), { w: 0.03 });
  blink(p, 0, yAt(1) - 0.16, 0.06, t < 0.5);
}

/* ───────── 경기장 ───────── */

function arena(p) {
  // 지붕 위로 번지는 경기장 조명
  const c = p.c;
  const g = c.createRadialGradient(0, -0.3, 0.1, 0, -0.3, 1.6);
  g.addColorStop(0, lamp(p, 'rgba(220,255,230,.35)')); g.addColorStop(1, 'rgba(220,255,230,0)');
  p.fill(oval(0, -0.35, 1.7, 0.7), g);
  // 관중석 바깥벽
  p.body((x) => {
    x.moveTo(-1.82, 0.7); x.lineTo(-1.72, -0.12); x.quadraticCurveTo(0, -0.42, 1.72, -0.12); x.lineTo(1.82, 0.7); x.closePath();
  }, { r: 1.8 });
  // 복도 아치와 빛
  for (let i = 0; i < 12; i++) {
    const x = -1.58 + i * 0.287;
    p.fill(box(x, 0.12, 0.17, 0.32, [0.08, 0.08, 0, 0]), lamp(p, i % 4 === 1 ? COOL : WARM), 0.15);
  }
  p.line(segs([[-1.74, 0.02, 1.74, 0.02], [-1.8, 0.52, 1.8, 0.52]]), { w: 0.03, glow: 0.05 });
  // 반투명 막 지붕과 돛대, 케이블
  p.fill((x) => {
    x.moveTo(-1.9, -0.36); x.quadraticCurveTo(0, -0.72, 1.9, -0.36); x.lineTo(1.78, -0.22); x.quadraticCurveTo(0, -0.52, -1.78, -0.22); x.closePath();
  }, lamp(p, 'rgba(235,245,255,.75)'), 0.2);
  const masts = [-1.45, -0.5, 0.5, 1.45];
  p.line(segs(masts.map((x) => [x, -0.12, x * 1.04, -1.3])), { w: 0.045 });
  p.line((x) => {
    for (const m of masts) {
      for (const d of [-0.45, 0, 0.45]) { x.moveTo(m * 1.04, -1.3); x.lineTo(m + d, -0.48 - 0.15 * (1 - Math.abs(m) / 2)); }
    }
  }, { w: 0.015, glow: 0.05, color: 'rgba(220,240,255,.5)' });
  // 지붕 끝 조명 줄
  for (let i = 0; i < 13; i++) {
    const x = -1.7 + i * 0.283;
    p.dot(x, -0.33 - 0.28 * (1 - (x / 1.9) ** 2), 0.035, lamp(p, HEAD), 0.5);
  }
}

/* ───────── 공장·물류창고 ───────── */

function smoke(p, x, y, t, seed) {
  for (let i = 0; i < 5; i++) {
    const u = (t + i / 5 + seed) % 1;
    const r = 0.08 + u * 0.2;
    p.fill(circle(x + u * 0.42 + sin(u * 5 + seed * 9) * 0.05, y - u * 0.55, r), `hsl(25 18% ${p.mode === 'locked' ? 40 : 66}% / ${0.42 * (1 - u)})`);
  }
}

function chimney(p, x, top, w, t, seed) {
  p.body(poly([x - w, 1], [x - w * 0.7, top], [x + w * 0.7, top], [x + w, 1]), { x, y: (top + 1) / 2, r: 1, flat: true, h: 10, w: 0.035 });
  for (let k = 0; k < 2; k++) {
    const y = top + 0.08 + k * 0.26;
    p.fill(box(x - w * 0.72, y, w * 1.44, 0.12, 0), p.mode === 'danger' ? '#622' : 'hsl(0 75% 52%)');
  }
  blink(p, x, top - 0.02, 0.04, t < 0.5);
  smoke(p, x, top - 0.1, t, seed);
}

function plant(p, t) {
  chimney(p, -1.3, -1.82, 0.13, t, 0);
  chimney(p, -0.82, -1.4, 0.1, (t + 0.5) % 1, 0.37);
  // 저장 탱크
  p.body((c) => { c.moveTo(-1.72, 1); c.lineTo(-1.72, 0.0); c.quadraticCurveTo(-1.52, -0.22, -1.32, 0.0); c.lineTo(-1.32, 1); c.closePath(); }, { x: -1.52, y: 0.5, r: 0.6, h: 200, w: 0.035 });
  // 톱날 지붕 공장동
  const teeth = 5;
  const x0 = -1.3;
  const tw = 2.3 / teeth;
  p.body((c) => {
    c.moveTo(x0, 1); c.lineTo(x0, -0.3);
    for (let i = 0; i < teeth; i++) { c.lineTo(x0 + i * tw, -0.68); c.lineTo(x0 + (i + 1) * tw, -0.3); }
    c.lineTo(x0 + teeth * tw, 1); c.closePath();
  }, { x: -0.2, y: 0.3, r: 1.4, flat: true });
  for (let i = 0; i < teeth; i++) p.fill(poly([x0 + i * tw + 0.02, -0.64], [x0 + i * tw + 0.02, -0.33], [x0 + i * tw + tw * 0.75, -0.33]), lamp(p, 'hsl(40 100% 70% / .8)'), 0.15);
  p.line(segs(Array.from({ length: 9 }, (_, i) => [x0 + 0.12 + i * 0.26, -0.22, x0 + 0.12 + i * 0.26, 0.95])), { w: 0.015, glow: 0 });
  panes(p, x0 + 0.05, -0.18, 2.2, 0.3, 9, 1, { seed: 3, on: 0.8 });
  // 큰 셔터 문
  for (const x of [-0.95, 0.15]) {
    p.fill(box(x, 0.32, 0.55, 0.68, 0.02), lamp(p, 'hsl(38 90% 62% / .55)'), 0.15);
    p.line(segs([0, 1, 2, 3, 4].map((i) => [x, 0.46 + i * 0.12, x + 0.55, 0.46 + i * 0.12])), { w: 0.015, glow: 0 });
  }
  // 사무동
  p.body(box(1.0, -0.2, 0.68, 1.2, 0.03), { x: 1.34, y: 0.4, r: 0.8, flat: true, h: p.hue + 180 });
  panes(p, 1.05, -0.12, 0.58, 0.95, 3, 5, { seed: 6, col: COOL, alt: WARM });
  // 배관
  p.line((c) => { c.moveTo(-1.52, -0.18); c.lineTo(-1.52, -0.36); c.lineTo(-1.3, -0.36); }, { w: 0.045, color: p.pal.light(200), glow: 0.05 });
}

function logistics(p) {
  // 화물차가 오르는 경사로
  p.line(segs([[1.75, 0.8, 1.75, 0.0], [2.12, 0.8, 2.12, -0.1]]), { w: 0.04, glow: 0 });
  p.body(poly([1.5, 0.7], [2.2, 0.36], [2.2, 0.5], [1.5, 0.82]), { x: 1.85, y: 0.6, r: 0.4, h: 220, w: 0.03 });
  p.body(poly([1.5, -0.04], [2.2, 0.32], [2.2, 0.46], [1.5, 0.1]), { x: 1.85, y: 0.2, r: 0.4, h: 220, w: 0.03 });
  p.dot(1.9, 0.18, 0.035, HEAD, 0.4);
  p.dot(1.8, 0.67, 0.035, RED, 0.3);
  // 큰 상자 건물(2층 도크)
  p.body(box(-2.0, -0.82, 3.6, 1.62, 0.02), { r: 2, flat: true });
  p.line(segs(Array.from({ length: 24 }, (_, i) => [-1.95 + i * 0.15, -0.72, -1.95 + i * 0.15, 0.78])), { w: 0.01, glow: 0, color: 'rgba(255,255,255,.12)' });
  p.line(segs([[-2.0, -0.02, 1.6, -0.02]]), { w: 0.04, glow: 0.05 });
  p.fill(box(-1.9, -0.76, 3.4, 0.1, 0), lamp(p, 'hsl(200 90% 80% / .7)'), 0.2);
  // 회사 표시
  p.fill(box(-0.25, -0.58, 1.0, 0.24, 0.05), p.pal.accent(p.hue + 170, 60), 0.4);
  p.line((c) => { c.moveTo(-0.15, -0.42); c.quadraticCurveTo(0.25, -0.62, 0.65, -0.44); c.lineTo(0.58, -0.5); }, { w: 0.03, color: '#fff', glow: 0.1 });
  // 도크 문: 1층과 2층
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 8; i++) {
      const x = -1.85 + i * 0.42;
      const y = row ? 0.3 : -0.26;
      const open = hash(i, row, 2) > 0.45;
      p.fill(box(x, y, 0.3, 0.42, 0.02), open ? lamp(p, 'hsl(44 100% 66% / .8)') : p.pal.dark(p.hue), open ? 0.2 : 0);
      if (!open) p.line(segs([0, 1, 2].map((k) => [x, y + 0.1 + k * 0.12, x + 0.3, y + 0.1 + k * 0.12])), { w: 0.012, glow: 0 });
    }
  }
  // 도크에 댄 트레일러(뒷면)와 지나가는 화물차
  for (const x of [-1.43, -0.17]) p.body(box(x - 0.02, 0.36, 0.34, 0.44, 0.02), { x, y: 0.58, r: 0.3, h: 30, w: 0.03 });
  semi(p, 0.35, 0.8);
  // 옥상 태양광 패널
  p.line(segs(Array.from({ length: 7 }, (_, i) => [-1.7 + i * 0.45, -0.84, -1.45 + i * 0.45, -0.96])), { w: 0.04, color: p.pal.light(225), glow: 0.05 });
}

/** 옆에서 본 화물차(트랙터+트레일러). 바닥 y=g */
function semi(p, x, g) {
  p.body(box(x, g - 0.5, 1.0, 0.4, 0.03), { x: x + 0.5, y: g - 0.3, r: 0.6, h: 0, w: 0.03 });
  p.body((c) => { c.moveTo(x + 1.04, g - 0.1); c.lineTo(x + 1.04, g - 0.5); c.lineTo(x + 1.26, g - 0.5); c.lineTo(x + 1.36, g - 0.26); c.lineTo(x + 1.36, g - 0.1); c.closePath(); }, { x: x + 1.2, y: g - 0.3, r: 0.3, h: 210, w: 0.03 });
  p.fill(poly([x + 1.15, g - 0.46], [x + 1.25, g - 0.46], [x + 1.32, g - 0.3], [x + 1.15, g - 0.3]), GLASS);
  for (const k of [0.15, 0.3, 1.2]) wheel(p, x + k, g - 0.07, 0.07);
  p.dot(x + 1.35, g - 0.16, 0.035, HEAD, 0.4);
}

/* ───────── 방송 송신탑 ───────── */

function lattice(p, x, base, top, w0, w1) {
  const n = 9;
  const yAt = (i) => base - ((base - top) * i) / n;
  const wAt = (i) => w0 + ((w1 - w0) * i) / n;
  p.line((c) => {
    c.moveTo(x - w0, base); c.lineTo(x - w1, top); c.moveTo(x + w0, base); c.lineTo(x + w1, top);
    for (let i = 0; i < n; i++) {
      c.moveTo(x - wAt(i), yAt(i)); c.lineTo(x + wAt(i + 1), yAt(i + 1));
      c.moveTo(x + wAt(i), yAt(i)); c.lineTo(x - wAt(i + 1), yAt(i + 1));
    }
  }, { w: 0.025, glow: 0.08 });
  for (let i = 0; i < n; i += 2) {
    p.fill(poly([x - wAt(i), yAt(i)], [x + wAt(i), yAt(i)], [x + wAt(i + 1), yAt(i + 1)], [x - wAt(i + 1), yAt(i + 1)]), p.mode === 'danger' ? 'rgba(120,20,30,.5)' : 'hsl(0 80% 52% / .55)');
  }
}

function broadcast(p, t) {
  // 옆의 철골 송신탑
  lattice(p, -0.8, 2.6, -0.3, 0.24, 0.02);
  blink(p, -0.8, -0.34, 0.045, t >= 0.5);
  // 산 위의 아래 건물
  p.body(box(-0.6, 2.05, 1.25, 0.55, 0.05), { y: 2.3, r: 0.7, flat: true, h: 30 });
  panes(p, -0.54, 2.12, 1.12, 0.4, 7, 2, { seed: 4 });
  // 콘크리트 기둥(위로 살짝 가늘어짐)
  p.body(poly([-0.15, 2.05], [-0.11, -0.55], [0.11, -0.55], [0.15, 2.05]), { y: 0.7, r: 1.6, flat: true, h: 210 });
  p.fill(box(-0.04, -0.5, 0.06, 2.5, 0.02), 'rgba(255,255,255,.18)');
  // 중간 작은 전망대 고리
  for (const y of [1.0, 1.16]) p.body(oval(0, y, 0.26, 0.05), { y, r: 0.26, w: 0.03 });
  // 큰 전망대: 층마다 창이 둘린 원통
  p.body((c) => blobPath(c, [[-0.32, -0.55], [-0.44, -0.8], [-0.42, -1.12], [-0.3, -1.3], [0.3, -1.3], [0.42, -1.12], [0.44, -0.8], [0.32, -0.55]]), { y: -0.9, r: 0.6 });
  for (const [y, w] of [[-0.68, 0.38], [-0.86, 0.42], [-1.04, 0.41], [-1.2, 0.34]]) {
    p.fill(box(-w, y, w * 2, 0.08, 0.02), lamp(p, y === -0.86 ? COOL : WARM), 0.3);
    p.line(segs(Array.from({ length: 7 }, (_, i) => [-w + (i + 0.5) * (w / 3.5), y, -w + (i + 0.5) * (w / 3.5), y + 0.08])), { w: 0.012, glow: 0 });
  }
  p.body(box(-0.14, -1.5, 0.28, 0.22, 0.04), { y: -1.4, r: 0.2, w: 0.03, h: 210 });
  // 빨강·하양 안테나
  const ant = [[-1.5, 0.11], [-2.95, 0.025]];
  for (let i = 0; i < 6; i++) {
    const y0 = ant[0][0] + ((ant[1][0] - ant[0][0]) * i) / 6;
    const y1 = ant[0][0] + ((ant[1][0] - ant[0][0]) * (i + 1)) / 6;
    const w0 = ant[0][1] + ((ant[1][1] - ant[0][1]) * i) / 6;
    const w1 = ant[0][1] + ((ant[1][1] - ant[0][1]) * (i + 1)) / 6;
    const red = i % 2 === 0;
    p.fill(poly([-w0, y0], [w0, y0], [w1, y1], [-w1, y1]), red ? (p.mode === 'danger' ? '#7a1420' : 'hsl(355 85% 52%)') : p.pal.light(210));
  }
  p.line(segs([[-0.11, -1.5, -0.025, -2.95], [0.11, -1.5, 0.025, -2.95]]), { w: 0.02, glow: 0.1 });
  // 항공 장애등이 차례로 깜빡인다
  [-1.7, -2.2, -2.62, -2.98].forEach((y, i) => blink(p, 0, y, 0.045, Math.floor(t * 4) === i));
  // 기둥을 비추는 조명
  const g = p.c.createLinearGradient(0, 2, 0, -0.5);
  g.addColorStop(0, lamp(p, 'hsl(200 100% 70% / .35)')); g.addColorStop(1, 'rgba(0,0,0,0)');
  p.fill(poly([-0.3, 2.05], [-0.12, -0.5], [0.12, -0.5], [0.3, 2.05]), g);
}

/* ───────── 대형 쇼핑몰 ───────── */

function mallArt(p, t) {
  const c = p.c;
  // 왼쪽 주차 건물
  p.body(box(-1.98, -0.45, 0.88, 1.45, 0.03), { x: -1.5, y: 0.3, r: 0.9, flat: true, h: 220 });
  for (let i = 0; i < 4; i++) {
    const y = -0.32 + i * 0.33;
    p.fill(box(-1.92, y, 0.76, 0.15, 0), 'rgba(0,0,0,.55)');
    for (let k = 0; k < 3; k++) if (hash(k, i, 3) > 0.4) p.dot(-1.82 + k * 0.26, y + 0.1, 0.025, k % 2 ? HEAD : RED, 0.2);
  }
  p.line(segs([[-1.95, -0.35, -1.15, 0.0], [-1.95, 0.32, -1.15, 0.65]]), { w: 0.025, glow: 0.05 });
  // 본관
  p.body(box(-1.12, -0.82, 3.1, 1.82, 0.04), { x: 0.4, r: 1.9, flat: true });
  panes(p, 0.95, -0.72, 0.95, 1.15, 5, 6, { seed: 8, col: 'hsl(320 80% 82%)', alt: WARM, on: 0.7 });
  // 가운데 유리 아트리움(둥근 지붕)
  p.fill((x) => { x.moveTo(-0.8, 1.0); x.lineTo(-0.8, -0.6); x.quadraticCurveTo(0.05, -1.25, 0.9, -0.6); x.lineTo(0.9, 1.0); x.closePath(); }, lamp(p, 'hsl(195 90% 80% / .55)'), 0.25);
  p.line((x) => {
    for (let i = 1; i < 6; i++) { const xx = -0.8 + i * 0.283; x.moveTo(xx, 1.0); x.lineTo(xx, -0.6 - 0.4 * (1 - ((xx - 0.05) / 0.85) ** 2)); }
    for (let j = 0; j < 5; j++) { x.moveTo(-0.8, 0.8 - j * 0.33); x.lineTo(0.9, 0.8 - j * 0.33); }
  }, { w: 0.015, glow: 0, color: 'rgba(255,255,255,.4)' });
  // 큰 미디어 화면: 색 띠가 흘러간다
  const sx = 0.98;
  const sy = 0.55;
  for (let i = 0; i < 8; i++) {
    const hue = (p.hue + i * 25 + t * 360) % 360;
    c.fillStyle = lamp(p, `hsl(${hue} 90% 62%)`);
    c.fillRect(sx + i * 0.11, sy, 0.11, 0.3);
  }
  p.line((x) => x.rect(sx, sy, 0.88, 0.3), { w: 0.025, glow: 0.2 });
  // 지붕 간판
  p.fill(box(-0.55, -1.32, 1.2, 0.24, 0.05), p.pal.dark(p.hue));
  c.font = 'bold 0.19px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = lamp(p, p.pal.accent(p.hue, 78));
  c.shadowColor = c.fillStyle; c.shadowBlur = 8;
  c.fillText('MALL', 0.05, -1.19);
  c.shadowBlur = 0;
  p.line(segs([[-0.4, -1.08, -0.4, -0.95], [0.5, -1.08, 0.5, -0.95]]), { w: 0.025, glow: 0 });
  // 1층 상점가와 차양
  p.fill(box(-1.08, 0.72, 3.02, 0.25, 0.02), lamp(p, 'hsl(40 100% 72% / .7)'), 0.25);
  p.line(segs([[-1.12, 0.68, 1.98, 0.68]]), { w: 0.05, color: p.pal.accent(p.hue, 66), glow: 0.3 });
}

/* ───────── 대교 ───────── */

function cableBridge(p) {
  const c = p.c;
  // 강물과 반사광
  p.fill(box(-2.5, 0.55, 5.0, 0.25, 0), 'hsl(215 60% 14% / .8)');
  for (let i = 0; i < 9; i++) p.fill(box(-2.3 + i * 0.55, 0.62 + (i % 3) * 0.05, 0.28, 0.02, 0), lamp(p, 'hsl(46 100% 70% / .45)'));
  // 교각
  for (const x of [-1.7, 1.7]) p.body(box(x - 0.1, 0.1, 0.2, 0.7, 0.03), { x, y: 0.45, r: 0.4, flat: true });
  // 주탑(위로 갈수록 가늘다)
  p.body(poly([-0.16, 0.8], [-0.1, -2.35], [0.1, -2.35], [0.16, 0.8]), { y: -0.8, r: 2, flat: true });
  p.fill(box(-0.03, -2.2, 0.06, 2.9, 0), 'rgba(255,255,255,.2)');
  // 부채꼴 케이블
  p.line((x) => {
    for (let i = 0; i < 7; i++) {
      const y = -2.2 + i * 0.14;
      const d = 2.35 - i * 0.3;
      x.moveTo(0, y); x.lineTo(d, -0.06); x.moveTo(0, y); x.lineTo(-d, -0.06);
    }
  }, { w: 0.018, color: lamp(p, 'hsl(195 100% 82% / .8)'), glow: 0.3 });
  // 상판(거더)과 아래 조명
  p.body(box(-2.5, -0.08, 5.0, 0.22, 0.03), { r: 2.4, flat: true });
  for (let i = 0; i < 20; i++) p.dot(-2.4 + i * 0.25, 0.1, 0.022, lamp(p, 'hsl(200 100% 75%)'), 0.2);
  // 가로등과 차 불빛
  p.line(segs(Array.from({ length: 9 }, (_, i) => [-2.2 + i * 0.55, -0.08, -2.2 + i * 0.55, -0.3])), { w: 0.018, glow: 0 });
  for (let i = 0; i < 9; i++) p.dot(-2.2 + i * 0.55, -0.31, 0.03, lamp(p, WARM), 0.3);
  for (let i = 0; i < 6; i++) {
    const x = -2.1 + i * 0.78 + hash(i, 1) * 0.2;
    c.fillStyle = p.pal.mid(200 + i * 30);
    c.fillRect(x, -0.17, 0.2, 0.08);
    p.dot(x + 0.2, -0.13, 0.022, i % 2 ? HEAD : RED, 0.3);
  }
  blink(p, 0, -2.38, 0.05, true);
}

/* ───────── 공항 터미널 ───────── */

function airport(p, t) {
  // 뒤에 서 있는 여객기 꼬리
  p.body(poly([-1.6, -0.25], [-1.85, -0.95], [-2.05, -0.95], [-1.98, -0.25]), { x: -1.85, y: -0.6, r: 0.4, h: 200, w: 0.035 });
  p.fill(circle(-1.9, -0.68, 0.07), p.pal.accent(20, 62), 0.2);
  // 관제탑: 위가 넓은 유리 관제실
  p.body(poly([1.6, 0.8], [1.66, -1.45], [1.82, -1.45], [1.88, 0.8]), { x: 1.74, y: -0.3, r: 1.1, flat: true, h: 200 });
  p.body(poly([1.5, -1.42], [1.44, -1.62], [1.52, -1.86], [1.96, -1.86], [2.04, -1.62], [1.98, -1.42]), { x: 1.74, y: -1.64, r: 0.3, w: 0.035 });
  p.fill(poly([1.47, -1.62], [1.53, -1.8], [1.95, -1.8], [2.01, -1.62]), lamp(p, 'hsl(170 90% 76% / .85)'), 0.3);
  p.line(segs([[1.74, -1.86, 1.74, -2.12]]), { w: 0.03 });
  blink(p, 1.74, -2.14, 0.05, t < 0.5);
  // 터미널 본관: 유리벽
  p.body(box(-2.05, -0.35, 3.55, 1.15, 0.02), { x: -0.3, y: 0.2, r: 1.8, flat: true });
  p.fill(box(-1.98, -0.28, 3.4, 0.62, 0), lamp(p, 'hsl(200 80% 78% / .5)'), 0.15);
  p.line((x) => {
    for (let i = 0; i <= 16; i++) { x.moveTo(-1.98 + i * 0.2125, -0.28); x.lineTo(-1.98 + i * 0.2125, 0.34); }
    x.moveTo(-1.98, 0.03); x.lineTo(1.42, 0.03);
  }, { w: 0.012, glow: 0, color: 'rgba(255,255,255,.35)' });
  // 나무 모양 기둥(유리 안쪽)
  p.line((x) => {
    for (const k of [-1.3, -0.3, 0.7]) { x.moveTo(k, 0.34); x.lineTo(k, -0.05); x.lineTo(k - 0.22, -0.28); x.moveTo(k, -0.05); x.lineTo(k + 0.22, -0.28); }
  }, { w: 0.03, color: p.pal.light(p.hue), glow: 0.05 });
  // 한옥 처마처럼 끝이 들린 곡선 지붕
  p.body((x) => {
    x.moveTo(-2.3, -0.48); x.quadraticCurveTo(-2.05, -0.34, -1.6, -0.42); x.quadraticCurveTo(-0.3, -0.78, 1.15, -0.42);
    x.quadraticCurveTo(1.5, -0.34, 1.66, -0.5); x.lineTo(1.6, -0.3); x.quadraticCurveTo(-0.3, -0.6, -2.2, -0.3); x.closePath();
  }, { x: -0.3, y: -0.45, r: 1.8, h: p.hue + 10 });
  // 출발층 고가 도로와 차 불빛
  p.body(box(-2.1, 0.36, 3.65, 0.1, 0.02), { y: 0.41, r: 1.8, w: 0.03 });
  p.line(segs([-1.6, -0.5, 0.6].map((x) => [x, 0.46, x, 0.8])), { w: 0.05, glow: 0 });
  for (let i = 0; i < 6; i++) p.dot(-1.9 + i * 0.6, 0.32, 0.025, i % 2 ? HEAD : RED, 0.3);
  p.fill(box(-1.98, 0.52, 3.4, 0.22, 0), lamp(p, 'hsl(44 90% 70% / .45)'), 0.1);
}

/* ───────── 지하철 열차 ───────── */

function carriage(p, x0, x1, t, { front = false, rear = false, seed = 1 }) {
  const top = -0.82;
  const bot = 0.3;
  p.body((c) => {
    c.moveTo(x0 + (rear ? 0.08 : 0), bot); c.lineTo(x0, top + 0.12); c.quadraticCurveTo(x0, top, x0 + 0.12, top);
    if (front) { c.lineTo(x1 - 0.32, top); c.quadraticCurveTo(x1 - 0.08, top + 0.02, x1, top + 0.55); c.lineTo(x1, bot); }
    else { c.lineTo(x1 - 0.12, top); c.quadraticCurveTo(x1, top, x1, top + 0.12); c.lineTo(x1, bot); }
    c.closePath();
  }, { x: (x0 + x1) / 2, r: 1.6, flat: true, h: 210 });
  // 노선 색 띠(2호선 초록)
  const line = p.mode === 'danger' ? p.pal.light(140) : p.pal.accent(140, 50);
  p.fill(box(x0 + 0.02, -0.12, x1 - x0 - 0.04, 0.1, 0), line, 0.2);
  p.fill(box(x0 + 0.02, top + 0.1, x1 - x0 - 0.04, 0.04, 0), line, 0.1);
  // 문 4개와 그 사이 창
  const len = x1 - x0 - (front ? 0.35 : 0);
  for (let i = 0; i < 4; i++) {
    const dx = x0 + ((i + 0.5) * len) / 4 - 0.12;
    p.fill(box(dx, -0.6, 0.24, 0.86, 0.02), p.pal.mid(210));
    p.line(segs([[dx + 0.12, -0.6, dx + 0.12, 0.26]]), { w: 0.012, glow: 0, color: 'rgba(0,0,0,.6)' });
    p.fill(box(dx + 0.03, -0.54, 0.07, 0.3, 0.01), lamp(p, 'hsl(48 100% 85% / .85)'));
    p.fill(box(dx + 0.14, -0.54, 0.07, 0.3, 0.01), lamp(p, 'hsl(48 100% 85% / .85)'));
    if (i < 3) {
      const wx = dx + 0.3;
      const ww = len / 4 - 0.36;
      p.fill(box(wx, -0.58, ww, 0.34, 0.03), lamp(p, 'hsl(48 100% 85% / .85)'), 0.1);
      for (let k = 0; k < 2; k++) {
        if (hash(i, k, seed) < 0.45) continue;
        const px = wx + ww * (0.3 + k * 0.4);
        p.fill(circle(px, -0.42, 0.045), 'rgba(20,25,40,.7)');
        p.fill(box(px - 0.05, -0.37, 0.1, 0.14, 0.03), 'rgba(20,25,40,.7)');
      }
    }
  }
  // 지붕 냉방 장치
  p.body(box(x0 + len * 0.3, top - 0.1, len * 0.4, 0.1, 0.03), { y: top - 0.05, r: 0.5, h: 210, w: 0.025, glow: 0.05 });
  // 대차와 바퀴
  for (const bx of [x0 + 0.42, x1 - 0.42]) {
    p.fill(box(bx - 0.3, 0.28, 0.6, 0.1, 0.02), p.pal.dark(210));
    wheel(p, bx - 0.17, 0.39, 0.11, t);
    wheel(p, bx + 0.17, 0.39, 0.11, t);
  }
  if (front) {
    p.fill(poly([x1 - 0.3, top + 0.04], [x1 - 0.08, top + 0.06], [x1 - 0.01, top + 0.5], [x1 - 0.3, top + 0.5]), '#0a1420');
    p.fill(box(x1 - 0.28, top + 0.07, 0.17, 0.08, 0.01), lamp(p, 'hsl(30 100% 60%)'), 0.3);
    p.dot(x1 - 0.04, 0.1, 0.05, HEAD, 0.6);
  }
  if (rear) p.dot(x0 + 0.04, 0.12, 0.045, RED, 0.4);
}

function metro(p, t) {
  p.line(segs([[-2.8, 0.5, 2.8, 0.5]]), { w: 0.04, color: p.pal.light(220), glow: 0 });
  carriage(p, -2.75, -0.05, t, { rear: true, seed: 2 });
  carriage(p, 0.05, 2.75, t, { front: true, seed: 5 });
  p.fill(box(-0.08, -0.5, 0.16, 0.6, 0.02), p.pal.dark(210));
  // 외팔 집전장치(팬터그래프)
  p.line(segs([[0.9, -0.82, 1.2, -1.02], [1.2, -1.02, 0.95, -1.16], [0.8, -1.16, 1.12, -1.16]]), { w: 0.03, glow: 0.05 });
}

/** 도시의 큰 시설과 탈것(옆에서 본 모습). 여기 그림이 다른 파일의 같은 이름 그림을 대신한다 */
export const townArt2 = {
  gunship(p, c, t) { apache(p, t); },
  jet(p, c, t) { fighter(p, t); },
  plane(p, c, t) { airliner(p, t); },
  building(p) { office(p); },
  skyscraper(p) { glassTower(p); },
  stadium(p) { arena(p); },
  tower(p, c, t) { supertall(p, t); },
  factory(p, c, t) { plant(p, t); },
  warehouse(p) { logistics(p); },
  txtower(p, c, t) { broadcast(p, t); },
  mall(p, c, t) { mallArt(p, t); },
  bridge(p) { cableBridge(p); },
  terminal(p, c, t) { airport(p, t); },
  subway(p, c, t) { metro(p, t); },
};
