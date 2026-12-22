import { TAU } from '../util.js';
import { blobPath, oval, box, poly, circle } from './pen.js';

const { sin, cos, PI } = Math;
const HEAD = '#fff6cf';
const BRAKE = 'hsl(352 100% 60%)';

/* ---------- 공통 붓 ---------- */

/** 모드에 따라 흐려지는 흰색(글자, 선) */
const ink = (p, a = 1) => `rgba(236,244,255,${a * (p.mode === 'locked' ? 0.5 : p.mode === 'danger' ? 0.75 : 1)})`;
/** 켜진 등 색. 위협, 잠김 상태에서는 알아서 어두워진다 */
const lamp = (p, h, l = 62) => p.pal.accent(h, l);
const glass = (p, a = 0.62) => (p.mode === 'locked' ? `rgba(120,150,170,${a * 0.6})` : `rgba(170,225,250,${a})`);
const thin = (p, path, color, w = 0.03) => p.line(path, { color, w, glow: 0 });

function label(p, text, x, y, size, color = ink(p), align = 'center') {
  const { c } = p;
  c.font = `bold ${size}px "Malgun Gothic", sans-serif`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(text, x, y);
}

/** 정해진 씨앗으로 울퉁불퉁한 얼룩 점들 */
function lump(x, y, a, b, seed) {
  return Array.from({ length: 7 }, (_, i) => {
    const ang = (i / 7) * TAU;
    const k = 0.7 + 0.3 * sin(seed * 12.9 + i * 4.1);
    return [x + cos(ang) * a * k, y + sin(ang) * b * k];
  });
}

/** 우리 군 얼룩무늬(녹, 갈, 흑)를 몸 안쪽에만 칠한다 */
function camo(p, path, spots) {
  const { c } = p;
  const cols = [p.pal.mid(28), p.pal.dark(95), p.pal.light(88)];
  c.save();
  c.beginPath(); path(c); c.clip();
  c.globalAlpha *= 0.55;
  spots.forEach(([x, y, a, b], i) => p.fill((x2) => blobPath(x2, lump(x, y, a, b, i + 1)), cols[i % 3]));
  c.restore();
  thin(p, path, p.pal.rim, 0.04);
}

/** 군용 타이어: 굵은 고무, 차체색 휠, 도는 볼트 */
function tire(p, x, y, r, t, dual = false) {
  p.body(circle(x, y, r), { x, y, r, h: 220, w: 0.04 });
  p.line((c) => {
    for (let i = 0; i < 10; i++) {
      const a = -t * TAU + (i * TAU) / 10;
      c.moveTo(x + cos(a) * r * 0.82, y + sin(a) * r * 0.82);
      c.lineTo(x + cos(a) * r * 0.98, y + sin(a) * r * 0.98);
    }
  }, { color: 'rgba(0,0,0,.45)', w: 0.035, glow: 0 });
  p.body(circle(x, y, r * 0.52), { x, y, r: r * 0.5, w: 0.025, glow: 0 });
  if (dual) thin(p, circle(x, y, r * 0.4), p.pal.dark(p.hue), 0.025);
  for (let i = 0; i < 6; i++) {
    const a = -t * TAU + (i * PI) / 3;
    p.dot(x + cos(a) * r * 0.3, y + sin(a) * r * 0.3, r * 0.05, p.pal.dark(220), 0);
  }
  p.dot(x, y, r * 0.12, p.pal.light(p.hue), 0);
}

/** 궤도: 고무 벨트 + 움직이는 마디 + 바퀴들 */
function track(p, { x0, x1, top, bot, t, wheels, wr, wy }) {
  const { c } = p;
  const r = (bot - top) / 2;
  const belt = (x) => x.roundRect(x0, top, x1 - x0, bot - top, r);
  p.body(belt, { x: (x0 + x1) / 2, y: top + r, r: (x1 - x0) / 2, h: 220, w: 0.045 });
  c.save();
  c.setLineDash([0.06, 0.05]);
  c.lineDashOffset = -t * 0.11 * 3;
  thin(p, (x) => x.roundRect(x0 + 0.03, top + 0.03, x1 - x0 - 0.06, bot - top - 0.06, r - 0.03), 'rgba(0,0,0,.55)', 0.05);
  c.restore();
  wheels.forEach((x) => {
    p.body(circle(x, wy, wr), { x, y: wy, r: wr, h: 220, w: 0.03, glow: 0 });
    p.dot(x, wy, wr * 0.45, p.pal.mid(p.hue), 0);
    p.dot(x, wy, wr * 0.15, p.pal.light(p.hue), 0);
  });
}

function muzzleFlash(p, x, y, s) {
  p.fill(poly([x, y - s * 0.6], [x + s * 0.5, y - s * 0.15], [x + s * 1.6, y], [x + s * 0.5, y + s * 0.15], [x, y + s * 0.6], [x + s * 0.2, y]), lamp(p, 44, 72), 0.6);
  p.dot(x + s * 0.2, y, s * 0.3, '#fff8d8', 0.4);
}

/** 짐칸에 앉아 소총을 앞으로 겨눈 병사 */
function trooper(p, x, y, k, fire) {
  const gun = [x + 0.62 * k, y - 0.12 * k];
  p.body(box(x - 0.15 * k, y - 0.05 * k, 0.3 * k, 0.4 * k, 0.1 * k), { x, y: y + 0.1 * k, r: 0.25 * k, h: 92, w: 0.03 });
  const rifle = (c) => { c.moveTo(x - 0.12 * k, y + 0.12 * k); c.lineTo(gun[0], gun[1]); };
  thin(p, rifle, p.pal.light(p.hue), 0.085 * k);
  thin(p, rifle, '#14161a', 0.045 * k);
  thin(p, (c) => { c.moveTo(x + 0.22 * k, y + 0.02 * k); c.lineTo(x + 0.24 * k, y + 0.12 * k); }, p.pal.dark(220), 0.04 * k);
  p.body(circle(x + 0.04 * k, y - 0.15 * k, 0.1 * k), { x, y: y - 0.15 * k, r: 0.1 * k, h: 28, w: 0.02, glow: 0 });
  // 철모: 반구 + 챙
  p.body((c) => { c.arc(x + 0.02 * k, y - 0.17 * k, 0.15 * k, PI, TAU); c.lineTo(x + 0.2 * k, y - 0.15 * k); c.lineTo(x - 0.15 * k, y - 0.15 * k); c.closePath(); }, { x, y: y - 0.25 * k, r: 0.16 * k, h: 92, w: 0.025 });
  if (fire) muzzleFlash(p, gun[0], gun[1], 0.12 * k);
}

/* ---------- 차량 ---------- */

