import { TAU, hash, clamp } from '../util.js';
import { buildingsIn, lampsIn, rayLength, CELL, STREET } from '../game/blocks.js';

/**
 * 위에서 내려다본 밤의 뒷골목. 아스팔트 이면도로, 다세대 주택 옥상(초록 방수 페인트, 물탱크, 계단실, 실외기,
 * 빨래, 고무 대야 화분), 기와지붕, 가게 불빛이 길에 번지는 모습, 가로등 빛 웅덩이.
 */
const SHADOW = { x: 45, y: 60 };
const NIGHT = 'rgba(3,5,16,.3)';
/** 가로등 빛이 보이는 범위(경보가 오르는 범위보다 조금 넓게 번진다) */
const LIGHT_SPREAD = 1.25;
const VIEW_RAYS = 22;

const rnd = (b, k) => hash(Math.floor(b[0]), Math.floor(b[1]), k);

let asphalt = null;
function asphaltPattern(c) {
  if (asphalt) return asphalt;
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S; cv.height = S;
  const t = cv.getContext('2d');
  t.fillStyle = '#272833'; t.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) {
    const l = Math.random() < 0.5 ? 14 + Math.random() * 8 : 26 + Math.random() * 14;
    t.fillStyle = `hsl(235 8% ${l}% / ${0.35 + Math.random() * 0.4})`;
    t.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 1.6, 1 + Math.random() * 1.6);
  }
  // 갈라진 금과 덧씌운 자국
  t.strokeStyle = 'rgba(8,8,14,.55)'; t.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    let x = Math.random() * S; let y = Math.random() * S;
    t.beginPath(); t.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 40; y += (Math.random() - 0.5) * 40; t.lineTo(x, y); }
    t.stroke();
  }
  t.fillStyle = 'rgba(60,62,76,.25)';
  t.fillRect(40, 150, 90, 46);
  asphalt = c.createPattern(cv, 'repeat');
  return asphalt;
}

const viewBox = (g, pad = 0) => {
  const hw = g.view.w / 2 / g.cam.zoom + pad;
  const hh = g.view.h / 2 / g.cam.zoom + pad;
  return { x0: g.cam.x - hw, y0: g.cam.y - hh, x1: g.cam.x + hw, y1: g.cam.y + hh };
};

function streetMarks(c, b) {
  const edge = STREET / 2 - 34;
  c.strokeStyle = 'rgba(235,235,225,.32)';
  c.lineWidth = 9;
  c.setLineDash([90, 60]);
  c.beginPath();
  for (let i = Math.floor(b.x0 / CELL); i <= Math.ceil(b.x1 / CELL); i++) {
    for (const s of [-1, 1]) { c.moveTo(i * CELL + s * edge, b.y0); c.lineTo(i * CELL + s * edge, b.y1); }
  }
  for (let j = Math.floor(b.y0 / CELL); j <= Math.ceil(b.y1 / CELL); j++) {
    for (const s of [-1, 1]) { c.moveTo(b.x0, j * CELL + s * edge); c.lineTo(b.x1, j * CELL + s * edge); }
  }
  c.stroke();
  c.setLineDash([]);
  // 교차로 앞 횡단보도와 바닥 글씨
  for (let i = Math.floor(b.x0 / CELL); i <= Math.ceil(b.x1 / CELL); i++) {
    for (let j = Math.floor(b.y0 / CELL); j <= Math.ceil(b.y1 / CELL); j++) {
      const x = i * CELL;
      const y = j * CELL;
      c.fillStyle = 'rgba(240,240,232,.4)';
      // 횡단보도는 교차로 바로 바깥, 길 폭 안에만 칠한다
      for (let k = -3; k <= 3; k++) {
        const o = k * 66;
        if (hash(i, j, 51) < 0.6) { c.fillRect(x - STREET / 2 - 150, y + o - 20, 120, 40); c.fillRect(x + STREET / 2 + 30, y + o - 20, 120, 40); }
        if (hash(i, j, 52) < 0.6) { c.fillRect(x + o - 20, y - STREET / 2 - 150, 40, 120); c.fillRect(x + o - 20, y + STREET / 2 + 30, 40, 120); }
      }
      if (hash(i, j, 53) < 0.5) {
        c.save();
        c.translate(x + CELL * 0.32, y + STREET * 0.22);
        c.fillStyle = 'rgba(245,225,120,.38)';
        c.font = '900 92px "Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('천천히', 0, 0);
        c.restore();
      }
    }
  }
}

