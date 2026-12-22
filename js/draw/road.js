import { TAU } from '../util.js';
import { hsl, oval, box, poly, circle } from './pen.js';
import { cityArt } from './city.js';

/** 도로의 차들(옆에서 본 모습, 앞이 오른쪽). car·bus·truck 은 city.js 의 옛 그림을 대신한다 */
const { sin, cos, max, min, floor } = Math;
const HEAD = '#fff6cf';
const BRAKE = 'hsl(352 100% 60%)';
const AMBER = 'hsl(36 100% 58%)';
const STEEL = [215, 8];

/** 그림 모드에 맞춘 단색: 위협은 어둡고 붉은 기, 못 먹는 물건은 잿빛 */
function tone(p, h, s, l, a = 1) {
  if (p.mode === 'danger') return hsl(h, s * 0.5, l * 0.42, a);
  if (p.mode === 'locked') return hsl(h, s * 0.25, l * 0.5, a);
  return hsl(h, s, l, a);
}
const glass = (p, a = 0.85) => tone(p, 203, 60, 72, a);
const tint = (p) => tone(p, 214, 35, 15, 0.95);
const metal = (p, l) => tone(p, STEEL[0], STEEL[1], l);

function inside(p, path, draw) {
  p.c.save();
  p.c.beginPath();
  path(p.c);
  p.c.clip();
  draw();
  p.c.restore();
}

/** 위가 밝고 아래가 어두운 도색(흰 차체, 띠 등) */
function paint(p, path, [h, s, l], y0, y1) {
  const g = p.c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, tone(p, h, s, min(97, l + 6)));
  g.addColorStop(1, tone(p, h, s, l - 18));
  p.fill(path, g);
}

/** 등: 못 먹는 물건일 때는 불을 끈다 */
function lamp(p, path, color, glow = 0.4) {
  const off = p.mode === 'locked';
  p.fill(path, off ? tone(p, 45, 30, 62) : color, off ? 0 : glow);
}