/** K808 차륜형 장갑차: 낮고 긴 상자, 길게 누운 앞판, 8바퀴(2+2), 지붕 원격사격통제체계 */
function k808(p, c, t) {
  const hull = (x) => {
    x.moveTo(-1.62, 0.26); x.lineTo(-1.6, -0.36); x.lineTo(-1.5, -0.44); x.lineTo(0.78, -0.44);
    x.lineTo(1.66, 0.02); x.lineTo(1.58, 0.18); x.lineTo(1.28, 0.3); x.lineTo(-1.48, 0.3); x.closePath();
  };
  const sway = sin(TAU * t) * 0.04;
  thin(p, (x) => { x.moveTo(-1.42, -0.44); x.lineTo(-1.52 + sway, -1.2); }, p.pal.light(p.hue), 0.025);
  // 원격사격통제체계
  p.body(box(-0.5, -0.6, 0.72, 0.18, 0.04), { x: -0.14, y: -0.5, r: 0.4 });
  p.body(box(-0.36, -0.88, 0.5, 0.3, 0.06), { x: -0.1, y: -0.74, r: 0.3 });
  p.body(box(-0.26, -1.02, 0.24, 0.15, 0.03), { x: -0.14, y: -0.95, r: 0.15, h: 200 });
  p.dot(-0.03, -0.95, 0.04, lamp(p, 190, 70), 0.3);
  p.line((x) => { x.moveTo(0.12, -0.75); x.lineTo(0.95, -0.77); }, { w: 0.06, glow: 0.05 });
  p.body(box(-0.32, -0.7, 0.16, 0.12, 0.02), { y: -0.64, r: 0.1, h: 60, w: 0.02 });
  // 바퀴집 어둠
  for (const x0 of [-1.12, -0.5, 0.42, 1.04]) p.fill((x) => x.arc(x0, 0.4, 0.36, PI, TAU), 'rgba(0,0,0,.55)');
  p.body(hull, { r: 1.5 });
  camo(p, hull, [[-1.2, -0.25, 0.4, 0.16], [-0.3, 0.05, 0.45, 0.18], [0.5, -0.3, 0.35, 0.14], [1.2, 0, 0.3, 0.15], [-0.8, 0.12, 0.3, 0.1], [0.2, -0.05, 0.25, 0.12]]);
  thin(p, (x) => { x.moveTo(-1.58, -0.1); x.lineTo(1.5, -0.1); }, 'rgba(0,0,0,.45)', 0.035);
  thin(p, box(-1.02, -0.38, 0.5, 0.24, 0.04), p.pal.rim, 0.025);
  thin(p, (x) => { x.moveTo(-1.5, -0.38); x.lineTo(-1.5, 0.26); }, 'rgba(0,0,0,.4)', 0.03);
  thin(p, (x) => { for (let i = 0; i < 5; i++) { x.moveTo(0.42 + i * 0.09, -0.36); x.lineTo(0.36 + i * 0.09, -0.16); } }, 'rgba(0,0,0,.5)', 0.025);
  p.body(box(-1.74, 0.04, 0.16, 0.16, 0.04), { x: -1.66, y: 0.12, r: 0.1, w: 0.02 });
  p.dot(1.44, -0.04, 0.045, HEAD, 0.35); p.dot(1.32, -0.1, 0.035, lamp(p, 38, 66), 0.25);
  p.dot(-1.6, -0.25, 0.035, BRAKE, 0.25);
  p.body(box(0.62, -0.5, 0.2, 0.07, 0.02), { y: -0.47, r: 0.1, w: 0.02 });
  for (const x0 of [-1.12, -0.5, 0.42, 1.04]) tire(p, x0, 0.42, 0.3, t);
}

/** K2 흑표: 낮은 차체, 측면 장갑판, 바퀴 6개, 각진 포탑과 긴 엉덩이, 55구경 긴 포 */
function k2(p, c, t) {
  const sway = sin(TAU * t) * 0.05;
  thin(p, (x) => { x.moveTo(-1.22, -0.6); x.lineTo(-1.38 + sway, -1.25); x.moveTo(-1.02, -0.6); x.lineTo(-1.1 + sway, -1.05); }, p.pal.light(p.hue), 0.022);
  track(p, { x0: -1.46, x1: 1.42, top: 0.0, bot: 0.55, t, wheels: [-1.0, -0.6, -0.2, 0.2, 0.6, 1.0], wr: 0.16, wy: 0.37 });
  p.body(circle(-1.22, 0.24, 0.13), { x: -1.22, y: 0.24, r: 0.13, h: 220, w: 0.03, glow: 0 });
  p.body(circle(1.18, 0.24, 0.12), { x: 1.18, y: 0.24, r: 0.12, h: 220, w: 0.03, glow: 0 });
  const hull = (x) => { x.moveTo(-1.52, 0.0); x.lineTo(-1.5, -0.24); x.lineTo(0.85, -0.26); x.lineTo(1.56, -0.06); x.lineTo(1.56, 0.0); x.closePath(); };
  p.body(hull, { r: 1.5 });
  const skirt = (x) => {
    x.moveTo(-1.52, -0.06); x.lineTo(0.98, -0.06); x.lineTo(1.5, -0.04); x.lineTo(1.58, 0.06);
    x.lineTo(1.44, 0.2); x.lineTo(-1.5, 0.2); x.closePath();
  };
  p.body(skirt, { y: 0.06, r: 1.5 });
  // 포탑
  const tur = (x) => {
    x.moveTo(0.62, -0.27); x.lineTo(0.68, -0.44); x.lineTo(0.44, -0.62); x.lineTo(-0.92, -0.64);
    x.lineTo(-1.34, -0.57); x.lineTo(-1.36, -0.35); x.lineTo(-1.0, -0.3); x.lineTo(-0.6, -0.26); x.closePath();
  };
  // 포: 몸통 + 연기배출기 + 끝의 포구 기준 장치
  p.body(poly([0.62, -0.47], [2.46, -0.47], [2.46, -0.4], [0.62, -0.37]), { x: 1.4, y: -0.43, r: 1, flat: true });
  p.body(oval(1.42, -0.43, 0.2, 0.06), { x: 1.42, y: -0.43, r: 0.2, w: 0.03, glow: 0 });
  thin(p, (x) => { for (const g of [0.95, 1.15, 1.75, 2.05]) { x.moveTo(g, -0.47); x.lineTo(g, -0.39); } }, 'rgba(0,0,0,.45)', 0.02);
  p.body(box(2.34, -0.53, 0.1, 0.06, 0.01), { x: 2.39, y: -0.5, r: 0.06, w: 0.02, glow: 0 });
  p.body(tur, { y: -0.45, r: 1.2 });
  camo(p, tur, [[-1.0, -0.5, 0.3, 0.1], [-0.3, -0.35, 0.3, 0.12], [0.35, -0.5, 0.25, 0.1], [-0.6, -0.55, 0.2, 0.08]]);
  camo(p, skirt, [[-1.1, 0.06, 0.35, 0.12], [-0.2, 0.1, 0.4, 0.12], [0.8, 0.04, 0.35, 0.12], [1.35, 0.1, 0.2, 0.1]]);
  thin(p, (x) => { for (const g of [-0.92, -0.32, 0.3, 0.98]) { x.moveTo(g, -0.05); x.lineTo(g, 0.19); } }, 'rgba(0,0,0,.45)', 0.025);
  p.body(box(0.56, -0.52, 0.16, 0.2, 0.03), { x: 0.64, y: -0.42, r: 0.15, w: 0.025 });
  // 연막탄 발사기, 짐바구니 칸
  for (let i = 0; i < 6; i++) p.dot(0.02 + (i % 3) * 0.1, -0.46 + Math.floor(i / 3) * 0.08, 0.032, p.pal.dark(p.hue), 0);
  thin(p, (x) => { for (const g of [-1.22, -1.08, -0.94]) { x.moveTo(g, -0.6); x.lineTo(g, -0.34); } }, 'rgba(0,0,0,.4)', 0.02);
  // 조준경, 기관총, 바람 감지 막대
  p.body(box(0.12, -0.72, 0.26, 0.1, 0.02), { x: 0.25, y: -0.67, r: 0.12, w: 0.02 });
  thin(p, (x) => { x.moveTo(-0.3, -0.64); x.lineTo(-0.3, -0.76); }, p.pal.light(p.hue), 0.04);
  p.body(box(-0.43, -0.9, 0.26, 0.15, 0.03), { x: -0.3, y: -0.83, r: 0.13, w: 0.02 });
  p.dot(-0.2, -0.83, 0.03, lamp(p, 190, 70), 0.25);
  p.line((x) => { x.moveTo(-0.72, -0.72); x.lineTo(-0.1, -0.76); }, { w: 0.035, glow: 0 });
  p.body(box(-0.76, -0.78, 0.16, 0.12, 0.02), { y: -0.72, r: 0.1, w: 0.02, glow: 0 });
  p.dot(1.42, -0.12, 0.04, HEAD, 0.35); p.dot(-1.47, -0.16, 0.035, BRAKE, 0.25);
}

