import { TAU } from '../util.js';

export const hsl = (h, s, l, a = 1) => `hsl(${h} ${s}% ${l}% / ${a})`;

const DANGER_HUE = 354;
const QUICK_GLOW = [[6, 0.05], [4.4, 0.07], [3, 0.1], [1.9, 0.2]];
/** 처음 화면처럼 크게 그릴 때 번짐이 계단져 보이지 않게 잘게 나눈다 */
const FINE_GLOW = Array.from({ length: 16 }, (_, i) => [7.5 - i * 0.4, 0.022 + i * 0.0025]);

/** 먹이(food), 위협(danger), 아직 못 먹는 물건(locked)에 따라 같은 그림의 색을 바꾼다 */
function palette(hue, mode) {
  if (mode === 'danger') {
    return {
      rim: hsl(DANGER_HUE, 100, 63), light: (h) => hsl(h, 38, 34), mid: (h) => hsl(h, 45, 17), dark: (h) => hsl(h, 50, 6),
      eye: hsl(DANGER_HUE, 100, 66), accent: (h, l = 60) => hsl(h, 60, l * 0.72), glow: 0.3,
    };
  }
  if (mode === 'locked') {
    return {
      rim: hsl(hue, 34, 46), light: (h) => hsl(h, 26, 27), mid: (h) => hsl(h, 28, 15), dark: (h) => hsl(h, 30, 6),
      eye: hsl(hue, 30, 70), accent: (h, l = 60) => hsl(h, 32, l * 0.6), glow: 0.06,
    };
  }
  return {
    rim: hsl(hue, 96, 74), light: (h) => hsl(h, 72, 58), mid: (h) => hsl(h, 70, 32), dark: (h) => hsl(h, 65, 11),
    eye: hsl(hue, 100, 95), accent: (h, l = 60) => hsl(h, 92, l), glow: 0.26,
  };
}

/**
 * 몸 반지름을 1로 보고 그리는 붓.
 * scale: 단위 1이 몇 픽셀인지. 그림자 번짐은 확대율을 따르지 않아서 따로 넘겨야 한다.
 */
export function createPen(c, { hue, mode = 'food', scale = 60, live = false, fine = false }) {
  const pal = palette(hue, mode);
  const w0 = 0.055;

  const glowOn = (color, amount) => {
    if (live) return;
    c.shadowColor = color;
    c.shadowBlur = amount * scale;
  };
  const glowOff = () => { c.shadowBlur = 0; };

  const strokeRim = (color, width, glow) => {
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.strokeStyle = color;
    if (live && glow > 0) {
      // 움직이는 주인공은 매 프레임 그리므로 무거운 그림자 대신 굵고 옅은 선을 겹친다
      const base = c.globalAlpha;
      for (const [k, alpha] of fine ? FINE_GLOW : QUICK_GLOW) {
        c.globalAlpha = base * alpha;
        c.lineWidth = width * k;
        c.stroke();
      }
      c.globalAlpha = base;
    }
    glowOn(color, glow);
    c.lineWidth = width;
    c.stroke();
    glowOff();
  };

  return {
    c, pal, hue, mode,
    /** 왼쪽 위에서 빛을 받은 덩어리 */
    body(path, o = {}) {
      const { x = 0, y = 0, r = 1, h = hue, rim = pal.rim, w = w0, glow = pal.glow, flat = false } = o;
      c.beginPath();
      path(c);
      const g = flat
        ? c.createLinearGradient(x, y - r, x, y + r)
        : c.createRadialGradient(x + r * 0.1, y - r * 0.5, r * 0.05, x, y, r * 1.25);
      g.addColorStop(0, pal.light(h));
      g.addColorStop(0.45, pal.mid(h));
      g.addColorStop(1, pal.dark(h));
      c.fillStyle = g;
      c.fill();
      if (w > 0) strokeRim(rim, w, glow);
    },
    fill(path, color, glow = 0) {
      c.beginPath();
      path(c);
      c.fillStyle = color;
      if (glow) glowOn(color, glow);
      c.fill();
      glowOff();
    },
    line(path, { color = pal.rim, w = w0, glow = 0.12 } = {}) {
      c.beginPath();
      path(c);
      strokeRim(color, w, glow);
    },
    dot(x, y, r, color = pal.rim, glow = 0.2) {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fillStyle = color;
      glowOn(color, glow);
      c.fill();
      glowOff();
    },
    eye(x, y, r, look = 0.25) {
      c.beginPath(); c.arc(x, y, r, 0, TAU);
      c.fillStyle = mode === 'danger' ? '#2a0206' : '#05070c'; c.fill();
      c.beginPath(); c.arc(x + r * look, y, r * 0.66, 0, TAU);
      c.fillStyle = pal.eye; glowOn(pal.eye, 0.18); c.fill(); glowOff();
      c.beginPath(); c.ellipse(x + r * look * 1.4, y, r * 0.2, r * 0.5, 0, 0, TAU);
      c.fillStyle = '#05070c'; c.fill();
    },
    /** 창문 */
    windows(x, y, w, h, cols, rows, color, seed = 1) {
      const cw = w / cols;
      const rh = h / rows;
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const on = (i * 7 + j * 13 + seed * 5 + i * j) % 5 !== 0;
          c.fillStyle = on ? color : 'rgba(0,0,0,.45)';
          c.fillRect(x + (i + 0.2) * cw, y + (j + 0.22) * rh, cw * 0.6, rh * 0.52);
        }
      }
    },
  };
}

/** 점들을 부드럽게 잇는 닫힌 곡선 */
export function blobPath(c, pts) {
  const n = pts.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(pts[n - 1], pts[0]);
  c.moveTo(start[0], start[1]);
  for (let i = 0; i < n; i++) {
    const m = mid(pts[i], pts[(i + 1) % n]);
    c.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]);
  }
  c.closePath();
}

/** 점들을 부드럽게 잇는 열린 곡선 */
export function curvePath(c, pts) {
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const last = pts[pts.length - 1];
  c.lineTo(last[0], last[1]);
}

/** 가운데 줄을 따라 굵기가 변하는 긴 몸의 윤곽 */
export function ribbon(pts, width) {
  const left = [];
  const right = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const w = width(i / (n - 1));
    left.push([pts[i][0] - (dy / len) * w, pts[i][1] + (dx / len) * w]);
    right.push([pts[i][0] + (dy / len) * w, pts[i][1] - (dx / len) * w]);
  }
  return [...left, ...right.reverse()];
}

export const circle = (x, y, r) => (c) => c.arc(x, y, r, 0, TAU);
export const oval = (x, y, a, b, rot = 0) => (c) => c.ellipse(x, y, a, b, rot, 0, TAU);
export const box = (x, y, w, h, r = 0.06) => (c) => c.roundRect(x, y, w, h, r);
export const poly = (...pts) => (c) => {
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
};
