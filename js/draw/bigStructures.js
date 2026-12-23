import { TAU } from '../util.js';
import { blobPath, box, poly, circle } from './pen.js';

/*
 * 도로와 도시의 큰 구조물(옆모습). 몸 반지름 1 좌표, 아래쪽이 +y, 앞이 +x.
 * 땅은 각 그림의 G(아래 표)에 닿는다. creatures 의 sit 를 G 와 같게 둔다.
 */
const { sin, cos } = Math;
const WARM = 'hsl(46 100% 72%)';
const COOL = 'hsl(192 90% 86%)';
const RED = 'hsl(352 100% 60%)';
const RED_OFF = 'hsl(352 60% 24%)';
const SHADE = 'rgba(0,0,0,.45)';

/** 같은 자리에는 늘 같은 값이 나오는 0~1 난수 */
const hash = (a, b, s = 1) => {
  const v = sin(a * 12.99 + b * 78.23 + s * 37.7) * 43758.55;
  return v - Math.floor(v);
};
/** 아직 못 먹는 물건은 불빛을 어둡게, 위협이면 붉게 */
const lamp = (p, col) => (p.mode === 'locked' ? 'hsl(46 30% 42%)' : p.mode === 'danger' ? 'hsl(354 80% 62%)' : col);
const ink = (p, a = 1) => `rgba(236,244,255,${a * (p.mode === 'locked' ? 0.5 : p.mode === 'danger' ? 0.75 : 1)})`;
const segs = (list) => (c) => {
  for (const [x1, y1, x2, y2] of list) { c.moveTo(x1, y1); c.lineTo(x2, y2); }
};
const thin = (p, path, color, w = 0.02) => p.line(path, { color, w, glow: 0 });
const blink = (p, x, y, r, on) => p.dot(x, y, r, on ? lamp(p, RED) : RED_OFF, on ? 0.9 : 0);

/** 불 켜진 창 격자 */
function panes(p, x, y, w, h, cols, rows, { seed = 1, col = WARM, alt = COOL, on = 0.7, gap = 0.3 } = {}) {
  const cw = w / cols;
  const rh = h / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const k = hash(i, j, seed);
      p.c.fillStyle = k > on ? SHADE : lamp(p, k < on * 0.25 ? alt : col);
      p.c.fillRect(x + i * cw + (cw * gap) / 2, y + j * rh + (rh * gap) / 2, cw * (1 - gap), rh * (1 - gap));
    }
  }
}