/** K511 두돈반: 긴 보닛, 평평한 흙받기, 캔버스 덮개 짐칸(옆을 말아 올려 병사가 보임), 6x6 */
function kmTruck(p, c, t) {
  const f = Math.round(t * 10);
  // 캔버스 지붕과 지지 활대
  p.body((x) => { x.moveTo(-2, -0.62); x.lineTo(-2, -0.8); x.quadraticCurveTo(-0.8, -0.95, 0.44, -0.8); x.lineTo(0.44, -0.62); x.closePath(); }, { x: -0.8, y: -0.8, r: 1.2, h: 72 });
  thin(p, (x) => { for (const g of [-1.95, -1.25, -0.55, 0.15, 0.4]) { x.moveTo(g, -0.6); x.lineTo(g, -0.08); } }, p.pal.light(72), 0.03);
  // 병사 셋
  [-1.62, -0.95, -0.28].forEach((x, i) => trooper(p, x, -0.26, 0.95, (f + i * 3) % 5 === 0));
  // 말아 올린 옆 캔버스
  p.body(box(-2.02, -0.68, 2.48, 0.12, 0.06), { x: -0.8, y: -0.62, r: 1.2, h: 72, w: 0.03 });
  thin(p, (x) => { for (let g = -1.8; g < 0.4; g += 0.42) { x.moveTo(g, -0.7); x.lineTo(g, -0.55); } }, p.pal.dark(72), 0.025);
  // 짐칸 옆판
  const bed = box(-2.02, -0.1, 2.5, 0.34, 0.03);
  p.body(bed, { x: -0.8, y: 0.05, r: 1.3 });
  thin(p, (x) => { for (let g = -1.7; g < 0.4; g += 0.35) { x.moveTo(g, -0.08); x.lineTo(g, 0.22); } }, 'rgba(0,0,0,.35)', 0.025);
  p.fill(box(-2.06, 0.22, 4.14, 0.1, 0.02), p.pal.dark(p.hue));
  // 운전석과 긴 보닛
  const cab = (x) => {
    x.moveTo(0.52, 0.26); x.lineTo(0.52, -0.6); x.quadraticCurveTo(0.52, -0.68, 0.62, -0.68); x.lineTo(1.0, -0.68);
    x.lineTo(1.06, -0.12); x.lineTo(1.9, -0.1); x.lineTo(2.0, -0.04); x.lineTo(2.02, 0.14); x.lineTo(1.02, 0.14); x.lineTo(0.98, 0.26); x.closePath();
  };
  p.body(cab, { x: 1.1, y: -0.2, r: 1.1 });
  camo(p, cab, [[0.75, -0.4, 0.25, 0.12], [1.45, -0.02, 0.3, 0.08], [0.7, 0.1, 0.2, 0.1], [1.85, 0.05, 0.15, 0.08]]);
  p.fill(box(0.62, -0.6, 0.36, 0.3, 0.03), glass(p));
  thin(p, (x) => { x.moveTo(1.0, -0.66); x.lineTo(1.05, -0.14); }, glass(p, 0.9), 0.035);
  thin(p, (x) => { x.moveTo(0.58, -0.24); x.lineTo(0.58, 0.2); x.moveTo(0.98, -0.2); x.lineTo(0.98, 0.12); }, 'rgba(0,0,0,.4)', 0.02);
  thin(p, (x) => { for (let i = 0; i < 4; i++) { x.moveTo(1.2 + i * 0.12, -0.08); x.lineTo(1.2 + i * 0.12, 0.08); } }, 'rgba(0,0,0,.45)', 0.025);
  p.line((x) => { x.moveTo(1.02, -0.46); x.lineTo(1.16, -0.5); x.lineTo(1.16, -0.32); }, { w: 0.025, glow: 0 });
  // 흙받기, 범퍼, 연료통, 발판
  p.body(box(1.08, 0.12, 0.96, 0.08, 0.03), { x: 1.55, y: 0.16, r: 0.5, w: 0.025 });
  p.body(box(1.98, 0.06, 0.1, 0.22, 0.02), { x: 2.03, y: 0.17, r: 0.12, h: 220, w: 0.02 });
  p.dot(2.0, 0.02, 0.05, HEAD, 0.45);
  p.body(box(0.3, 0.3, 0.42, 0.18, 0.08), { x: 0.5, y: 0.38, r: 0.25, w: 0.02, glow: 0 });
  p.body(box(0.62, 0.3, 0.32, 0.05, 0.02), { y: 0.32, r: 0.2, w: 0.015, glow: 0 });
  p.dot(-2.0, 0.1, 0.045, BRAKE, 0.3);
  for (const [x0, dual] of [[-1.5, true], [-0.86, true], [1.5, false]]) tire(p, x0, 0.55, 0.3, t, dual);
}