/** 옥상 위 물건 하나. 칸(slot) 안에 그린다 */
const ROOF_ITEMS = [
  // 물탱크: 하늘색이나 스테인리스 원통을 위에서 본 모습
  (c, x, y, s, k) => {
    const r = s * 0.28;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(x + 25, y + 30, r, 0, TAU); c.fill();
    const steel = k < 0.5;
    const gr = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    gr.addColorStop(0, steel ? '#d8dde4' : '#9fd2ec'); gr.addColorStop(1, steel ? '#6f7782' : '#3c7fa6');
    c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 8; c.beginPath(); c.arc(x, y, r * 0.62, 0, TAU); c.stroke();
    c.fillStyle = steel ? '#8b939d' : '#2f6c90'; c.beginPath(); c.arc(x, y, r * 0.22, 0, TAU); c.fill();
  },
  // 실외기 줄
  (c, x, y, s, k) => {
    const n = 2 + Math.floor(k * 3);
    const w = s * 0.2;
    for (let i = 0; i < n; i++) {
      const ux = x - (n * w * 1.1) / 2 + i * w * 1.1;
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(ux + 18, y - w * 0.32 + 22, w, w * 0.66);
      c.fillStyle = '#c9ccd2'; c.fillRect(ux, y - w * 0.32, w, w * 0.66);
      c.strokeStyle = '#7d828c'; c.lineWidth = 6; c.beginPath(); c.arc(ux + w * 0.5, y, w * 0.22, 0, TAU); c.stroke();
    }
  },
  // 빨랫줄과 널린 빨래
  (c, x, y, s, k) => {
    const half = s * 0.42;
    c.strokeStyle = 'rgba(220,220,220,.5)'; c.lineWidth = 5;
    for (const dy of [-s * 0.12, s * 0.12]) { c.beginPath(); c.moveTo(x - half, y + dy); c.lineTo(x + half, y + dy); c.stroke(); }
    const colors = ['#e8e3d6', '#d1495b', '#3d7dca', '#f2c14e', '#7bc67b', '#f4f4f4'];
    for (let i = 0; i < 7; i++) {
      const lx = x - half + 40 + i * (half * 2 - 80) / 6;
      c.fillStyle = colors[Math.floor(hash(i, k * 99, 3) * colors.length)];
      c.fillRect(lx - 28, y + (i % 2 ? s * 0.12 : -s * 0.12) - 10, 56, 44);
    }
  },
  // 고무 대야 화분(고추, 상추)
  (c, x, y, s) => {
    for (let i = 0; i < 4; i++) {
      const px = x - s * 0.3 + (i % 2) * s * 0.6 * 0.5 + Math.floor(i / 2) * s * 0.3;
      const py = y - s * 0.12 + (i % 2) * s * 0.24;
      c.fillStyle = '#a5281f'; c.beginPath(); c.arc(px, py, s * 0.1, 0, TAU); c.fill();
      c.fillStyle = '#3f8f3a'; c.beginPath(); c.arc(px, py, s * 0.072, 0, TAU); c.fill();
      c.fillStyle = '#6fbf55'; c.beginPath(); c.arc(px - 8, py - 8, s * 0.035, 0, TAU); c.fill();
    }
  },
  // 위성 안테나와 태양열 판
  (c, x, y, s) => {
    c.fillStyle = '#2c3d5c'; c.fillRect(x - s * 0.3, y - s * 0.16, s * 0.42, s * 0.3);
    c.strokeStyle = 'rgba(160,190,230,.5)'; c.lineWidth = 4;
    for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x - s * 0.3 + i * s * 0.105, y - s * 0.16); c.lineTo(x - s * 0.3 + i * s * 0.105, y + s * 0.14); c.stroke(); }
    c.fillStyle = '#d9dbe0'; c.beginPath(); c.ellipse(x + s * 0.25, y, s * 0.09, s * 0.12, 0.5, 0, TAU); c.fill();
  },
];