function label(p, text, x, y, size, color, weight = 800) {
  const { c } = p;
  c.save();
  c.translate(x, y);
  c.scale(size / 40, size / 40);
  c.font = `${weight} 40px "Malgun Gothic", sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(text, 0, 0);
  c.restore();
}

const thin = (p, draw, color, w = 0.02) => p.line(draw, { color, w, glow: 0 });

/** 바퀴: 휠하우스 그늘, 타이어, 돌아가는 휠. n 개 살이 한 주기에 2칸 돈다 */
function wheel(p, x, y, r, t, truck = false) {
  p.fill(circle(x, y, r * 1.14), '#03050a');
  p.fill(circle(x, y, r), tone(p, 222, 14, 12));
  p.line(circle(x, y, r * 0.97), { w: 0.03, glow: 0.05 });
  const n = truck ? 8 : 5;
  const turn = (t * TAU * 2) / n;
  p.fill(circle(x, y, r * (truck ? 0.56 : 0.64)), metal(p, truck ? 58 : 66));
  if (truck) {
    p.fill(circle(x, y, r * 0.36), metal(p, 40));
    for (let i = 0; i < n; i++) {
      const a = turn + (i * TAU) / n;
      p.dot(x + cos(a) * r * 0.25, y + sin(a) * r * 0.25, r * 0.045, metal(p, 80), 0);
    }
  } else {
    thin(p, (c) => {
      for (let i = 0; i < n; i++) {
        const a = turn + (i * TAU) / n;
        c.moveTo(x + cos(a) * r * 0.2, y + sin(a) * r * 0.2);
        c.lineTo(x + cos(a) * r * 0.58, y + sin(a) * r * 0.58);
      }
    }, metal(p, 28), r * 0.14);
  }
  p.dot(x, y, r * 0.13, metal(p, 86), 0);
}
const wheels = (p, xs, y, r, t, truck = true) => xs.forEach((x) => wheel(p, x, y, r, t, truck));

/** 캡오버 트럭 머리: 앞면이 서 있고 운전석이 앞바퀴 위에 앉은 국산 중대형차 */
function cab(p, { x0, x1, top, base, h, crew = false, color }) {
  const ht = base - top;
  const path = (c) => {
    c.moveTo(x0, base); c.lineTo(x0, top + 0.1);
    c.quadraticCurveTo(x0, top, x0 + 0.12, top);
    c.lineTo(x1 - 0.22, top);
    c.quadraticCurveTo(x1 - 0.04, top + 0.02, x1 - 0.02, top + 0.24);
    c.lineTo(x1 + 0.02, base - 0.12);
    c.quadraticCurveTo(x1 + 0.02, base, x1 - 0.1, base);
    c.closePath();
  };
  p.body(path, { x: (x0 + x1) / 2, y: top + ht / 2, r: ht * 0.8, h });
  if (color) paint(p, path, color, top, base);
  const wy0 = top + ht * 0.12;
  const wy1 = top + ht * 0.46;
  const wx0 = x1 - min(0.62, (x1 - x0) * 0.55);
  p.fill(box(wx0 - 0.02, wy0 - 0.06, x1 - wx0 - 0.04, 0.045, 0.02), p.pal.dark(h));
  p.fill(poly([wx0, wy0], [x1 - 0.12, wy0], [x1 - 0.05, wy1], [wx0, wy1]), glass(p));
  if (crew) p.fill(box(x0 + 0.1, wy0 + 0.02, wx0 - x0 - 0.22, wy1 - wy0 - 0.06, 0.04), glass(p));
  thin(p, (c) => {
    c.moveTo(wx0 - 0.05, wy0 - 0.02); c.lineTo(wx0 - 0.05, base - 0.04);
    c.moveTo(x1 - 0.04, wy1 + 0.04); c.lineTo(x1 - 0.06, base - 0.06);
    if (crew) { c.moveTo(x0 + 0.04, wy0); c.lineTo(x0 + 0.04, base - 0.04); }
  }, p.pal.dark(h));
  p.fill(box(wx0 + 0.04, wy1 + 0.08, 0.13, 0.028, 0.01), p.pal.dark(h));
  p.fill(box(x1 - 0.16, base - 0.18, 0.2, 0.22, 0.03), metal(p, 20));
  lamp(p, box(x1 - 0.05, base - 0.34, 0.08, 0.11, 0.02), HEAD, 0.5);
  thin(p, (c) => { c.moveTo(x1 - 0.03, wy0 + 0.05); c.lineTo(x1 + 0.13, wy0 + 0.02); }, metal(p, 30), 0.025);
  p.fill(box(x1 + 0.09, wy0 - 0.02, 0.06, 0.24, 0.02), metal(p, 24));
  p.fill(box(wx0 + 0.02, base - 0.01, 0.3, 0.045, 0.01), metal(p, 34));
}

/** 차대(사다리꼴 프레임) 와 바퀴 사이 옆막이 */
function chassis(p, x0, x1, y, guards = []) {
  p.fill(box(x0, y, x1 - x0, 0.1, 0.02), metal(p, 14));
  for (const [a, b] of guards) {
    thin(p, (c) => { c.moveTo(a, y + 0.16); c.lineTo(b, y + 0.16); c.moveTo(a, y + 0.27); c.lineTo(b, y + 0.27); }, metal(p, 44), 0.03);
  }
}

function tailLamp(p, x, y) { lamp(p, box(x, y, 0.07, 0.14, 0.02), BRAKE, 0.35); }
function marker(p, xs, y) { xs.forEach((x) => lamp(p, circle(x, y, 0.025), AMBER, 0.25)); }

/** 경광등 막대: 반 주기씩 번갈아 켠다 */
function lightbar(p, x, y, w, t, [a, b] = ['hsl(355 100% 60%)', 'hsl(220 100% 64%)']) {
  p.fill(box(x, y, w, 0.09, 0.03), metal(p, 18));
  const on = t < 0.5;
  lamp(p, box(x + 0.02, y - 0.02, w / 2 - 0.03, 0.08, 0.03), on ? a : tone(p, 355, 40, 25), on ? 0.9 : 0);
  lamp(p, box(x + w / 2 + 0.01, y - 0.02, w / 2 - 0.03, 0.08, 0.03), on ? tone(p, 220, 40, 25) : b, on ? 0 : 0.9);
}

// ── 승용차 네 가지: 몸, 유리, 기둥, 문틈, 바퀴 위치 ──────────────────────────
const CAR_SHAPES = [
  { // 세단: 지붕이 뒤로 길게 흘러내리는 중형 세단
    body(c) {
      c.moveTo(-1.58, 0.3); c.lineTo(-1.62, -0.06); c.quadraticCurveTo(-1.6, -0.24, -1.28, -0.27);
      c.quadraticCurveTo(-0.86, -0.3, -0.62, -0.55); c.quadraticCurveTo(-0.38, -0.68, 0.02, -0.67);
      c.quadraticCurveTo(0.34, -0.66, 0.66, -0.31); c.quadraticCurveTo(1.3, -0.25, 1.56, -0.12);
      c.quadraticCurveTo(1.68, -0.04, 1.66, 0.16); c.lineTo(1.6, 0.32); c.lineTo(-1.52, 0.32); c.closePath();
    },
    glass(c) {
      c.moveTo(0.58, -0.3); c.quadraticCurveTo(0.33, -0.6, 0.02, -0.61);
      c.quadraticCurveTo(-0.36, -0.62, -0.58, -0.5); c.quadraticCurveTo(-0.72, -0.4, -0.86, -0.3); c.closePath();
    },
    pillars: [[-0.04, 0.07]], doors: [0.62, -0.04, -0.8], wheels: [-1.02, 1.02], r: 0.3, front: 1.66, back: -1.62, lampY: -0.12,
  },
  { // SUV: 높은 지붕, 서 있는 뒷문, 지붕 레일
    body(c) {
      c.moveTo(-1.58, 0.28); c.lineTo(-1.62, -0.3); c.quadraticCurveTo(-1.6, -0.78, -1.36, -0.8);
      c.lineTo(-0.15, -0.84); c.quadraticCurveTo(0.3, -0.83, 0.72, -0.4); c.quadraticCurveTo(1.36, -0.34, 1.58, -0.22);
      c.quadraticCurveTo(1.68, -0.12, 1.66, 0.12); c.lineTo(1.6, 0.3); c.lineTo(-1.52, 0.3); c.closePath();
    },
    glass(c) {
      c.moveTo(0.64, -0.4); c.quadraticCurveTo(0.3, -0.75, -0.1, -0.76); c.lineTo(-1.36, -0.73);
      c.quadraticCurveTo(-1.5, -0.72, -1.52, -0.42); c.closePath();
    },
    pillars: [[0, 0.08], [-0.84, 0.12]], doors: [0.66, 0, -0.86], wheels: [-1.02, 1.02], r: 0.34, front: 1.66, back: -1.62, lampY: -0.24, rails: true, cladding: true,
  },
  { // 해치백: 짧게 잘린 뒤꽁무니
    body(c) {
      c.moveTo(-1.42, 0.3); c.lineTo(-1.48, -0.1); c.quadraticCurveTo(-1.5, -0.5, -1.18, -0.63);
      c.quadraticCurveTo(-0.6, -0.7, 0, -0.68); c.quadraticCurveTo(0.34, -0.66, 0.66, -0.31);
      c.quadraticCurveTo(1.3, -0.25, 1.56, -0.12); c.quadraticCurveTo(1.68, -0.04, 1.66, 0.16);
      c.lineTo(1.6, 0.32); c.lineTo(-1.4, 0.32); c.closePath();
    },
    glass(c) {
      c.moveTo(0.58, -0.3); c.quadraticCurveTo(0.33, -0.6, 0, -0.62);
      c.quadraticCurveTo(-0.7, -0.63, -1.12, -0.57); c.quadraticCurveTo(-1.3, -0.45, -1.36, -0.3); c.closePath();
    },
    pillars: [[-0.05, 0.07], [-0.95, 0.14]], doors: [0.62, -0.05, -0.86], wheels: [-0.98, 1.02], r: 0.3, front: 1.66, back: -1.48, lampY: -0.2,
  },
  { // 경차: 상자처럼 높고 짧은 박스카
    body(c) {
      c.moveTo(-1.34, 0.32); c.lineTo(-1.38, -0.72); c.quadraticCurveTo(-1.37, -0.92, -1.18, -0.92);
      c.lineTo(0.52, -0.92); c.quadraticCurveTo(0.72, -0.9, 0.94, -0.44); c.quadraticCurveTo(1.3, -0.38, 1.44, -0.22);
      c.quadraticCurveTo(1.5, -0.1, 1.48, 0.14); c.lineTo(1.42, 0.32); c.closePath();
    },
    glass(c) {
      c.moveTo(0.88, -0.44); c.quadraticCurveTo(0.68, -0.84, 0.5, -0.85); c.lineTo(-1.2, -0.85);
      c.quadraticCurveTo(-1.3, -0.84, -1.3, -0.44); c.closePath();
    },
    pillars: [[0.08, 0.08], [-0.88, 0.1]], doors: [0.88, 0.08, -0.9], wheels: [-0.9, 0.94], r: 0.28, front: 1.48, back: -1.38, lampY: -0.3,
  },
];

function carShell(p, s, t, h, coat) {
  const y = 0.52 - s.r;
  p.body(s.body, { r: 1.5, h });
  if (coat) {
    paint(p, s.body, coat, -0.7, 0.35);
    p.line(s.body, { w: 0.055, glow: p.pal.glow });
  }
  p.fill(s.glass, glass(p));
  inside(p, s.glass, () => {
    s.pillars.forEach(([x, w]) => p.fill(box(x - w / 2, -1, w, 0.8, 0), p.pal.dark(h)));
    p.fill(poly([0.3, -0.9], [0.5, -0.9], [0.05, -0.2], [-0.15, -0.2]), 'rgba(255,255,255,.14)');
  });
  const belt = -0.28;
  thin(p, (c) => {
    s.doors.forEach((x) => { c.moveTo(x, belt); c.lineTo(x - 0.02, 0.24); });
    c.moveTo(s.back + 0.1, belt + 0.18); c.lineTo(s.front - 0.12, belt + 0.2);
  }, p.pal.dark(h));
  thin(p, (c) => { c.moveTo(s.back + 0.15, belt + 0.04); c.lineTo(s.front - 0.3, belt + 0.07); }, p.pal.light(h), 0.022);
  for (let i = 0; i < 2; i++) p.fill(box(s.doors[i] - 0.3, belt + 0.1, 0.13, 0.03, 0.01), p.pal.dark(h));
  if (s.cladding) p.fill(box(-1.6, 0.14, 3.24, 0.16, 0.05), tone(p, 220, 8, 14));
  else p.fill(box(-1.2, 0.24, 2.5, 0.07, 0.03), tone(p, 220, 8, 14));
  if (s.rails) thin(p, (c) => { c.moveTo(-1.3, -0.87); c.lineTo(-0.05, -0.89); c.moveTo(-1.2, -0.87); c.lineTo(-1.2, -0.8); c.moveTo(-0.15, -0.89); c.lineTo(-0.15, -0.83); }, metal(p, 60), 0.035);
  p.fill(oval(s.doors[0] - 0.06, belt - 0.03, 0.09, 0.05), p.pal.mid(h));
  wheels(p, s.wheels, y, s.r, t, false);
  lamp(p, poly([s.front - 0.3, s.lampY - 0.02], [s.front - 0.02, s.lampY - 0.03], [s.front, s.lampY + 0.05], [s.front - 0.26, s.lampY + 0.05]), HEAD, 0.45);
  lamp(p, box(s.back - 0.01, s.lampY - 0.05, 0.14, 0.09, 0.02), BRAKE, 0.35);
}

/** 서울 택시 지붕 표시등 */
function taxiSign(p) {
  p.fill(box(-0.24, -0.71, 0.48, 0.05, 0.01), metal(p, 18));
  lamp(p, poly([-0.24, -0.7], [0.26, -0.7], [0.2, -0.88], [-0.18, -0.88]), tone(p, 50, 90, 88), 0.5);
  label(p, 'TAXI', 0.01, -0.785, 0.13, tone(p, 30, 80, 25));
}

// ── 배달 오토바이 ─────────────────────────────────────────────────────────
function scooter(p, t) {
  thin(p, (c) => { c.moveTo(0.85, 0.55); c.lineTo(0.66, -0.3); }, metal(p, 50), 0.06);
  p.body((c) => {
    c.moveTo(-1.02, 0.34); c.quadraticCurveTo(-1.12, -0.02, -0.8, -0.12); c.lineTo(-0.15, -0.1);
    c.quadraticCurveTo(0.05, 0.05, 0.05, 0.26); c.lineTo(0.42, 0.26); c.quadraticCurveTo(0.44, -0.3, 0.6, -0.6);
    c.lineTo(0.76, -0.58); c.quadraticCurveTo(1.0, -0.25, 1.0, 0.05); c.quadraticCurveTo(0.72, 0.05, 0.6, 0.36);
    c.lineTo(-0.3, 0.38); c.closePath();
  }, { y: 0, r: 1, h: 215 });
  p.fill(box(-0.82, -0.2, 0.72, 0.1, 0.05), tone(p, 220, 10, 12));
  p.fill(box(-0.95, 0.36, 0.55, 0.08, 0.04), metal(p, 40));
  wheel(p, -0.72, 0.56, 0.29, t); wheel(p, 0.86, 0.56, 0.29, t);
  p.fill((c) => { c.arc(0.86, 0.56, 0.36, -2.6, -0.5); c.lineTo(1.12, 0.36); c.arc(0.86, 0.56, 0.3, -0.5, -2.6, true); c.closePath(); }, p.pal.mid(215));
  lamp(p, poly([0.92, -0.32], [1.0, -0.16], [0.95, -0.08], [0.86, -0.24]), HEAD, 0.55);
  lamp(p, box(-1.1, -0.06, 0.07, 0.1, 0.02), BRAKE, 0.3);
}

function deliveryBox(p) {
  p.fill(box(-1.12, -0.22, 0.6, 0.05, 0.01), metal(p, 30));
  p.body(box(-1.26, -0.86, 0.74, 0.66, 0.07), { x: -0.9, y: -0.55, r: 0.5, h: p.hue });
  p.fill(box(-1.2, -0.84, 0.62, 0.08, 0.04), p.pal.light(p.hue));
  p.fill(box(-1.26, -0.5, 0.74, 0.06, 0), tone(p, 55, 20, 88));
  thin(p, (c) => { c.moveTo(-0.52, -0.82); c.lineTo(-0.52, -0.24); }, p.pal.dark(p.hue), 0.03);
}

function rider(p) {
  const jacket = tone(p, 222, 20, 22);
  p.line((c) => { c.moveTo(-0.42, -0.22); c.lineTo(0.18, -0.3); c.lineTo(0.24, 0.2); c.lineTo(0.36, 0.22); }, { color: tone(p, 218, 30, 34), w: 0.17, glow: 0.04 });
  p.body((c) => {
    c.moveTo(-0.55, -0.16); c.quadraticCurveTo(-0.6, -0.7, -0.32, -1.02); c.quadraticCurveTo(-0.08, -1.12, 0.06, -0.96);
    c.quadraticCurveTo(0.02, -0.55, -0.05, -0.18); c.closePath();
  }, { x: -0.3, y: -0.6, r: 0.6, h: 222 });
  thin(p, (c) => { c.moveTo(-0.52, -0.6); c.quadraticCurveTo(-0.3, -0.62, 0.0, -0.66); }, tone(p, 60, 30, 80), 0.035);
  p.line((c) => { c.moveTo(-0.1, -0.9); c.quadraticCurveTo(0.2, -0.78, 0.58, -0.66); }, { color: jacket, w: 0.13, glow: 0.04 });
  thin(p, (c) => { c.moveTo(0.6, -0.6); c.lineTo(0.5, -0.78); c.lineTo(0.56, -0.96); }, metal(p, 30), 0.03);
  p.fill(oval(0.58, -0.98, 0.06, 0.035, -0.3), metal(p, 50));
  p.fill(box(0.52, -0.7, 0.12, 0.08, 0.03), tone(p, 222, 10, 10));
  p.body(circle(-0.14, -1.27, 0.27), { x: -0.14, y: -1.3, r: 0.27, h: p.hue });
  p.fill((c) => { c.moveTo(0.1, -1.36); c.quadraticCurveTo(0.16, -1.2, 0.08, -1.08); c.lineTo(-0.06, -1.14); c.quadraticCurveTo(-0.02, -1.26, -0.04, -1.36); c.closePath(); }, tint(p));
}

// ── 버스 ─────────────────────────────────────────────────────────────────
/** 버스 옆 큰 창: 짙은 선팅 띠 + 기둥 */
function windowBand(p, x0, x1, y0, y1, posts) {
  p.fill(box(x0, y0, x1 - x0, y1 - y0, 0.05), tint(p));
  for (const x of posts) p.fill(box(x - 0.025, y0, 0.05, y1 - y0, 0), p.pal.dark(p.hue));
  inside(p, box(x0, y0, x1 - x0, y1 - y0, 0.05), () => {
    for (let x = x0 + 0.2; x < x1; x += 1.1) p.fill(poly([x, y0], [x + 0.18, y0], [x - 0.1, y1], [x - 0.28, y1]), 'rgba(255,255,255,.08)');
  });
}

function busDoor(p, x, y0, y1, w = 0.4) {
  p.fill(box(x, y0, w, y1 - y0, 0.03), p.pal.dark(p.hue));
  p.fill(box(x + 0.03, y0 + 0.03, w / 2 - 0.045, y1 - y0 - 0.06, 0.02), glass(p, 0.6));
  p.fill(box(x + w / 2 + 0.015, y0 + 0.03, w / 2 - 0.045, y1 - y0 - 0.06, 0.02), glass(p, 0.6));
}

/** 앞에 매달린 큰 거울(대형 버스) */
function earMirror(p, x, y) {
  thin(p, (c) => { c.moveTo(x - 0.06, y); c.quadraticCurveTo(x + 0.2, y - 0.06, x + 0.2, y + 0.18); }, metal(p, 30), 0.03);
  p.fill(box(x + 0.15, y + 0.16, 0.08, 0.24, 0.03), metal(p, 22));
}

function ledSign(p, x, y, w, text) {
  p.fill(box(x, y, w, 0.12, 0.02), '#06080c');
  label(p, text, x + w / 2, y + 0.062, 0.09, p.mode === 'locked' ? tone(p, 36, 50, 60) : AMBER, 700);
}

function cityBus(p, t) {
  const h = p.hue;
  const shell = (c) => {
    c.moveTo(-2.3, 0.45); c.lineTo(-2.32, -0.82); c.quadraticCurveTo(-2.3, -0.95, -2.12, -0.95);
    c.lineTo(2.12, -0.95); c.quadraticCurveTo(2.3, -0.94, 2.32, -0.7); c.lineTo(2.36, 0.3);
    c.quadraticCurveTo(2.36, 0.45, 2.24, 0.45); c.closePath();
  };
  p.body(box(-1.5, -1.07, 1.9, 0.16, 0.06), { y: -1, r: 1, h });
  p.body(shell, { r: 2.2, h });
  inside(p, shell, () => {
    paint(p, (c) => { c.moveTo(-2.4, -0.05); c.lineTo(-1.2, -0.05); c.quadraticCurveTo(-0.7, 0.2, -0.75, 0.5); c.lineTo(-2.4, 0.5); c.closePath(); }, [h, 8, 92], -0.05, 0.5);
    p.line((c) => c.arc(-1.75, 0.2, 0.22, 0.3, TAU - 0.4), { color: p.pal.mid(h), w: 0.09, glow: 0 });
  });
  windowBand(p, -2.2, 1.72, -0.82, -0.14, [-1.6, -0.95, -0.12, 0.5, 1.12]);
  busDoor(p, 1.78, -0.82, 0.42, 0.42);
  busDoor(p, -0.12, -0.14, 0.42, 0.5);
  p.fill(poly([2.18, -0.86], [2.3, -0.7], [2.33, 0.05], [2.2, 0.05]), glass(p, 0.7));
  ledSign(p, 1.0, -0.93, 0.62, '6633');
  earMirror(p, 2.3, -0.9);
  p.fill(box(-2.3, 0.33, 4.66, 0.12, 0.04), tone(p, 220, 8, 16));
  wheels(p, [-1.0, 1.42], 0.51, 0.34, t);
  lamp(p, box(2.26, 0.12, 0.1, 0.1, 0.03), HEAD, 0.5);
  tailLamp(p, -2.34, -0.2);
}

function coach(p, t) {
  const h = p.hue;
  const shell = (c) => {
    c.moveTo(-2.38, 0.4); c.lineTo(-2.42, -0.82); c.quadraticCurveTo(-2.4, -0.97, -2.2, -0.97);
    c.lineTo(1.95, -0.97); c.quadraticCurveTo(2.2, -0.96, 2.3, -0.75); c.quadraticCurveTo(2.42, -0.4, 2.44, -0.1);
    c.lineTo(2.44, 0.3); c.quadraticCurveTo(2.43, 0.42, 2.3, 0.42); c.closePath();
  };
  p.body(shell, { r: 2.3, h });
  inside(p, shell, () => {
    paint(p, box(-2.5, -1, 5, 1.5, 0), [h, 6, 93], -1, 0.45);
    p.fill((c) => { c.moveTo(-2.5, -0.12); c.bezierCurveTo(-1.2, -0.05, -0.6, 0.0, 0.6, 0.38); c.lineTo(-2.5, 0.38); c.closePath(); }, p.pal.light(h));
    p.fill((c) => { c.moveTo(-2.5, 0.02); c.bezierCurveTo(-1.4, 0.08, -0.9, 0.14, -0.1, 0.42); c.lineTo(-2.5, 0.42); c.closePath(); }, p.pal.mid(h));
    p.fill(box(-2.5, -0.98, 5, 0.06, 0), p.pal.light(h));
  });
  windowBand(p, -2.28, 1.82, -0.8, -0.24, [-1.5, -0.7, 0.1, 0.92]);
  p.fill(poly([1.88, -0.85], [2.22, -0.85], [2.36, -0.4], [2.4, -0.06], [1.88, -0.06]), tint(p));
  thin(p, (c) => { c.moveTo(1.86, -0.86); c.lineTo(1.86, 0.36); c.moveTo(2.18, -0.06); c.lineTo(2.16, 0.36); }, p.pal.dark(h));
  thin(p, (c) => { for (const x of [-0.8, -0.1, 0.6]) { c.moveTo(x, -0.1); c.lineTo(x, 0.34); } c.moveTo(-0.85, -0.12); c.lineTo(1.2, -0.12); }, tone(p, h, 10, 60));
  ledSign(p, 1.9, -0.94, 0.4, '고속');
  earMirror(p, 2.26, -0.88);
  p.fill(box(-2.36, 0.32, 4.76, 0.1, 0.04), tone(p, 220, 8, 16));
  wheels(p, [-1.2, 1.36], 0.51, 0.34, t);
  lamp(p, poly([2.2, 0.06], [2.44, 0.04], [2.44, 0.14], [2.24, 0.14]), HEAD, 0.5);
  tailLamp(p, -2.44, -0.3);
}

/** 2층 광역버스: 위아래 두 줄 창, 앞문은 앞바퀴 앞, 뒤는 두 축 */
function doubleDecker(p, t) {
  const h = p.hue;
  const shell = (c) => {
    c.moveTo(-2.46, 0.8); c.lineTo(-2.5, -0.9); c.quadraticCurveTo(-2.48, -1.06, -2.28, -1.06);
    c.lineTo(2.2, -1.06); c.quadraticCurveTo(2.44, -1.04, 2.46, -0.8); c.lineTo(2.5, 0.66);
    c.quadraticCurveTo(2.5, 0.8, 2.36, 0.8); c.closePath();
  };
  p.body(shell, { r: 2.4, h });
  inside(p, shell, () => {
    paint(p, box(-2.6, -1.1, 4.7, 1.5, 0), [h, 5, 94], -1.1, 0.4);
    p.fill((c) => { c.moveTo(-2.6, 0.05); c.bezierCurveTo(-1.6, 0.0, -1.1, 0.3, -0.6, 0.9); c.lineTo(-2.6, 0.9); c.closePath(); }, p.pal.light(h));
    p.fill((c) => { c.moveTo(1.6, 0.9); c.bezierCurveTo(1.9, 0.3, 2.0, -0.3, 2.0, -1.1); c.lineTo(2.6, -1.1); c.lineTo(2.6, 0.9); c.closePath(); }, p.pal.light(h));
    p.fill(box(-2.6, 0.42, 5.2, 0.5, 0), p.pal.mid(h));
  });
  windowBand(p, -2.38, 2.0, -0.94, -0.5, [-1.7, -1.0, -0.3, 0.4, 1.1]);
  windowBand(p, -2.38, 1.5, -0.3, 0.2, [-1.7, -0.9, -0.1, 0.7]);
  p.fill(poly([2.08, -0.96], [2.4, -0.96], [2.44, -0.44], [2.08, -0.44]), tint(p));
  p.fill(poly([2.0, -0.26], [2.46, -0.26], [2.48, 0.28], [2.0, 0.28]), tint(p));
  ledSign(p, 2.04, -0.4, 0.42, 'M버스');
  busDoor(p, 1.58, -0.3, 0.76, 0.38);
  earMirror(p, 2.44, -0.3);
  wheels(p, [-1.62, -0.96, 1.26], 0.74, 0.36, t);
  lamp(p, box(2.4, 0.48, 0.1, 0.1, 0.03), HEAD, 0.5);
  tailLamp(p, -2.52, 0.3);
}

// ── 트럭들 ───────────────────────────────────────────────────────────────
/** 소방 펌프차: 붉은 차체, 흰 셔터 장비함, 노랑·빨강 체크 띠 */
function checker(p, x, y, w, size, rows = 2) {
  const n = floor(w / (size * 1.5));
  const cw = w / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < rows; j++) p.fill(box(x + i * cw, y + j * size, cw, size, 0), (i + j) % 2 ? tone(p, 52, 100, 55) : tone(p, 2, 85, 48));
  }
}

function shutter(p, x, y, w, ht) {
  paint(p, box(x, y, w, ht, 0.03), [210, 8, 88], y, y + ht);
  thin(p, (c) => { for (let k = y + 0.05; k < y + ht - 0.02; k += 0.05) { c.moveTo(x + 0.02, k); c.lineTo(x + w - 0.02, k); } }, tone(p, 210, 8, 62), 0.012);
  p.fill(box(x + w * 0.3, y + ht - 0.07, w * 0.4, 0.035, 0.01), metal(p, 40));
}

function fireTruck(p, t) {
  const h = 4;
  const rear = box(-2.3, -0.82, 3.3, 1.2, 0.05);
  p.body(rear, { x: -0.6, y: -0.2, r: 1.9, h });
  [[-2.16, 0.98], [-1.1, 0.98], [-0.04, 0.96]].forEach(([x, w]) => shutter(p, x, -0.7, w, 0.68));
  label(p, '119', -1.63, -0.36, 0.3, tone(p, 2, 85, 50), 900);
  checker(p, -2.3, 0.04, 3.3, 0.055);
  checker(p, -2.3, -0.82, 3.3, 0.04, 1);
  p.fill(box(-2.15, -0.98, 2.9, 0.14, 0.03), metal(p, 50));
  thin(p, (c) => { c.moveTo(-2.1, -1.0); c.lineTo(0.7, -1.0); for (let x = -2.05; x < 0.7; x += 0.18) { c.moveTo(x, -1.0); c.lineTo(x, -0.86); } }, metal(p, 74), 0.025);
  cab(p, { x0: 1.02, x1: 2.32, top: -0.98, base: 0.36, h, crew: true });
  checker(p, 1.02, 0.04, 1.28, 0.055);
  lightbar(p, 1.3, -1.08, 0.8, t);
  chassis(p, -2.2, 2.2, 0.32);
  wheels(p, [-1.05, 1.66], 0.49, 0.36, t);
  tailLamp(p, -2.36, 0.12);
}

/** 렉카: 운전석 뒤 장비함과 기둥, 뒤로 뻗은 붐(크레인)과 바닥을 들어 올리는 견인 팔 */
function towTruck(p, t) {
  const h = p.hue;
  const swing = sin(t * TAU) * 0.04;
  chassis(p, -1.9, 2.0, 0.22);
  p.body(box(-1.85, -0.02, 2.75, 0.24, 0.03), { x: -0.5, y: 0.1, r: 1.4, h: 220 });
  p.body(box(-0.62, -0.42, 1.48, 0.42, 0.04), { x: 0.1, y: -0.2, r: 0.9, h });
  [-0.56, -0.04, 0.4].forEach((x) => {
    paint(p, box(x, -0.36, 0.42, 0.3, 0.02), [210, 8, 80], -0.36, -0.06);
    p.fill(box(x + 0.15, -0.12, 0.12, 0.03, 0.01), metal(p, 36));
  });
  p.body(box(-0.5, 0.2, 0.9, 0.26, 0.03), { x: 0, y: 0.33, r: 0.5, h: 220 });
  p.body(poly([-0.95, -0.36], [-0.62, -0.42], [-0.62, 0], [-1.05, 0]), { x: -0.8, y: -0.2, r: 0.4, h });
  p.body(poly([-0.85, -0.42], [-0.62, -0.32], [-1.78, -0.98], [-1.92, -0.88]), { x: -1.3, y: -0.65, r: 0.8, h });
  p.line((c) => { c.moveTo(-0.95, -0.02); c.lineTo(-1.42, -0.62); }, { color: metal(p, 72), w: 0.07, glow: 0 });
  thin(p, (c) => { c.moveTo(-1.86, -0.94); c.lineTo(-1.98 + swing, -0.2); }, metal(p, 80), 0.018);
  p.line((c) => { c.arc(-1.98 + swing, -0.13, 0.06, -1.4, 3.4); }, { color: metal(p, 70), w: 0.03, glow: 0 });
  p.body(poly([-1.85, 0.16], [-2.3, 0.18], [-2.32, 0.28], [-1.85, 0.28]), { x: -2.1, y: 0.22, r: 0.3, h });
  p.fill(box(-2.36, 0.0, 0.07, 0.3, 0.02), metal(p, 34));
  lamp(p, circle(-1.86, -1.02, 0.06), t < 0.5 ? AMBER : tone(p, 36, 60, 30), t < 0.5 ? 0.8 : 0);
  cab(p, { x0: 0.9, x1: 2.05, top: -0.82, base: 0.3, h });
  thin(p, (c) => { c.moveTo(0.95, -0.05); c.lineTo(2.02, -0.05); }, p.pal.light(h), 0.05);
  lightbar(p, 1.15, -0.92, 0.7, t, [AMBER, AMBER]);
  wheels(p, [-1.08, 1.52], 0.47, 0.33, t);
  tailLamp(p, -1.92, 0.0);
}

/** 이삿짐 사다리차: 1톤 화물차 짐칸의 회전대 위에 접힌 사다리가 운전석 앞까지 뻗는다 */
function ladderTruck(p, t) {
  const h = p.hue;
  const cabPath = (c) => {
    c.moveTo(0.58, 0.32); c.lineTo(0.58, -0.5); c.quadraticCurveTo(0.6, -0.6, 0.72, -0.6);
    c.lineTo(1.3, -0.6); c.quadraticCurveTo(1.42, -0.58, 1.5, -0.4); c.lineTo(1.7, -0.1);
    c.quadraticCurveTo(1.86, -0.06, 1.88, 0.06); c.lineTo(1.86, 0.32); c.closePath();
  };
  chassis(p, -1.9, 1.7, 0.26);
  p.body(box(-1.95, 0.0, 2.5, 0.28, 0.03), { x: -0.7, y: 0.1, r: 1.3, h: 210 });
  thin(p, (c) => { for (let x = -1.65; x < 0.5; x += 0.3) { c.moveTo(x, 0.03); c.lineTo(x, 0.25); } }, p.pal.dark(210));
  p.body(cabPath, { x: 1.2, y: -0.15, r: 0.9, h: 210 });
  paint(p, (c) => { c.moveTo(0.6, -0.1); c.lineTo(1.74, -0.1); c.lineTo(1.86, 0.32); c.lineTo(0.6, 0.32); c.closePath(); }, [210, 10, 90], -0.1, 0.32);
  p.fill(poly([0.95, -0.52], [1.3, -0.52], [1.55, -0.16], [0.95, -0.16]), glass(p));
  thin(p, (c) => { c.moveTo(0.9, -0.54); c.lineTo(0.9, 0.3); }, p.pal.dark(210));
  lamp(p, box(1.74, -0.06, 0.12, 0.08, 0.02), HEAD, 0.5);
  turntable(p, h);
  p.fill(box(1.02, -0.68, 0.06, 0.09, 0.01), metal(p, 34));
  ladder(p, -2.15, -0.88, 4.32, 0.2, h);
  basket(p, -1.62, -1.16, 0.72, 0.27);
  p.fill(box(-1.98, 0.22, 0.1, 0.22, 0.02), metal(p, 40));
  p.fill(box(0.42, 0.22, 0.1, 0.22, 0.02), metal(p, 40));
  wheels(p, [-1.0, 1.32], 0.55, 0.27, t, false);
  lamp(p, circle(1.2, -0.64, 0.035), t < 0.5 ? AMBER : tone(p, 36, 60, 30), t < 0.5 ? 0.7 : 0);
  tailLamp(p, -2.0, 0.04);
}

/** 짐칸 뒤의 회전대와 사다리를 세우는 유압 실린더 */
function turntable(p, h) {
  p.body(box(-1.78, -0.2, 0.56, 0.2, 0.04), { x: -1.5, y: -0.1, r: 0.35, h: 220 });
  p.body(poly([-1.7, -0.2], [-1.3, -0.2], [-1.4, -0.66], [-1.62, -0.66]), { x: -1.5, y: -0.43, r: 0.35, h });
  p.line((c) => { c.moveTo(-1.3, -0.24); c.lineTo(-0.9, -0.66); }, { color: metal(p, 74), w: 0.06, glow: 0 });
  p.dot(-1.51, -0.68, 0.05, metal(p, 70), 0);
}

/** 접힌 두 마디 사다리: 레일, 가로대, 대각 보강 */
function ladderSection(p, x, y, w, ht, h, light) {
  const rail = 0.045;
  p.fill(box(x, y, w, ht, 0.02), 'rgba(0,0,0,.35)');
  thin(p, (c) => {
    for (let k = x + 0.1; k < x + w - 0.04; k += 0.14) { c.moveTo(k, y + rail); c.lineTo(k + 0.07, y + ht - rail); }
  }, p.pal.mid(h), 0.016);
  p.fill(box(x, y, w, rail, 0.01), light);
  p.fill(box(x, y + ht - rail, w, rail, 0.01), p.pal.mid(h));
  p.line(box(x, y, w, ht, 0.02), { w: 0.03, glow: 0.08 });
}

function ladder(p, x, y, w, ht, h) {
  ladderSection(p, x, y, w * 0.62, ht, h, p.pal.light(h));
  ladderSection(p, x + w * 0.4, y + ht * 0.12, w * 0.6, ht * 0.76, h, tone(p, h, 90, 75));
}

/** 사다리를 오르내리는 짐 운반대(철망 바구니) */
function basket(p, x, y, w, ht) {
  p.fill(box(x, y, w, ht, 0.02), tone(p, 215, 20, 20, 0.6));
  thin(p, (c) => {
    for (let k = x + 0.08; k < x + w; k += 0.08) { c.moveTo(k, y); c.lineTo(k, y + ht); }
    c.moveTo(x, y + ht / 2); c.lineTo(x + w, y + ht / 2);
  }, metal(p, 62), 0.012);
  p.line(box(x, y, w, ht, 0.02), { color: metal(p, 78), w: 0.03, glow: 0.05 });
}

/** 레미콘: 기울어진 배 모양 드럼이 돌며 띠 무늬가 흘러간다 */
function drumPath(cx, cy, len, rad, tilt) {
  const prof = (u) => (u > 0.35 ? rad * (1 - (u - 0.35) / 0.65 * 0.62) : rad * (0.42 + 0.58 * Math.sqrt(max(0, 1 - ((u - 0.35) / 1.35) ** 2))));
  const pts = [];
  for (let i = 0; i <= 24; i++) { const u = -1 + (2 * i) / 24; pts.push([u * len, -prof(u)]); }
  for (let i = 24; i >= 0; i--) { const u = -1 + (2 * i) / 24; pts.push([u * len, prof(u)]); }
  const ca = cos(tilt);
  const sa = sin(tilt);
  return (c) => pts.forEach(([x, y], i) => {
    const X = cx + x * ca - y * sa;
    const Y = cy + x * sa + y * ca;
    if (i) c.lineTo(X, Y); else c.moveTo(X, Y);
  });
}

function mixer(p, t) {
  const h = p.hue;
  chassis(p, -2.2, 2.1, 0.3, [[-0.4, 1.2]]);
  p.body(box(0.55, -0.62, 0.28, 0.8, 0.12), { x: 0.7, y: -0.2, r: 0.5, h: 210 });
  p.body(poly([-1.6, -0.6], [-1.45, -0.6], [-1.3, 0.3], [-1.75, 0.3]), { x: -1.5, y: -0.1, r: 0.5, h: 220 });
  p.body(poly([0.25, -0.2], [0.42, -0.2], [0.5, 0.3], [0.1, 0.3]), { x: 0.3, y: 0.05, r: 0.4, h: 220 });
  const drum = drumPath(-0.55, -0.42, 1.45, 0.62, -0.2);
  p.body(drum, { x: -0.4, y: -0.5, r: 1.6, h });
  inside(p, drum, () => {
    const gap = 0.55;
    for (let k = -2; k < 7; k++) {
      const x = -2.2 + (k + t) * gap;
      p.fill(poly([x, -1.3], [x + 0.2, -1.3], [x - 0.1, 0.4], [x - 0.3, 0.4]), tone(p, 40, 15, 92, 0.85));
    }
  });
  p.line(drum, { w: 0.05, glow: 0.1 });
  p.body(poly([-1.95, -0.98], [-1.62, -0.92], [-1.72, -0.66], [-1.9, -0.66]), { x: -1.8, y: -0.8, r: 0.3, h: 220 });
  p.line((c) => { c.moveTo(-1.9, -0.55); c.quadraticCurveTo(-2.3, -0.45, -2.3, -0.05); }, { color: metal(p, 60), w: 0.1, glow: 0 });
  thin(p, (c) => { c.moveTo(-2.05, -0.62); c.lineTo(-2.05, 0.28); for (let y = -0.55; y < 0.28; y += 0.12) { c.moveTo(-2.1, y); c.lineTo(-2.0, y); } }, metal(p, 70), 0.02);
  cab(p, { x0: 0.92, x1: 2.12, top: -0.98, base: 0.34, h });
  wheels(p, [-1.58, -0.88, 1.56], 0.54, 0.36, t);
  tailLamp(p, -2.24, 0.1);
}

/** 탱크로리: 은빛 타원 탱크, 위에 난간과 맨홀 */
function tanker(p, t) {
  const h = p.hue;
  chassis(p, -2.3, 2.3, 0.3, [[-0.55, 0.62]]);
  const tank = (c) => {
    c.moveTo(-2.05, -0.95); c.lineTo(0.95, -0.95); c.bezierCurveTo(1.32, -0.95, 1.32, 0.18, 0.95, 0.18);
    c.lineTo(-2.05, 0.18); c.bezierCurveTo(-2.42, 0.18, -2.42, -0.95, -2.05, -0.95); c.closePath();
  };
  p.body(tank, { x: -0.5, y: -0.4, r: 1.9, h });
  inside(p, tank, () => {
    paint(p, box(-2.5, -1, 3.9, 1.3, 0), [h, 10, 86], -1, 0.2);
    p.fill(box(-2.5, -0.92, 3.9, 0.1, 0), 'rgba(255,255,255,.35)');
    p.fill(box(-2.5, -0.3, 3.9, 0.12, 0), p.pal.light(h));
    thin(p, (c) => { for (const x of [-1.3, -0.3, 0.6]) { c.moveTo(x, -1); c.lineTo(x, 0.2); } }, tone(p, h, 8, 60), 0.02);
  });
  p.line(tank, { w: 0.05, glow: 0.12 });
  label(p, '위험물', -0.7, -0.55, 0.2, tone(p, 2, 80, 45), 900);
  thin(p, (c) => {
    c.moveTo(-1.9, -1.1); c.lineTo(0.9, -1.1);
    for (let x = -1.9; x <= 0.95; x += 0.4) { c.moveTo(x, -1.1); c.lineTo(x, -0.95); }
  }, metal(p, 70), 0.025);
  for (const x of [-1.5, -0.6, 0.3]) p.fill(oval(x, -0.97, 0.13, 0.05), metal(p, 46));
  thin(p, (c) => { c.moveTo(-2.2, -0.9); c.lineTo(-2.2, 0.28); for (let y = -0.8; y < 0.28; y += 0.13) { c.moveTo(-2.26, y); c.lineTo(-2.14, y); } }, metal(p, 70), 0.02);
  p.body(box(-0.5, 0.2, 1.05, 0.3, 0.03), { x: 0, y: 0.35, r: 0.6, h: 220 });
  cab(p, { x0: 1.28, x1: 2.44, top: -0.98, base: 0.34, h: 0 });
  p.fill(box(1.5, -1.12, 0.5, 0.13, 0.02), '#08080a');
  label(p, '위험물', 1.75, -1.055, 0.09, tone(p, 52, 100, 60), 900);
  wheels(p, [-1.75, -1.08, 1.02, 1.8], 0.56, 0.34, t);
  tailLamp(p, -2.34, 0.1);
}

/** 대형 화물차: 날개처럼 열리는 은빛 화물칸(윙바디) */
function cargoTruck(p, t) {
  const h = p.hue;
  chassis(p, -2.3, 2.3, 0.3, [[-0.6, 0.9]]);
  const cargo = box(-2.42, -1.0, 3.6, 1.2, 0.04);
  p.body(cargo, { x: -0.6, y: -0.4, r: 1.9, h: 210 });
  paint(p, cargo, [210, 6, 82], -1, 0.2);
  thin(p, (c) => { for (let x = -2.2; x < 1.2; x += 0.26) { c.moveTo(x, -0.9); c.lineTo(x, 0.12); } }, metal(p, 62), 0.018);
  p.fill(box(-2.42, -1.0, 3.6, 0.1, 0.03), metal(p, 64));
  p.fill(box(-2.42, 0.1, 3.6, 0.1, 0.02), metal(p, 58));
  p.fill(box(-2.0, -0.55, 2.4, 0.14, 0.02), p.pal.light(h));
  p.line(cargo, { w: 0.05, glow: 0.12 });
  p.body(box(-0.3, 0.22, 0.6, 0.24, 0.06), { x: 0, y: 0.34, r: 0.4, h: 220 });
  cab(p, { x0: 1.26, x1: 2.44, top: -1.0, base: 0.36, h });
  marker(p, [-1.6, -0.8, 0, 0.8], 0.18);
  wheels(p, [-1.72, -1.04, 1.2, 1.88], 0.55, 0.35, t);
  tailLamp(p, -2.46, 0.0);
}

/** 트레일러: 높은 지붕 견인차 + 40피트 컨테이너 */
function trailerRig(p, t) {
  const h = p.hue;
  chassis(p, -2.95, 2.6, 0.3);
  p.fill(box(-0.2, 0.28, 0.08, 0.3, 0.01), metal(p, 40));
  p.fill(box(-0.3, 0.52, 0.28, 0.05, 0.01), metal(p, 40));
  const cont = box(-3.0, -0.95, 4.35, 1.2, 0.02);
  p.body(cont, { x: -0.8, y: -0.35, r: 2.3, h });
  thin(p, (c) => { for (let x = -2.88; x < 1.3; x += 0.09) { c.moveTo(x, -0.86); c.lineTo(x, 0.16); } }, p.pal.dark(h), 0.022);
  thin(p, (c) => { for (let x = -2.84; x < 1.3; x += 0.09) { c.moveTo(x, -0.86); c.lineTo(x, 0.16); } }, p.pal.light(h), 0.01);
  p.fill(box(-3.0, -0.95, 4.35, 0.08, 0), p.pal.mid(h));
  p.fill(box(-3.0, 0.17, 4.35, 0.08, 0), p.pal.mid(h));
  for (const [x, y] of [[-3.0, -0.95], [1.23, -0.95], [-3.0, 0.15], [1.23, 0.15]]) p.fill(box(x, y, 0.12, 0.1, 0.01), metal(p, 30));
  cab(p, { x0: 1.82, x1: 3.0, top: -1.04, base: 0.36, h: 355 });
  p.body(box(1.82, -1.04, 0.5, 0.14, 0.05), { x: 2, y: -1, r: 0.3, h: 355 });
  p.body(box(1.6, -0.5, 0.18, 0.9, 0.06), { x: 1.7, y: 0, r: 0.4, h: 220 });
  wheels(p, [-2.62, -2.0, -1.38, 0.62, 1.3, 2.46], 0.58, 0.32, t);
  tailLamp(p, -3.04, 0.05);
}

export const roadArt = {
  // 도망만 다니는 경찰차는 뒷골목 경찰차와 같은 그림을 쓴다
  patrolcar(p, c, t) { cityArt.police(p, c, t); },
  car(p, c, t, v = 0) { carShell(p, CAR_SHAPES[v % CAR_SHAPES.length], t, p.hue); },
  taxi(p, c, t) {
    carShell(p, CAR_SHAPES[0], t, 30, [30, 82, 60]);
    taxiSign(p);
    label(p, '서울', 0.32, 0.02, 0.12, tone(p, 0, 0, 96));
  },
  delivery(p, c, t) { scooter(p, t); deliveryBox(p); rider(p); },
  bus(p, c, t) { cityBus(p, t); },
  coach(p, c, t) { coach(p, t); },
  dbus(p, c, t) { doubleDecker(p, t); },
  firetruck(p, c, t) { fireTruck(p, t); },
  tow(p, c, t) { towTruck(p, t); },
  ladder(p, c, t) { ladderTruck(p, t); },
  mixer(p, c, t) { mixer(p, t); },
  tanker(p, c, t) { tanker(p, t); },
  truck(p, c, t) { cargoTruck(p, t); },
  trailer(p, c, t) { trailerRig(p, t); },
};