/** 경전철: 둥근 앞머리, 큰 앞유리, 미닫이문 2개, 띠 무늬, 대차 */
function railCar(p, s, dir, t, lead) {
  const X = (u) => s + dir * u;
  const shell = (c) => {
    c.moveTo(X(-1.45), 0.44); c.lineTo(X(-1.45), -0.62); c.quadraticCurveTo(X(-1.45), -0.72, X(-1.32), -0.72);
    c.lineTo(X(0.98), -0.72); c.quadraticCurveTo(X(1.3), -0.72, X(1.38), -0.4);
    c.lineTo(X(1.48), 0.08); c.quadraticCurveTo(X(1.5), 0.3, X(1.44), 0.44); c.closePath();
  };
  p.body(box(Math.min(X(-0.7), X(0.3)), -0.84, 1.0, 0.13, 0.04), { x: X(-0.2), y: -0.78, r: 0.5, w: 0.03 });
  for (const u of [-0.85, 0.85]) {
    p.body(box(X(u) - 0.4, 0.42, 0.8, 0.16, 0.04), { x: X(u), y: 0.5, r: 0.4, h: 220, w: 0.025, glow: 0 });
    for (const k of [-0.22, 0.22]) {
      const wx = X(u) + k;
      p.body(circle(wx, 0.65, 0.16), { x: wx, y: 0.65, r: 0.16, h: 220, w: 0.025, glow: 0 });
      p.line((c) => { const a = -t * TAU * dir; c.moveTo(wx, 0.65); c.lineTo(wx + cos(a) * 0.12, 0.65 + sin(a) * 0.12); }, { w: 0.025, glow: 0 });
    }
  }
  p.body(shell, { x: s, y: -0.2, r: 1.6, flat: true });
  p.fill(box(Math.min(X(-1.45), X(1.47)), 0.1, 2.92, 0.1, 0), lamp(p, p.hue, 58), 0.15);
  p.fill(box(Math.min(X(-1.45), X(1.47)), 0.24, 2.92, 0.04, 0), lamp(p, 205, 40));
  // 창 띠, 문, 승객
  for (const [u0, u1] of [[-1.32, -0.98], [-0.52, 0.18], [0.58, 0.95]]) {
    const xa = Math.min(X(u0), X(u1));
    p.fill(box(xa, -0.52, Math.abs(u1 - u0), 0.36, 0.05), glass(p, 0.55));
    p.fill((c) => { c.arc(xa + 0.2, -0.3, 0.06, 0, TAU); c.roundRect(xa + 0.1, -0.24, 0.2, 0.1, 0.05); }, 'rgba(10,15,30,.55)');
  }
  for (const u of [-0.9, 0.38]) {
    p.body(box(X(u) - 0.17, -0.56, 0.34, 0.96, 0.03), { x: X(u), y: -0.1, r: 0.5, w: 0.025, glow: 0 });
    p.fill(box(X(u) - 0.14, -0.5, 0.12, 0.34, 0.03), glass(p, 0.7));
    p.fill(box(X(u) + 0.02, -0.5, 0.12, 0.34, 0.03), glass(p, 0.7));
    thin(p, (c) => { c.moveTo(X(u), -0.56); c.lineTo(X(u), 0.4); }, 'rgba(0,0,0,.5)', 0.02);
  }
  // 앞유리와 행선 표시
  p.fill((c) => { c.moveTo(X(1.02), -0.66); c.lineTo(X(1.26), -0.64); c.lineTo(X(1.4), -0.24); c.lineTo(X(1.12), -0.2); c.closePath(); }, 'rgba(12,22,40,.85)');
  thin(p, (c) => { c.moveTo(X(1.08), -0.6); c.lineTo(X(1.22), -0.3); }, 'rgba(200,240,255,.35)', 0.03);
  p.fill(box(Math.min(X(1.04), X(1.2)), -0.62, 0.16, 0.05, 0.01), lamp(p, 36, 62), 0.2);
  p.dot(X(1.44), 0.2, 0.06, lead ? HEAD : BRAKE, lead ? 0.7 : 0.4);
}

/** 이어진 두 칸의 경전철 */
function lightRail(p, c, t) {
  p.body(box(-0.12, -0.6, 0.24, 0.9, 0.04), { y: -0.15, r: 0.4, h: 220, w: 0.02, glow: 0 });
  thin(p, (x) => { for (let i = 0; i < 6; i++) { x.moveTo(-0.1, -0.5 + i * 0.15); x.lineTo(0.1, -0.5 + i * 0.15); } }, 'rgba(0,0,0,.5)', 0.02);
  railCar(p, -1.5, -1, t, false);
  railCar(p, 1.5, 1, t, true);
}

/* ---------- 길가 구조물 ---------- */

/** 육교 계단 한쪽 */
function stairs(p, dir) {
  const a = [1.36 * dir, -0.3];
  const b = [2.72 * dir, 1.0];
  p.body(poly([a[0], a[1] - 0.04], [b[0], b[1] - 0.12], [b[0], b[1]], [a[0], a[1] + 0.16]), { x: (a[0] + b[0]) / 2, y: 0.35, r: 1 });
  thin(p, (c) => {
    for (let i = 1; i < 9; i++) {
      const k = i / 9;
      const x = a[0] + (b[0] - a[0]) * k;
      const y = a[1] + (b[1] - a[1]) * k - 0.04;
      c.moveTo(x, y); c.lineTo(x, y - 0.12); c.lineTo(x + dir * 0.15, y - 0.12);
    }
  }, p.pal.light(p.hue), 0.022);
  p.line((c) => { c.moveTo(a[0], a[1] - 0.5); c.lineTo(b[0], b[1] - 0.56); }, { w: 0.03, glow: 0.05 });
  thin(p, (c) => { for (let k = 0.15; k < 1; k += 0.2) { const x = a[0] + (b[0] - a[0]) * k; const y = a[1] + (b[1] - a[1]) * k; c.moveTo(x, y - 0.06); c.lineTo(x, y - 0.52); } }, p.pal.light(p.hue), 0.02);
  const mx = (a[0] + b[0]) / 2;
  p.body(box(mx - 0.05, 0.35, 0.1, 0.65, 0.02), { x: mx, y: 0.65, r: 0.3, w: 0.02, glow: 0 });
}

/** 은행나무 잎사귀 부채꼴 */
function ginkgoLeaf(p, x, y, s, color) {
  p.fill((c) => { c.moveTo(x, y + s); c.arc(x, y + s, s, -PI * 0.85, -PI * 0.15); c.closePath(); }, color);
}

function canopyClump(p, pts, x, y, r) {
  p.body((c) => blobPath(c, pts.map(([u, v]) => [x + u * r, y + v * r])), { x, y, r, w: 0.035 });
}