const ROOFS = [
  { rim: '#7f8a86', top: '#4f8a68', seam: 'rgba(30,70,50,.5)' }, // 초록 우레탄 방수
  { rim: '#8a8a8f', top: '#5f6168', seam: 'rgba(30,30,36,.45)' }, // 콘크리트
  { rim: '#6e4a3c', top: '#7a3b2c', seam: 'rgba(40,14,10,.55)', tile: true }, // 기와
  { rim: '#7d8790', top: '#4c6b8a', seam: 'rgba(20,30,50,.5)' }, // 파란 방수
];

function roof(c, b) {
  const [x, y, w, h, seed] = b;
  const kind = ROOFS[seed < 0.42 ? 0 : seed < 0.68 ? 1 : seed < 0.84 ? 2 : 3];
  const lip = 30;
  c.fillStyle = kind.rim; c.fillRect(x, y, w, h);
  // 난간 윗면: 왼쪽 위는 밝게, 오른쪽 아래는 어둡게
  c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x, y, w, 9); c.fillRect(x, y, 9, h);
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x, y + h - 9, w, 9); c.fillRect(x + w - 9, y, 9, h);
  c.fillStyle = kind.top; c.fillRect(x + lip, y + lip, w - lip * 2, h - lip * 2);
  c.strokeStyle = kind.seam; c.lineWidth = kind.tile ? 10 : 5;
  c.beginPath();
  if (kind.tile) {
    // 기와: 용마루 하나와 기와 골
    const long = w > h;
    if (long) { for (let gx = x + lip; gx < x + w - lip; gx += 40) { c.moveTo(gx, y + lip); c.lineTo(gx, y + h - lip); } } else { for (let gy = y + lip; gy < y + h - lip; gy += 40) { c.moveTo(x + lip, gy); c.lineTo(x + w - lip, gy); } }
    c.stroke();
    c.strokeStyle = '#4a2018'; c.lineWidth = 22; c.beginPath();
    if (long) { c.moveTo(x + lip, y + h / 2); c.lineTo(x + w - lip, y + h / 2); } else { c.moveTo(x + w / 2, y + lip); c.lineTo(x + w / 2, y + h - lip); }
    c.stroke();
    return;
  }
  for (let gx = x + lip + 200; gx < x + w - lip; gx += 200) { c.moveTo(gx, y + lip); c.lineTo(gx, y + h - lip); }
  for (let gy = y + lip + 200; gy < y + h - lip; gy += 200) { c.moveTo(x + lip, gy); c.lineTo(x + w - lip, gy); }
  c.stroke();
  // 물 고인 자국과 배수구
  c.fillStyle = 'rgba(255,255,255,.05)';
  c.beginPath(); c.ellipse(x + w * (0.3 + rnd(b, 1) * 0.4), y + h * (0.3 + rnd(b, 2) * 0.4), w * 0.12, h * 0.08, 0, 0, TAU); c.fill();
  c.fillStyle = '#25272c'; c.beginPath(); c.arc(x + w - lip - 26, y + h - lip - 26, 14, 0, TAU); c.fill();
  // 계단실(옥탑): 그림자, 벽, 지붕, 불 켜진 창
  const sw = Math.min(260, w * 0.32);
  const sh = Math.min(200, h * 0.3);
  const sx = x + lip + 20 + rnd(b, 3) * Math.max(0, w - lip * 2 - sw - 40);
  const sy = y + lip + 20 + rnd(b, 4) * Math.max(0, h - lip * 2 - sh - 40);
  c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(sx + SHADOW.x * 0.6, sy + SHADOW.y * 0.6, sw, sh);
  c.fillStyle = '#9da1a8'; c.fillRect(sx, sy, sw, sh);
  c.fillStyle = '#6c7078'; c.fillRect(sx + 16, sy + 16, sw - 32, sh - 32);
  if (rnd(b, 5) < 0.55) {
    c.fillStyle = 'rgba(255,214,140,.85)';
    c.fillRect(sx + sw * 0.3, sy + sh - 8, sw * 0.4, 8);
  }
  // 옥상 물건은 계단실과 겹치지 않는 칸에 놓는다
  const cols = Math.max(1, Math.floor((w - lip * 2) / 320));
  const rows = Math.max(1, Math.floor((h - lip * 2) / 320));
  const cw = (w - lip * 2) / cols;
  const ch = (h - lip * 2) / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const cx = x + lip + (i + 0.5) * cw;
      const cy = y + lip + (j + 0.5) * ch;
      if (Math.abs(cx - (sx + sw / 2)) < (cw + sw) / 2 && Math.abs(cy - (sy + sh / 2)) < (ch + sh) / 2) continue;
      const pick = hash(Math.floor(x) + i, Math.floor(y) + j, 61);
      if (pick < 0.35) continue;
      ROOF_ITEMS[Math.floor(hash(Math.floor(x) + i, Math.floor(y) + j, 62) * ROOF_ITEMS.length)](c, cx, cy, Math.min(cw, ch), hash(i, j, Math.floor(seed * 1000)));
    }
  }
}