function label(p, text, x, y, size, color = ink(p)) {
  const { c } = p;
  c.font = `bold ${size}px "Malgun Gothic", sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(text, x, y);
}

function wheel(p, x, y, r) {
  p.body(circle(x, y, r), { x, y, r, h: 220, w: 0.03 });
  p.body(circle(x, y, r * 0.5), { x, y, r: r * 0.5, w: 0.02, glow: 0 });
}

/* ---------- 1. 이동식 크레인: 다축 차체, 펼친 아웃리거, 비스듬한 텔레스코픽 붐 ---------- */
const CRANE_G = 1.4;
function crane(p, c, t) {
  const G = CRANE_G;
  const sway = sin(TAU * t) * 0.04;
  // 아웃리거: 차체 옆으로 뻗어 받침판으로 땅을 딛는다
  for (const x0 of [-1.35, 0.55]) {
    p.body(box(x0 - 0.42, G - 0.52, 0.84, 0.1, 0.02), { y: G - 0.47, r: 0.4, h: 40, w: 0.025 });
    p.body(box(x0 - 0.06, G - 0.45, 0.12, 0.4, 0.02), { y: G - 0.25, r: 0.25, h: 40, w: 0.025 });
    p.body(box(x0 - 0.16, G - 0.06, 0.32, 0.06, 0.01), { y: G - 0.03, r: 0.2, h: 220, w: 0.02, glow: 0 });
  }
  // 차체(캐리어): 길고 낮다
  p.body(box(-1.7, G - 0.62, 2.85, 0.34, 0.05), { y: G - 0.45, r: 1.4, h: p.hue, flat: true });
  p.fill(box(-1.66, G - 0.38, 2.77, 0.05, 0), 'rgba(0,0,0,.35)');
  // 바퀴 다섯 축(아웃리거로 들려 땅에서 살짝 떠 있다)
  for (const x0 of [-1.45, -1.1, -0.2, 0.15, 0.5]) wheel(p, x0, G - 0.2, 0.16);
  // 앞 운전실
  p.body(poly([0.78, G - 0.62], [0.82, G - 1.05], [1.1, G - 1.05], [1.22, G - 0.78], [1.22, G - 0.3], [0.78, G - 0.3]), { x: 1, y: G - 0.7, r: 0.4 });
  p.fill(poly([0.86, G - 0.98], [1.06, G - 0.98], [1.14, G - 0.8], [0.86, G - 0.8]), 'rgba(170,225,250,.6)');
  p.dot(1.2, G - 0.42, 0.035, '#fff6cf', 0.4);
  // 위 회전체(상부)와 조종석
  p.body(box(-1.35, G - 0.95, 1.0, 0.34, 0.06), { x: -0.85, y: G - 0.8, r: 0.6, h: p.hue });
  p.body(box(-0.5, G - 1.12, 0.3, 0.42, 0.05), { x: -0.35, y: G - 0.9, r: 0.3 });
  p.fill(box(-0.46, G - 1.06, 0.22, 0.16, 0.02), 'rgba(170,225,250,.6)');
  p.body(box(-1.62, G - 0.92, 0.3, 0.3, 0.03), { x: -1.47, y: G - 0.77, r: 0.25, h: 220 }); // 균형추
  // 붐: 세 마디가 차례로 가늘어지며 약 52도로 뻗는다
  const ang = -0.9;
  const bx = -0.95;
  const by = G - 0.95;
  const ux = cos(ang);
  const uy = sin(ang);
  const nx = -uy;
  const ny = ux;
  const seg = [[0, 1.45, 0.13], [1.35, 2.5, 0.1], [2.4, 3.35, 0.075]];
  for (const [a, b, w] of seg) {
    p.body(poly(
      [bx + ux * a + nx * w, by + uy * a + ny * w], [bx + ux * b + nx * w, by + uy * b + ny * w],
      [bx + ux * b - nx * w, by + uy * b - ny * w], [bx + ux * a - nx * w, by + uy * a - ny * w],
    ), { x: bx + ux * (a + b) / 2, y: by + uy * (a + b) / 2, r: 0.8, h: 46, w: 0.03 });
  }
  // 붐을 세우는 유압 실린더
  p.line(segs([[-0.55, G - 0.92, bx + ux * 0.9, by + uy * 0.9]]), { w: 0.07, color: p.pal.light(220), glow: 0 });
  // 붐 끝의 도르래와 늘어진 줄, 고리에 걸린 철골 보
  const tx = bx + ux * 3.35;
  const ty = by + uy * 3.35;
  p.dot(tx, ty, 0.06, p.pal.light(46), 0.1);
  const hx = tx + sway;
  const hy = G - 1.75; // 짐이 운전실 위로 떠 있게
  thin(p, segs([[tx, ty, hx, hy]]), ink(p, 0.7), 0.018);
  p.body(box(hx - 0.05, hy, 0.1, 0.1, 0.02), { x: hx, y: hy + 0.05, r: 0.1, h: 46, w: 0.02 });
  thin(p, segs([[hx, hy + 0.1, hx - 0.32, hy + 0.3], [hx, hy + 0.1, hx + 0.32, hy + 0.3]]), ink(p, 0.6), 0.014);
  p.body(box(hx - 0.42, hy + 0.3, 0.84, 0.08, 0.01), { x: hx, y: hy + 0.34, r: 0.4, h: 18, w: 0.025 });
  blink(p, tx, ty - 0.08, 0.04, t % 0.5 < 0.25);
}

/* ---------- 2. 송전탑: 가늘고 높은 격자 철탑, 팔 3단, 늘어진 전선 ---------- */
const PYLON_G = 1.95;
function pylon(p) {
  const G = PYLON_G;
  const top = -2.05;
  // 다리 폭: 바닥에서 넓고 위로 갈수록 좁아진다
  const half = (y) => 0.12 + 0.42 * ((y - top) / (G - top)) ** 1.6;
  const rows = [G, 1.2, 0.55, 0.0, -0.45, -0.9, -1.3, -1.65, top + 0.1];
  const steel = p.pal.light(p.hue);
  // 두 다리
  p.line((x) => {
    x.moveTo(-half(G), G); rows.forEach((y) => x.lineTo(-half(y), y));
    x.moveTo(half(G), G); rows.forEach((y) => x.lineTo(half(y), y));
  }, { w: 0.05, glow: 0.12 });
  // X자 버팀대
  p.line((x) => {
    for (let i = 0; i < rows.length - 1; i++) {
      const y1 = rows[i];
      const y2 = rows[i + 1];
      x.moveTo(-half(y1), y1); x.lineTo(half(y2), y2);
      x.moveTo(half(y1), y1); x.lineTo(-half(y2), y2);
      x.moveTo(-half(y2), y2); x.lineTo(half(y2), y2);
    }
  }, { w: 0.022, color: steel, glow: 0.04 });
  // 팔 3단: 가운데 팔이 가장 길다(이중 회선)
  const arms = [[-1.65, 0.62], [-1.05, 0.78], [-0.45, 0.66]];
  for (const [y, len] of arms) {
    const w0 = half(y);
    p.line((x) => {
      for (const s of [-1, 1]) {
        x.moveTo(s * w0, y); x.lineTo(s * (w0 + len), y);
        x.moveTo(s * w0, y + 0.12); x.lineTo(s * (w0 + len), y);
        for (let k = 1; k < 4; k++) { const ax = s * (w0 + (len * k) / 4); x.moveTo(ax, y); x.lineTo(ax - s * 0.06, y + 0.09 * (1 - k / 4)); }
      }
    }, { w: 0.026, color: steel, glow: 0.04 });
    // 애자(늘어진 유리 구슬 줄)와 전선
    for (const s of [-1, 1]) {
      const ex = s * (w0 + len - 0.03);
      p.line(segs([[ex, y, ex, y + 0.24]]), { w: 0.028, color: lamp(p, 'hsl(190 70% 72%)'), glow: 0.1 });
      for (let k = 0; k < 4; k++) p.dot(ex, y + 0.05 + k * 0.05, 0.022, lamp(p, 'hsl(190 70% 80%)'), 0);
      thin(p, (x) => { x.moveTo(ex, y + 0.24); x.quadraticCurveTo(ex + s * 0.5, y + 0.5, ex + s * 1.0, y + 0.42); }, 'rgba(200,215,230,.55)', 0.016);
    }
  }
  // 꼭대기 피뢰선 받침과 항공 표시
  p.line(segs([[-0.3, top + 0.1, 0.3, top + 0.1], [-0.3, top + 0.1, 0, top - 0.05], [0.3, top + 0.1, 0, top - 0.05]]), { w: 0.026, color: steel, glow: 0.04 });
  thin(p, (x) => { x.moveTo(-0.3, top + 0.1); x.quadraticCurveTo(-0.8, top + 0.32, -1.3, top + 0.24); x.moveTo(0.3, top + 0.1); x.quadraticCurveTo(0.8, top + 0.32, 1.3, top + 0.24); }, 'rgba(200,215,230,.45)', 0.012);
  // 기초 콘크리트
  for (const s of [-1, 1]) p.body(box(s * half(G) - 0.09, G - 0.06, 0.18, 0.08, 0.02), { x: s * half(G), y: G - 0.02, r: 0.12, h: 220, w: 0.02, glow: 0 });
  // 붉고 흰 띠(항공 장애 표시)를 위쪽 다리에
  for (const y of [-1.95, -1.8]) p.fill(box(-half(y), y, half(y) * 2, 0.05, 0), lamp(p, RED), 0.1);
}

/* ---------- 3. 주차 타워: 좁고 높은 기계식, 층마다 차가 보이는 칸 ---------- */
const PARK_G = 1.75;
const PARK_TOP = -1.85;
function parkTower(p, c, t) {
  const G = PARK_G;
  const W = 0.5; // 절반 폭: 높이(3.6)의 약 1/4
  p.body(box(-W, PARK_TOP, W * 2, G - PARK_TOP, 0.03), { y: (G + PARK_TOP) / 2, r: 2, flat: true });
  // 가운데 승강로
  p.fill(box(-0.07, PARK_TOP + 0.12, 0.14, G - PARK_TOP - 0.55, 0), 'rgba(0,0,0,.4)');
  const floors = 12;
  const fh = (G - 0.5 - (PARK_TOP + 0.15)) / floors;
  const lift = PARK_TOP + 0.15 + ((t * floors) % floors) * fh;
  p.fill(box(-0.06, lift, 0.12, fh * 0.8, 0.01), lamp(p, WARM), 0.3);
  for (let j = 0; j < floors; j++) {
    const y = PARK_TOP + 0.15 + j * fh;
    thin(p, segs([[-W + 0.03, y + fh, W - 0.03, y + fh]]), 'rgba(200,230,255,.25)', 0.012);
    for (const s of [-1, 1]) {
      const cx = s * 0.28;
      if (hash(j, s, 3) < 0.25) continue; // 빈 칸
      const hue = [205, 350, 48, 150, 0][Math.floor(hash(s, j, 9) * 5)];
      const cw = 0.34;
      p.fill((x) => {
        x.moveTo(cx - cw / 2, y + fh * 0.85); x.lineTo(cx - cw / 2, y + fh * 0.55);
        x.lineTo(cx - cw * 0.25, y + fh * 0.32); x.lineTo(cx + cw * 0.22, y + fh * 0.32);
        x.lineTo(cx + cw / 2, y + fh * 0.55); x.lineTo(cx + cw / 2, y + fh * 0.85); x.closePath();
      }, hue === 0 ? 'hsl(0 0% 80% / .8)' : p.pal.light(hue));
      p.dot(cx - cw * 0.3, y + fh * 0.86, 0.025, '#05070c', 0);
      p.dot(cx + cw * 0.3, y + fh * 0.86, 0.025, '#05070c', 0);
    }
  }
  // 세로 철골 기둥
  p.line(segs([[-W + 0.03, PARK_TOP, -W + 0.03, G], [W - 0.03, PARK_TOP, W - 0.03, G]]), { w: 0.03, glow: 0.06 });
  // 꼭대기 간판
  p.body(box(-W - 0.04, PARK_TOP - 0.24, (W + 0.04) * 2, 0.26, 0.04), { y: PARK_TOP - 0.11, r: 0.5, h: 210 });
  label(p, 'P 주차', 0, PARK_TOP - 0.1, 0.15, lamp(p, 'hsl(200 100% 80%)'));
  blink(p, 0, PARK_TOP - 0.3, 0.035, t % 0.5 < 0.25);
  // 1층 입구(차 한 대 들어가는 문)와 신호등
  p.body(box(-W - 0.08, G - 0.5, (W + 0.08) * 2, 0.5, 0.03), { y: G - 0.25, r: 0.6, h: 220, flat: true });
  p.fill(box(-0.3, G - 0.4, 0.6, 0.4, 0.02), 'rgba(0,0,0,.6)');
  p.fill(box(-0.28, G - 0.38, 0.56, 0.08, 0), lamp(p, WARM), 0.3);
  p.dot(0.42, G - 0.42, 0.035, t % 1 < 0.5 ? lamp(p, 'hsl(140 90% 60%)') : RED_OFF, 0.5);
  p.fill(poly([-0.4, G], [0.4, G], [0.5, G + 0.02], [-0.5, G + 0.02]), 'rgba(255,240,180,.25)');
}

/* ---------- 4. 아파트 단지: 높이가 다른 동 다섯 개가 겹쳐 선다 ---------- */
const APT_G = 1.0;
function aptTower(p, x, w, h, seed, back) {
  const G = APT_G;
  const y0 = G - h;
  p.body(box(x - w / 2, y0, w, h, 0.03), { x, y: y0 + h / 2, r: h * 0.7, flat: true, h: back ? p.hue + 18 : p.hue, w: back ? 0.03 : 0.045, glow: back ? 0.08 : p.pal.glow });
  // 옥상 기계실과 동 번호
  p.body(box(x - w * 0.18, y0 - 0.12, w * 0.36, 0.12, 0.02), { x, y: y0 - 0.06, r: 0.2, w: 0.025, glow: 0 });
  label(p, `${101 + seed}`, x, y0 + 0.12, 0.11, back ? ink(p, 0.45) : ink(p, 0.85));
  // 층마다 발코니 창
  const floors = Math.round(h / 0.085);
  panes(p, x - w / 2 + 0.03, y0 + 0.24, w - 0.06, h - 0.3, 4, floors - 3, { seed, on: back ? 0.55 : 0.7, gap: 0.34 });
  // 가운데 계단실 세로 줄
  p.fill(box(x - 0.02, y0 + 0.22, 0.04, h - 0.3, 0), 'rgba(0,0,0,.35)');
}
function aptBlock(p) {
  const G = APT_G;
  // 뒤쪽 동(어둡고 높다)
  aptTower(p, -1.25, 0.7, 2.0, 2, true);
  aptTower(p, 0.6, 0.7, 2.2, 4, true);
  // 앞쪽 동
  aptTower(p, -1.9, 0.6, 1.4, 0, false);
  aptTower(p, -0.35, 0.66, 1.65, 1, false);
  aptTower(p, 1.6, 0.62, 1.5, 3, false);
  // 단지 담장, 정문, 나무
  p.body(box(-2.3, G - 0.12, 4.6, 0.12, 0.02), { y: G - 0.06, r: 2, h: 220, w: 0.025, glow: 0 });
  for (const x0 of [-2.15, -1.45, -0.95, 0.15, 1.05, 2.15]) {
    p.body((x) => blobPath(x, [[x0 - 0.13, G - 0.14], [x0 - 0.1, G - 0.3], [x0, G - 0.36], [x0 + 0.1, G - 0.3], [x0 + 0.13, G - 0.14]]), { x: x0, y: G - 0.25, r: 0.15, h: 130, w: 0.02 });
  }
  p.body(box(0.25, G - 0.32, 0.5, 0.2, 0.03), { x: 0.5, y: G - 0.22, r: 0.3, h: 200 });
  label(p, '푸른마을', 0.5, G - 0.22, 0.09, lamp(p, WARM));
}

/* ---------- 5. 돔 경기장: 낮고 넓은 은빛 돔, 지붕 골조, 둘레 조명 ---------- */
const DOME_G = 0.75;
function dome(p, c, t) {
  const G = DOME_G;
  const RX = 2.05;
  const wallTop = G - 0.42;
  const H = 0.95; // 벽 위로 솟은 돔 높이(전체 높이 약 1/3.3)
  const roofY = (x) => wallTop - H * Math.sqrt(Math.max(0, 1 - (x / RX) ** 2));
  // 아래 관중석 벽
  p.body(box(-RX - 0.08, wallTop, (RX + 0.08) * 2, G - wallTop, 0.05), { y: (wallTop + G) / 2, r: 2, h: p.hue + 10, flat: true });
  // 돔 지붕(테프론 막)
  const roof = (x) => {
    x.moveTo(-RX, wallTop);
    for (let i = 0; i <= 40; i++) { const xx = -RX + (i / 40) * RX * 2; x.lineTo(xx, roofY(xx)); }
    x.closePath();
  };
  p.body(roof, { y: wallTop - H * 0.5, r: 2.2, h: 210 });
  const g = c.createLinearGradient(0, wallTop - H, 0, wallTop);
  g.addColorStop(0, 'rgba(230,240,255,.28)'); g.addColorStop(1, 'rgba(230,240,255,0)');
  p.fill(roof, g);
  // 골조: 세로 아치와 가로 링
  thin(p, (x) => {
    for (let k = 1; k < 10; k++) {
      const xx = -RX + (k / 10) * RX * 2;
      x.moveTo(xx * 0.98, wallTop); x.lineTo(xx * 0.98, roofY(xx) + 0.02);
    }
    for (const f of [0.35, 0.65, 0.88]) {
      const yy = wallTop - H * f;
      const hw = RX * Math.sqrt(1 - f * f);
      x.moveTo(-hw, yy); x.quadraticCurveTo(0, yy + 0.08, hw, yy);
    }
  }, 'rgba(200,225,255,.35)', 0.014);
  // 지붕 꼭대기 채광 띠
  p.fill(box(-0.5, wallTop - H - 0.01, 1.0, 0.05, 0.02), lamp(p, COOL), 0.3);
  // 둘레 조명: 차례로 흐른다
  const n = 24;
  for (let i = 0; i < n; i++) {
    const xx = -RX + ((i + 0.5) / n) * RX * 2;
    const on = (i / n + t) % 1 < 0.5;
    p.dot(xx, wallTop + 0.07, 0.03, on ? lamp(p, WARM) : 'rgba(255,230,160,.25)', on ? 0.4 : 0);
  }
  // 출입구 아치들
  for (const x0 of [-1.4, -0.45, 0.45, 1.4]) {
    p.fill((x) => { x.moveTo(x0 - 0.17, G); x.lineTo(x0 - 0.17, G - 0.14); x.quadraticCurveTo(x0, G - 0.28, x0 + 0.17, G - 0.14); x.lineTo(x0 + 0.17, G); x.closePath(); }, 'rgba(0,0,0,.55)');
    p.fill(box(x0 - 0.15, G - 0.08, 0.3, 0.04, 0), lamp(p, WARM), 0.2);
  }
  label(p, 'SKY DOME', 0, wallTop + 0.2, 0.13, ink(p, 0.85));
}

/* ---------- 6. 초고층 빌딩: 붉은 외골조 기둥과 X 버팀, 꼭대기 위로 솟은 틀 ---------- */
const MEGA_G = 2.45;
const MEGA_TOP = -2.25;
function megatower(p, c, t) {
  const G = MEGA_G;
  const W = 0.62; // 높이 4.7 대 폭 1.24: 실제(333 m, 약 80 m 폭)와 비슷
  const bodyTop = MEGA_TOP + 0.35;
  p.body(box(-W, bodyTop, W * 2, G - 0.35 - bodyTop, 0.02), { y: 0, r: 2.6, flat: true });
  // 유리 반사
  const g = c.createLinearGradient(-W, 0, W, 0);
  g.addColorStop(0, 'rgba(170,220,255,.22)'); g.addColorStop(0.5, 'rgba(170,220,255,0)'); g.addColorStop(1, 'rgba(170,220,255,.1)');
  p.fill(box(-W, bodyTop, W * 2, G - 0.35 - bodyTop, 0), g);
  // 층마다 창
  const floors = 40;
  const fh = (G - 0.45 - (bodyTop + 0.1)) / floors;
  for (let j = 0; j < floors; j++) {
    for (let k = 0; k < 7; k++) {
      const v = hash(k, j, 11);
      if (v > 0.68) continue;
      c.fillStyle = lamp(p, v < 0.12 ? WARM : 'hsl(200 100% 82% / .85)');
      c.fillRect(-W + 0.14 + k * ((W * 2 - 0.28) / 7) + 0.015, bodyTop + 0.1 + j * fh, (W * 2 - 0.28) / 7 - 0.03, fh * 0.55);
    }
  }
  // 붉은 외골조: 모서리 큰 기둥 둘과 층 묶음마다 X 버팀
  const red = p.mode === 'food' ? 'hsl(354 78% 52%)' : p.pal.light(354);
  const colW = 0.1;
  for (const s of [-1, 1]) {
    p.body(box(s * W - colW / 2 - (s > 0 ? 0 : 0), MEGA_TOP, colW, G - MEGA_TOP - 0.3, 0.02), { x: s * W, y: 0, r: 2.6, h: 354, rim: red, w: 0.035, flat: true });
  }
  const bands = [bodyTop + 0.2, -0.75, 0.55, 1.8];
  p.line((x) => {
    for (let i = 0; i < bands.length - 1; i++) {
      const y1 = bands[i];
      const y2 = bands[i + 1];
      x.moveTo(-W, y1); x.lineTo(W, y2); x.moveTo(W, y1); x.lineTo(-W, y2);
      x.moveTo(-W, y2); x.lineTo(W, y2);
    }
  }, { w: 0.05, color: red, glow: 0.25 });
  // 꼭대기: 지붕 위로 솟은 붉은 틀(빈 사각 테)
  p.line(segs([[-W, bodyTop, -W, MEGA_TOP], [W, bodyTop, W, MEGA_TOP], [-W, MEGA_TOP + 0.02, W, MEGA_TOP + 0.02]]), { w: 0.06, color: red, glow: 0.3 });
  p.line(segs([[-W, MEGA_TOP + 0.02, 0, bodyTop], [W, MEGA_TOP + 0.02, 0, bodyTop]]), { w: 0.035, color: red, glow: 0.2 });
  blink(p, -W, MEGA_TOP - 0.06, 0.045, t % 0.5 < 0.25);
  blink(p, W, MEGA_TOP - 0.06, 0.045, t % 0.5 < 0.25);
  // 저층 로비(유리 아트리움)
  p.body(box(-W - 0.35, G - 0.35, (W + 0.35) * 2, 0.35, 0.03), { y: G - 0.17, r: 1.2, flat: true, h: p.hue + 20 });
  p.fill(box(-W - 0.28, G - 0.27, (W + 0.28) * 2, 0.17, 0.02), lamp(p, 'hsl(44 90% 74% / .7)'), 0.25);
}

/* ---------- 7. 화력발전소: 붉고 흰 굴뚝 둘, 보일러 건물, 터빈동, 석탄 운반대 ---------- */
const PLANT_G = 1.15;
function smoke(p, x, y, t, k) {
  for (let i = 0; i < 5; i++) {
    const u = (t + i / 5 + k * 0.13) % 1;
    const r = 0.08 + u * 0.22;
    const a = (1 - u) * (p.mode === 'locked' ? 0.12 : 0.28);
    p.fill(circle(x + u * 0.55 + sin(u * 5 + k) * 0.05, y - u * 0.75, r), `rgba(200,205,215,${a})`);
  }
}
function powerplant(p, c, t) {
  const G = PLANT_G;
  // 굴뚝: 높이 약 2.6(전체 폭 4.4의 약 0.6배), 아래가 조금 넓다
  const stacks = [[1.25, 2.65], [1.75, 2.45]];
  for (const [x0, h] of stacks) {
    const top = G - h;
    const shape = poly([x0 - 0.15, G], [x0 - 0.09, top], [x0 + 0.09, top], [x0 + 0.15, G]);
    p.body(shape, { x: x0, y: G - h / 2, r: h * 0.6, h: 220, flat: true });
    // 위쪽 붉고 흰 띠
    for (let i = 0; i < 4; i++) {
      const y = top + i * 0.14;
      const hw = 0.09 + (0.06 * (y - top)) / h;
      p.fill(box(x0 - hw, y, hw * 2, 0.07, 0), lamp(p, i % 2 ? 'hsl(0 0% 92%)' : RED), 0.1);
    }
    blink(p, x0, top + 0.02, 0.035, t % 0.5 < 0.25);
    blink(p, x0 - 0.12, G - h * 0.5, 0.03, t % 0.5 < 0.25);
    smoke(p, x0, top - 0.05, t, x0);
  }
  // 보일러 건물: 높은 상자, 철골이 드러난다
  p.body(box(-0.35, G - 1.4, 1.1, 1.4, 0.03), { x: 0.2, y: G - 0.7, r: 1.2, flat: true });
  thin(p, (x) => {
    for (let i = 1; i < 6; i++) { const yy = G - 1.4 + i * 0.23; x.moveTo(-0.35, yy); x.lineTo(0.75, yy); }
    for (let i = 1; i < 4; i++) { const xx = -0.35 + i * 0.275; x.moveTo(xx, G - 1.4); x.lineTo(xx, G); }
  }, 'rgba(200,225,255,.22)', 0.014);
  panes(p, -0.3, G - 1.35, 1.0, 1.25, 8, 10, { seed: 5, on: 0.35, gap: 0.55 });
  // 보일러에서 굴뚝으로 가는 연도
  p.body(box(0.75, G - 0.95, 1.05, 0.22, 0.03), { x: 1.25, y: G - 0.84, r: 0.6, h: 220 });
  // 터빈동: 낮고 긴 건물
  p.body(box(-1.6, G - 0.75, 1.3, 0.75, 0.03), { x: -0.95, y: G - 0.38, r: 1, flat: true, h: p.hue + 16 });
  p.fill(box(-1.55, G - 0.55, 1.2, 0.08, 0), lamp(p, WARM), 0.2);
  label(p, '화력발전소', -0.95, G - 0.3, 0.12, ink(p, 0.8));
  // 석탄 저장 돔과 비스듬한 운반대
  p.body((x) => { x.moveTo(-2.2, G); x.quadraticCurveTo(-2.2, G - 0.62, -1.75, G - 0.62); x.quadraticCurveTo(-1.3, G - 0.62, -1.3, G); x.closePath(); }, { x: -1.75, y: G - 0.3, r: 0.5, h: 210 });
  p.line(segs([[-1.75, G - 0.6, -0.35, G - 1.15]]), { w: 0.07, color: p.pal.light(40), glow: 0.05 });
  thin(p, segs([[-1.4, G - 0.73, -1.4, G - 0.0], [-0.9, G - 0.93, -0.9, G - 0.75]]), p.pal.light(40), 0.03);
  // 담장
  p.body(box(-2.25, G - 0.08, 4.4, 0.08, 0.01), { y: G - 0.04, r: 2, h: 220, w: 0.02, glow: 0 });
}

export const bigStructuresArt = {
  crane(p, c, t) { crane(p, c, t); },
  pylon(p) { pylon(p); },
  parkTower(p, c, t) { parkTower(p, c, t); },
  aptBlock(p) { aptBlock(p); },
  dome(p, c, t) { dome(p, c, t); },
  megatower(p, c, t) { megatower(p, c, t); },
  powerplant(p, c, t) { powerplant(p, c, t); },
};

/** 각 그림이 땅에 닿는 y(= sit) */
export const BIG_GROUND = { crane: CRANE_G, pylon: PYLON_G, parkTower: PARK_G, aptBlock: APT_G, dome: DOME_G, megatower: MEGA_G, powerplant: PLANT_G };