/** 사차로 4색 가로형 신호등 불빛: 적, 황, 녹색 화살표, 녹 */
function signalLamps(p, t) {
  const phase = t < 0.4 ? 'go' : t < 0.5 ? 'yellow' : t < 0.7 ? 'left' : 'stop';
  const on = {
    red: phase === 'left' || phase === 'stop', yellow: phase === 'yellow', arrow: phase === 'left', green: phase === 'go',
  };
  const xs = [-1.78, -1.42, -1.06, -0.7];
  const spec = [[0, on.red], [44, on.yellow], [140, on.arrow], [140, on.green]];
  spec.forEach(([h, lit], i) => {
    const x = xs[i];
    p.fill(circle(x, -1.12, 0.13), lit ? lamp(p, h, 60) : 'rgba(20,24,30,.9)', lit ? 0.6 : 0);
    if (i === 2) {
      thin(p, (c) => { c.moveTo(x + 0.08, -1.12); c.lineTo(x - 0.07, -1.12); c.moveTo(x - 0.02, -1.17); c.lineTo(x - 0.08, -1.12); c.lineTo(x - 0.02, -1.07); }, lit ? '#06140a' : 'rgba(255,255,255,.12)', 0.035);
    }
    thin(p, (c) => c.arc(x, -1.12, 0.16, PI * 1.05, TAU * 0.98), 'rgba(0,0,0,.6)', 0.05);
  });
  return phase;
}

/* ---------- 내보내기 ---------- */