/** 바닥, 길 표시, 건물 그림자와 옥상, 가로등 기둥(월드 좌표에서 그림) */
export function drawTopGround(c, g) {
  const b = viewBox(g, 400);
  const pat = asphaltPattern(c);
  pat.setTransform?.(new DOMMatrix().scale(2));
  c.fillStyle = pat;
  c.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
  streetMarks(c, b);
  const blds = buildingsIn(b.x0 - SHADOW.x, b.y0 - SHADOW.y, b.x1, b.y1);
  // 건물 그림자, 건물 벽 아래 하수 홈
  c.fillStyle = 'rgba(0,0,6,.5)';
  for (const [x, y, w, h] of blds) c.fillRect(x + SHADOW.x, y + SHADOW.y, w, h);
  c.strokeStyle = 'rgba(10,10,16,.6)'; c.lineWidth = 22;
  for (const [x, y, w, h] of blds) c.strokeRect(x - 18, y - 18, w + 36, h + 36);
  for (const bl of blds) roof(c, bl);
  for (const l of lampsIn(b.x0, b.y0, b.x1, b.y1)) {
    c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.arc(l.x + 26, l.y + 36, 20, 0, TAU); c.fill();
    c.fillStyle = '#4a4f5c'; c.beginPath(); c.arc(l.x, l.y, 17, 0, TAU); c.fill();
  }
}