/** 도로의 군용 차량과 길가 구조물(옆에서 본 모습). 여기 그림이 다른 파일의 같은 이름 그림을 대신한다 */
export const roadArt2 = {
  armored(p, c, t) { k808(p, c, t); },
  tank(p, c, t) { k2(p, c, t); },
  mtruck(p, c, t) { kmTruck(p, c, t); },
  train(p, c, t) { lightRail(p, c, t); },

  overpass(p) {
    for (const x0 of [-0.85, 0.85]) p.body(box(x0 - 0.1, -0.2, 0.2, 1.2, 0.03), { x: x0, y: 0.4, r: 0.7, flat: true });
    stairs(p, -1); stairs(p, 1);
    // 상판 거더와 광고 현수막
    p.body(box(-1.45, -0.42, 2.9, 0.26, 0.03), { y: -0.3, r: 1.5 });
    p.fill(box(-0.75, -0.39, 1.5, 0.2, 0.02), lamp(p, 205, 52), 0.15);
    label(p, '안전한 보행', 0, -0.29, 0.13, ink(p, 0.9));
    // 높은 철망 난간
    const { c } = p;
    c.save();
    c.beginPath(); c.rect(-1.42, -0.98, 2.84, 0.56); c.clip();
    thin(p, (x) => { for (let g = -2.4; g < 1.5; g += 0.12) { x.moveTo(g, -0.42); x.lineTo(g + 0.56, -0.98); x.moveTo(g + 0.56, -0.42); x.lineTo(g, -0.98); } }, 'rgba(200,230,255,.16)', 0.012);
    c.restore();
    p.line((x) => {
      x.moveTo(-1.42, -0.98); x.lineTo(1.42, -0.98); x.moveTo(-1.42, -0.62); x.lineTo(1.42, -0.62);
      for (let i = 0; i <= 8; i++) { x.moveTo(-1.42 + i * 0.355, -0.98); x.lineTo(-1.42 + i * 0.355, -0.42); }
    }, { w: 0.032, glow: 0.08 });
    for (const x0 of [-1.2, 1.2]) {
      thin(p, (x) => { x.moveTo(x0, -0.98); x.lineTo(x0, -1.4); x.lineTo(x0 + 0.14, -1.42); }, p.pal.light(p.hue), 0.03);
      p.dot(x0 + 0.16, -1.4, 0.05, HEAD, 0.4);
    }
  },

  gas(p) {
    const { c } = p;
    // 가격 기둥 간판
    p.body(box(-2.14, -1.92, 0.5, 2.92, 0.04), { x: -1.89, y: -0.5, r: 1.4, h: 220, flat: true });
    p.body(box(-2.08, -1.86, 0.38, 0.4, 0.04), { x: -1.89, y: -1.66, r: 0.3 });
    p.fill((x) => { x.moveTo(-1.89, -1.8); x.quadraticCurveTo(-1.77, -1.6, -1.89, -1.53); x.quadraticCurveTo(-2.01, -1.6, -1.89, -1.8); }, ink(p));
    [['휘발유', 44, '1,689'], ['경유', 140, '1,559'], ['LPG', 200, '1,029']].forEach(([name, h, price], i) => {
      const y = -1.32 + i * 0.27;
      p.fill(box(-2.08, y, 0.38, 0.22, 0.02), '#05070c');
      label(p, name, -1.89, y + 0.05, 0.065, lamp(p, h, 66));
      label(p, price, -1.89, y + 0.15, 0.1, lamp(p, 8, 60));
    });
    // 지붕 아래 불빛
    const g = c.createLinearGradient(0, -0.75, 0, 1);
    g.addColorStop(0, p.mode === 'food' ? 'rgba(255,250,225,.24)' : 'rgba(255,250,225,.08)'); g.addColorStop(1, 'rgba(255,250,225,0)');
    p.fill(poly([-1.4, -0.75], [1.6, -0.75], [1.8, 1], [-1.6, 1]), g);
    for (const x0 of [-1.0, 1.1]) p.body(box(x0 - 0.07, -0.75, 0.14, 1.7, 0.03), { x: x0, y: 0.1, r: 0.8, h: 220, flat: true });
    // 주유기 두 대
    for (const x0 of [-0.45, 0.55]) {
      p.body(box(x0 - 0.36, 0.86, 0.72, 0.14, 0.03), { x: x0, y: 0.92, r: 0.4, h: 220, w: 0.02, glow: 0 });
      p.body(box(x0 - 0.2, -0.02, 0.4, 0.9, 0.06), { x: x0, y: 0.4, r: 0.5, h: 210 });
      p.body(box(x0 - 0.2, -0.14, 0.4, 0.16, 0.04), { x: x0, y: -0.06, r: 0.25 });
      p.fill(box(x0 - 0.13, 0.08, 0.26, 0.16, 0.02), '#05070c');
      label(p, '88.0', x0, 0.16, 0.08, lamp(p, 38, 64));
      p.body(box(x0 + 0.17, 0.32, 0.08, 0.16, 0.02), { x: x0 + 0.21, y: 0.4, r: 0.1, h: 220, w: 0.015, glow: 0 });
      thin(p, (x) => { x.moveTo(x0 + 0.23, 0.48); x.quadraticCurveTo(x0 + 0.42, 0.95, x0 + 0.28, 0.6); }, 'rgba(10,12,18,.9)', 0.035);
    }
    // 큰 지붕
    p.body(box(-1.45, -1.1, 3.1, 0.36, 0.06), { x: 0.1, y: -0.95, r: 1.5 });
    p.fill(box(-1.42, -1.04, 3.04, 0.06, 0), ink(p, 0.85), 0.2);
    p.fill(box(-1.42, -0.88, 3.04, 0.05, 0), lamp(p, 30, 60), 0.25);
    p.fill(box(-1.45, -0.76, 3.1, 0.04, 0), p.mode === 'food' ? '#fff8d8' : 'rgba(255,248,216,.3)', 0.4);
  },

  tree(p) {
    // 나무 보호 덮개(주철 격자)와 나무 지주대
    p.body(box(-0.55, 1.5, 1.1, 0.1, 0.02), { y: 1.55, r: 0.55, h: 220, w: 0.025 });
    thin(p, (x) => { for (let i = 1; i < 10; i++) { x.moveTo(-0.55 + i * 0.11, 1.51); x.lineTo(-0.55 + i * 0.11, 1.59); } }, 'rgba(0,0,0,.5)', 0.02);
    // 위로 곧게 선 줄기
    p.body(poly([-0.12, 1.52], [-0.06, -1.9], [0.06, -1.9], [0.12, 1.52]), { x: 0, y: 0.2, r: 1.4, h: 28, flat: true });
    thin(p, (x) => { x.moveTo(-0.44, 1.5); x.lineTo(-0.1, 0.55); x.moveTo(0.44, 1.5); x.lineTo(0.1, 0.55); x.moveTo(-0.2, 0.86); x.lineTo(0.2, 0.86); }, p.pal.accent(30, 46), 0.04);
    // 좁고 뾰족한 원뿔꼴 수관(가지치기한 은행나무)
    const crown = [[0, -2.32], [0.3, -2.22], [0.44, -1.86], [0.3, -1.64], [0.64, -1.42], [0.74, -1.08], [0.5, -0.88], [0.9, -0.62], [0.96, -0.26], [0.72, 0.02], [0.3, 0.12], [0, 0.0], [-0.32, 0.12], [-0.8, 0.04], [-0.96, -0.3], [-0.86, -0.64], [-0.52, -0.86], [-0.72, -1.12], [-0.6, -1.44], [-0.32, -1.64], [-0.42, -1.9], [-0.28, -2.22]];
    p.body((x) => blobPath(x, crown), { x: 0, y: -1.1, r: 1.5, w: 0.04 });
    // 층층이 비치는 가지 틈
    for (const [y, w] of [[-0.22, 0.6], [-0.92, 0.45], [-1.58, 0.3]]) {
      p.fill((x) => blobPath(x, lump(0, y, w, 0.12, y * 7)), p.pal.dark(p.hue));
      p.line((x) => { x.moveTo(0, y + 0.1); x.lineTo(-w * 0.9, y - 0.18); x.moveTo(0, y + 0.06); x.lineTo(w * 0.9, y - 0.22); }, { color: p.pal.mid(28), w: 0.04, glow: 0 });
    }
    // 부채꼴 잎
    const yellow = lamp(p, 50, 66);
    const pale = p.pal.light(p.hue);
    for (let i = 0; i < 46; i++) {
      const y = -2.15 + (i / 46) * 2.2;
      const w = 0.12 + ((y + 2.2) / 2.3) * 0.7;
      ginkgoLeaf(p, sin(i * 2.39) * w, y, 0.065, i % 5 === 0 ? yellow : pale);
    }
  },

  signal(p, c, t) {
    // 기둥과 가로 팔
    p.body(box(0.82, -1.55, 0.18, 3.35, 0.05), { x: 0.91, y: 0, r: 1.6, h: 220, flat: true });
    p.body(box(0.66, 1.62, 0.5, 0.18, 0.04), { x: 0.91, y: 1.7, r: 0.3, h: 220, w: 0.02 });
    p.body(box(-2.28, -1.46, 3.2, 0.1, 0.04), { x: -0.7, y: -1.42, r: 1.6, h: 220, flat: true });
    thin(p, (x) => { x.moveTo(0.85, -1.15); x.lineTo(0.2, -1.4); }, p.pal.light(220), 0.04);
    // 도로명판
    p.body(box(-0.4, -1.36, 0.62, 0.26, 0.03), { x: -0.1, y: -1.23, r: 0.3, h: 215, w: 0.025 });
    label(p, '중앙로', -0.09, -1.24, 0.11, ink(p));
    // 4색 등 상자와 차양
    p.body(box(-2.02, -1.32, 1.56, 0.4, 0.06), { x: -1.24, y: -1.12, r: 0.8, h: 220, w: 0.035 });
    const phase = signalLamps(p, t);
    // 보행 신호등
    p.body(box(0.98, -0.3, 0.36, 0.62, 0.04), { x: 1.16, y: 0, r: 0.35, h: 220, w: 0.025 });
    const walk = phase === 'stop';
    p.fill(box(1.04, -0.24, 0.24, 0.24, 0.02), walk ? 'rgba(20,24,30,.9)' : lamp(p, 0, 58), walk ? 0 : 0.4);
    p.fill(box(1.04, 0.02, 0.24, 0.24, 0.02), walk ? lamp(p, 140, 60) : 'rgba(20,24,30,.9)', walk ? 0.4 : 0);
    p.body(box(0.72, 0.55, 0.12, 0.18, 0.02), { x: 0.78, y: 0.64, r: 0.1, h: 48, w: 0.015, glow: 0 });
  },

  busstop(p) {
    // 버스 노선 안내 기둥(간선 파랑, 지선 초록, 광역 빨강, 순환 노랑)
    p.body(box(-2.02, -1.5, 0.08, 2.5, 0.02), { x: -1.98, y: -0.25, r: 1.2, h: 220, w: 0.02, flat: true });
    p.body(box(-2.2, -1.62, 0.44, 0.7, 0.04), { x: -1.98, y: -1.27, r: 0.35, h: 220, w: 0.025 });
    [215, 130, 355, 48].forEach((h, i) => p.fill(box(-2.15, -1.5 + i * 0.14, 0.34, 0.1, 0.02), lamp(p, h, 55)));
    // 지붕, 기둥, 뒤 유리판
    for (const x0 of [-1.42, 1.42]) p.body(box(x0 - 0.05, -0.98, 0.1, 1.98, 0.02), { x: x0, y: 0, r: 1, h: 220, w: 0.02, flat: true });
    p.fill(box(-1.38, -0.86, 2.36, 1.7, 0.02), glass(p, 0.2));
    thin(p, (x) => { x.moveTo(-1.36, -0.84); x.lineTo(-0.9, -0.2); x.moveTo(-0.7, -0.84); x.lineTo(-0.3, -0.3); }, 'rgba(255,255,255,.18)', 0.025);
    // 광고 조명판과 노선도
    p.body(box(0.96, -0.82, 0.5, 1.64, 0.03), { x: 1.21, y: 0, r: 0.8, h: 220, w: 0.025 });
    p.fill(box(1.01, -0.76, 0.4, 1.5, 0.02), lamp(p, p.hue, 70), 0.3);
    p.fill(box(-1.3, -0.45, 0.5, 0.62, 0.02), p.pal.light(200));
    thin(p, (x) => { x.moveTo(-1.25, -0.35); x.lineTo(-0.85, -0.2); x.lineTo(-1.2, 0.0); x.lineTo(-0.88, 0.12); }, lamp(p, 215, 50), 0.03);
    // 의자
    p.body(box(-0.6, 0.42, 1.38, 0.08, 0.03), { x: 0.1, y: 0.46, r: 0.7, h: 30, w: 0.02 });
    thin(p, (x) => { x.moveTo(-0.45, 0.5); x.lineTo(-0.45, 1.0); x.moveTo(0.62, 0.5); x.lineTo(0.62, 1.0); }, p.pal.light(220), 0.04);
    // 지붕과 도착 안내 화면(BIS)
    p.body((x) => { x.moveTo(-1.62, -0.98); x.quadraticCurveTo(0, -1.2, 1.62, -0.98); x.lineTo(1.62, -0.9); x.quadraticCurveTo(0, -1.08, -1.62, -0.9); x.closePath(); }, { y: -1.0, r: 1.6 });
    thin(p, (x) => { x.moveTo(-0.3, -1.0); x.lineTo(-0.3, -0.9); x.moveTo(0.5, -1.0); x.lineTo(0.5, -0.9); }, p.pal.light(220), 0.025);
    p.body(box(-0.5, -0.9, 1.2, 0.36, 0.03), { x: 0.1, y: -0.72, r: 0.6, h: 220, w: 0.025 });
    p.fill(box(-0.45, -0.85, 1.1, 0.26, 0.02), '#05070c');
    label(p, '7016  3분', -0.4, -0.78, 0.085, lamp(p, 32, 62), 'left');
    label(p, '470   곧 도착', -0.4, -0.66, 0.085, lamp(p, 32, 62), 'left');
  },

  excavator(p, c, t) {
    const swing = sin(TAU * t) * 0.16;
    track(p, { x0: -1.38, x1: 0.62, top: 0.46, bot: 0.9, t: 0, wheels: [-1.15, -0.75, -0.35, 0.05, 0.4], wr: 0.13, wy: 0.68 });
    // 선회체: 둥근 균형추 + 기관실
    p.body(box(-0.7, 0.32, 0.6, 0.16, 0.03), { x: -0.4, y: 0.4, r: 0.3, h: 220, w: 0.02, glow: 0 });
    p.body((x) => { x.moveTo(0.45, 0.34); x.lineTo(0.45, -0.05); x.lineTo(-1.2, -0.05); x.quadraticCurveTo(-1.55, -0.02, -1.55, 0.18); x.quadraticCurveTo(-1.55, 0.36, -1.2, 0.36); x.closePath(); }, { x: -0.5, y: 0.1, r: 1 });
    thin(p, (x) => { for (let i = 0; i < 5; i++) { x.moveTo(-0.95 + i * 0.1, 0.0); x.lineTo(-0.95 + i * 0.1, 0.18); } }, 'rgba(0,0,0,.5)', 0.025);
    thin(p, (x) => { x.moveTo(-0.55, -0.05); x.lineTo(-0.55, -0.32); }, p.pal.light(220), 0.05);
    // 운전실
    p.body((x) => { x.moveTo(-0.05, -0.05); x.lineTo(-0.05, -0.82); x.lineTo(0.38, -0.82); x.lineTo(0.5, -0.6); x.lineTo(0.5, -0.05); x.closePath(); }, { x: 0.22, y: -0.45, r: 0.5 });
    p.fill(poly([0.03, -0.74], [0.34, -0.74], [0.43, -0.58], [0.43, -0.14], [0.03, -0.14]), glass(p, 0.6));
    // 붐, 암, 버킷(유압 실린더 포함)
    const boom = [[0.4, 0.05], [0.95, -0.75], [1.55, -1.15]];
    p.body((x) => { x.moveTo(0.26, 0.16); x.quadraticCurveTo(0.72, -1.02, 1.56, -1.32); x.lineTo(1.66, -1.0); x.quadraticCurveTo(1.04, -0.56, 0.56, 0.2); x.closePath(); }, { x: 1, y: -0.6, r: 0.9 });
    const a = 1.2 + swing;
    const tip = [boom[2][0] + cos(a) * 1.18, boom[2][1] + sin(a) * 1.18];
    const n = [-sin(a), cos(a)];
    p.body(poly([boom[2][0] - n[0] * 0.12, boom[2][1] - n[1] * 0.12], [tip[0] - n[0] * 0.07, tip[1] - n[1] * 0.07], [tip[0] + n[0] * 0.07, tip[1] + n[1] * 0.07], [boom[2][0] + n[0] * 0.12, boom[2][1] + n[1] * 0.12]), { x: (boom[2][0] + tip[0]) / 2, y: (boom[2][1] + tip[1]) / 2, r: 0.6 });
    p.line((x) => { x.moveTo(0.45, -0.15); x.lineTo(0.85, -0.65); x.moveTo(1.0, -0.95); x.lineTo(boom[2][0] + cos(a) * 0.45 - n[0] * 0.1, boom[2][1] + sin(a) * 0.45 - n[1] * 0.1); }, { color: ink(p, 0.85), w: 0.045, glow: 0 });
    // 버킷: 앞쪽으로 오므렸다 폈다
    const b = a - 0.9 - swing * 1.5;
    const d = [cos(b), sin(b)];
    const m = [-d[1], d[0]];
    const q = (u, v) => [tip[0] + d[0] * u + m[0] * v, tip[1] + d[1] * u + m[1] * v];
    p.body(poly(q(0, -0.08), q(0.28, -0.24), q(0.42, -0.06), q(0.34, 0.14), q(0.06, 0.12)), { x: tip[0], y: tip[1], r: 0.35, h: 220 });
    thin(p, (x) => { for (const v of [-0.18, -0.08, 0.02]) { const [x1, y1] = q(0.36, v); const [x2, y2] = q(0.47, v + 0.03); x.moveTo(x1, y1); x.lineTo(x2, y2); } }, p.pal.light(220), 0.035);
    p.dot(boom[2][0], boom[2][1], 0.06, p.pal.light(220), 0);
    p.dot(tip[0], tip[1], 0.05, p.pal.light(220), 0);
    p.dot(-0.2, -0.86, 0.05, t < 0.5 ? lamp(p, 36, 64) : 'hsl(36 60% 25%)', t < 0.5 ? 0.6 : 0);
  },

  tollgate(p) {
    const { c } = p;
    // 섬, 부스, 차단봉
    for (const x0 of [-1.2, 1.1]) {
      p.body(box(x0 - 0.55, 0.86, 1.1, 0.14, 0.06), { x: x0, y: 0.93, r: 0.55, h: 220, w: 0.02 });
      c.save();
      c.beginPath(); c.rect(x0 + 0.36, 0.38, 0.22, 0.48); c.clip();
      p.fill(box(x0 + 0.36, 0.38, 0.22, 0.48, 0.04), lamp(p, 50, 60));
      thin(p, (x) => { for (let k = 0; k < 6; k++) { x.moveTo(x0 + 0.3, 0.42 + k * 0.14); x.lineTo(x0 + 0.64, 0.28 + k * 0.14); } }, '#0a0a0a', 0.05);
      c.restore();
      p.body(box(x0 - 0.36, -0.36, 0.7, 1.22, 0.05), { x: x0, y: 0.25, r: 0.7 });
      p.fill(box(x0 - 0.28, -0.24, 0.54, 0.46, 0.03), glass(p, 0.65));
      p.body(box(x0 - 0.42, -0.44, 0.84, 0.1, 0.03), { x: x0, y: -0.4, r: 0.4, h: 220, w: 0.02 });
      p.body(box(x0 + 0.34, 0.2, 0.12, 0.3, 0.02), { x: x0 + 0.4, y: 0.35, r: 0.15, h: 220, w: 0.02, glow: 0 });
      c.save();
      c.setLineDash([0.12, 0.12]);
      thin(p, (x) => { x.moveTo(x0 + 0.46, 0.27); x.lineTo(x0 + 1.25, 0.27); }, lamp(p, 0, 55), 0.06);
      c.restore();
      thin(p, (x) => { x.moveTo(x0 + 0.46, 0.27); x.lineTo(x0 + 1.25, 0.27); }, 'rgba(255,255,255,.35)', 0.02);
      p.body(box(x0 - 0.06, -1.14, 0.12, 0.7, 0.02), { x: x0, y: -0.8, r: 0.4, h: 220, w: 0.02, flat: true });
    }
    // 큰 지붕
    p.body(box(-2.6, -1.58, 5.2, 0.44, 0.06), { x: 0, y: -1.36, r: 2.6 });
    p.fill(box(-2.56, -1.5, 5.12, 0.06, 0), ink(p, 0.7));
    label(p, '서 울  요 금 소', 0, -1.3, 0.16, ink(p));
    // 차로 신호: 하이패스(파랑) 두 칸, 일반 차로 초록 화살표와 빨간 X
    [[-2.05, 'hipass'], [-0.05, 'go'], [1.95, 'stop']].forEach(([x0, kind]) => {
      p.body(box(x0 - 0.3, -1.12, 0.6, 0.3, 0.03), { x: x0, y: -0.97, r: 0.3, h: kind === 'hipass' ? 215 : 220, w: 0.025 });
      if (kind === 'hipass') {
        p.fill(box(x0 - 0.26, -1.08, 0.52, 0.22, 0.02), lamp(p, 215, 52));
        thin(p, (x) => { x.moveTo(x0 - 0.2, -0.94); x.quadraticCurveTo(x0, -1.08, x0 + 0.2, -0.94); }, ink(p), 0.035);
      } else if (kind === 'go') {
        thin(p, (x) => { x.moveTo(x0, -1.07); x.lineTo(x0, -0.88); x.moveTo(x0 - 0.08, -0.96); x.lineTo(x0, -0.87); x.lineTo(x0 + 0.08, -0.96); }, lamp(p, 140, 60), 0.045);
      } else {
        thin(p, (x) => { x.moveTo(x0 - 0.08, -1.05); x.lineTo(x0 + 0.08, -0.89); x.moveTo(x0 + 0.08, -1.05); x.lineTo(x0 - 0.08, -0.89); }, lamp(p, 0, 58), 0.045);
      }
    });
  },

  gantry(p) {
    // 양쪽 기둥과 기초
    for (const x0 of [-2.35, 2.35]) {
      p.body(box(x0 - 0.09, -1.62, 0.18, 3.32, 0.04), { x: x0, y: 0, r: 1.6, h: 220, flat: true });
      p.body(box(x0 - 0.22, 1.6, 0.44, 0.2, 0.03), { x: x0, y: 1.7, r: 0.3, h: 30, w: 0.02 });
    }
    // 트러스 보
    p.line((x) => {
      x.moveTo(-2.4, -1.66); x.lineTo(2.4, -1.66); x.moveTo(-2.4, -1.4); x.lineTo(2.4, -1.4);
      for (let i = 0; i < 16; i++) { const g = -2.35 + i * 0.3; x.moveTo(g, -1.4); x.lineTo(g + 0.15, -1.66); x.lineTo(g + 0.3, -1.4); }
    }, { color: p.pal.light(220), w: 0.035, glow: 0.04 });
    // 표지판 조명
    for (const x0 of [-1.6, -0.6, 0.6, 1.6]) thin(p, (x) => { x.moveTo(x0, -1.4); x.lineTo(x0, -1.5); x.lineTo(x0 + 0.08, -1.5); }, p.pal.light(220), 0.025);
    const board = (x0, x1, place, eng, num, dirArrow) => {
      p.body(box(x0, -1.45, x1 - x0, 1.22, 0.05), { x: (x0 + x1) / 2, y: -0.84, r: 1, h: 145 });
      p.line(box(x0 + 0.05, -1.4, x1 - x0 - 0.1, 1.12, 0.04), { color: ink(p), w: 0.025, glow: 0 });
      const cx = (x0 + x1) / 2;
      // 고속도로 번호 방패: 위 빨강, 아래 파랑
      const sx = x0 + 0.32;
      p.fill((x) => { x.moveTo(sx - 0.17, -1.28); x.lineTo(sx + 0.17, -1.28); x.lineTo(sx + 0.17, -1.12); x.quadraticCurveTo(sx + 0.17, -0.94, sx, -0.88); x.quadraticCurveTo(sx - 0.17, -0.94, sx - 0.17, -1.12); x.closePath(); }, lamp(p, 220, 50));
      p.fill(box(sx - 0.17, -1.28, 0.34, 0.08, 0.02), lamp(p, 355, 52));
      label(p, num, sx, -1.04, 0.15, ink(p));
      label(p, place, cx + 0.18, -1.1, 0.26, ink(p));
      label(p, eng, cx + 0.18, -0.86, 0.11, ink(p, 0.85));
      p.line((x) => {
        if (dirArrow === 'down') { x.moveTo(cx, -0.72); x.lineTo(cx, -0.36); x.moveTo(cx - 0.12, -0.48); x.lineTo(cx, -0.34); x.lineTo(cx + 0.12, -0.48); }
        else { x.moveTo(cx - 0.2, -0.36); x.lineTo(cx - 0.2, -0.56); x.lineTo(cx + 0.22, -0.56); x.moveTo(cx + 0.1, -0.66); x.lineTo(cx + 0.24, -0.56); x.lineTo(cx + 0.1, -0.46); }
      }, { color: ink(p), w: 0.06, glow: 0 });
    };
    board(-2.08, -0.12, '서울', 'Seoul', '1', 'down');
    board(0.12, 2.08, '인천공항', 'Airport', '110', 'right');
  },
};