let nightCanvas = null;
/** 밤 어둠. 가로등 아래만 밝게 뚫는다(화면 좌표에서 그림) */
export function drawTopNight(c, g) {
  const { w, h } = g.view;
  if (!nightCanvas) nightCanvas = document.createElement('canvas');
  if (nightCanvas.width !== w || nightCanvas.height !== h) { nightCanvas.width = w; nightCanvas.height = h; }
  const n = nightCanvas.getContext('2d');
  n.globalCompositeOperation = 'source-over';
  n.clearRect(0, 0, w, h);
  n.fillStyle = NIGHT;
  n.fillRect(0, 0, w, h);
  n.globalCompositeOperation = 'destination-out';
  const { cam } = g;
  const b = viewBox(g, 700);
  for (const l of lampsIn(b.x0, b.y0, b.x1, b.y1)) {
    const x = (l.x - cam.x) * cam.zoom + w / 2;
    const y = (l.y - cam.y) * cam.zoom + h / 2;
    const r = l.r * LIGHT_SPREAD * cam.zoom;
    const gr = n.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.65, 'rgba(0,0,0,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    n.fillStyle = gr;
    n.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.drawImage(nightCanvas, 0, 0, w, h);
}

/** 가게 불빛이 길에 번지고, 가로등 빛은 따뜻하게 물든다(월드 좌표, 더해지는 빛) */
export function drawTopLights(c, g) {
  const b = viewBox(g, 700);
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const l of lampsIn(b.x0, b.y0, b.x1, b.y1)) {
    const gr = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
    gr.addColorStop(0, 'hsl(40 100% 70% / .22)'); gr.addColorStop(1, 'hsl(40 100% 60% / 0)');
    c.fillStyle = gr;
    c.beginPath(); c.arc(l.x, l.y, l.r, 0, TAU); c.fill();
    c.fillStyle = 'hsl(45 100% 88% / .9)';
    c.beginPath(); c.arc(l.x, l.y, 19, 0, TAU); c.fill();
  }
  const NEON = [330, 190, 28, 280, 150];
  for (const bl of buildingsIn(b.x0, b.y0, b.x1, b.y1)) {
    const [x, y, w, h] = bl;
    for (let side = 0; side < 4; side++) {
      if (rnd(bl, 70 + side) > 0.4) continue;
      const hue = NEON[Math.floor(rnd(bl, 80 + side) * NEON.length)];
      const along = side < 2 ? w : h;
      const len = Math.min(along * 0.5, 240 + rnd(bl, 90 + side) * 260);
      const at = (along - len) * rnd(bl, 100 + side);
      const depth = 180;
      const flicker = 0.85 + 0.15 * Math.sin(g.time * (3 + side) + x);
      let gr;
      if (side === 0) { gr = c.createLinearGradient(0, y + h, 0, y + h + depth); c.fillStyle = gr; }
      if (side === 1) { gr = c.createLinearGradient(0, y, 0, y - depth); }
      if (side === 2) { gr = c.createLinearGradient(x + w, 0, x + w + depth, 0); }
      if (side === 3) { gr = c.createLinearGradient(x, 0, x - depth, 0); }
      gr.addColorStop(0, `hsl(${hue} 100% 62% / ${0.3 * flicker})`); gr.addColorStop(1, `hsl(${hue} 100% 55% / 0)`);
      c.fillStyle = gr;
      if (side === 0) c.fillRect(x + at, y + h, len, depth);
      if (side === 1) c.fillRect(x + at, y - depth, len, depth);
      if (side === 2) c.fillRect(x + w, y + at, depth, len);
      if (side === 3) c.fillRect(x - depth, y + at, depth, len);
      // 간판 띠
      c.fillStyle = `hsl(${hue} 100% 70% / ${0.75 * flicker})`;
      if (side === 0) c.fillRect(x + at, y + h - 10, len, 20);
      if (side === 1) c.fillRect(x + at, y - 10, len, 20);
      if (side === 2) c.fillRect(x + w - 10, y + at, 20, len);
      if (side === 3) c.fillRect(x - 10, y + at, 20, len);
    }
  }
  c.restore();
}

/** 경찰의 시야: 벽에 막히는 부채꼴. 나를 보고 있으면 붉게(월드 좌표) */
export function drawCopViews(c, g) {
  const R = g.refR();
  for (const e of g.ents) {
    if (!e.def.gunByAlert || g.canEat(e)) continue;
    const len = 17 * R;
    const half = 1.1;
    c.beginPath();
    c.moveTo(e.x, e.y);
    for (let i = 0; i <= VIEW_RAYS; i++) {
      const a = (e.look ?? e.ang) - half + (half * 2 * i) / VIEW_RAYS;
      const d = rayLength(e.x, e.y, a, len);
      c.lineTo(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d);
    }
    c.closePath();
    const gr = c.createRadialGradient(e.x, e.y, e.r, e.x, e.y, len);
    const hue = e.sees ? 0 : 210;
    const a = e.sees ? 0.3 : 0.14;
    gr.addColorStop(0, `hsl(${hue} 100% 65% / ${a})`); gr.addColorStop(1, `hsl(${hue} 100% 60% / 0)`);
    c.fillStyle = gr;
    c.fill();
  }
}

/** 지금 가로등 아래라 들킬 위험이 있는지: 내 몸 둘레에 고리로 보여 준다 */
export function drawLitRing(c, g) {
  if (!(g.lit > 0.05)) return;
  const p = g.player;
  c.strokeStyle = `hsl(45 100% 70% / ${clamp(g.lit, 0, 1) * 0.6})`;
  c.lineWidth = p.r * 0.08;
  c.beginPath(); c.arc(p.x, p.y, p.r * 1.45, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(g.lit, 0, 1)); c.stroke();
}
