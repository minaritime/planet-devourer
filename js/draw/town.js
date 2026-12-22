import { TAU } from '../util.js';
import { blobPath, oval, box, poly, circle } from './pen.js';

/** 도시 1~3단계의 건물과 사람, 헬기(길에서 옆으로 본 모습). 같은 이름의 city.js 옛 그림을 대신한다 */

const { sin, cos, max, PI } = Math;
const WARM = 'hsl(46 100% 72%)';
const COOL = 'hsl(192 90% 86%)';
const GLASS = 'rgba(170,225,255,.5)';
const FONT = '"Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
const TEXT_SCALE = 100;

const dim = (p) => p.mode === 'locked';
const lit = (p) => (dim(p) ? 'hsl(46 40% 44%)' : WARM);
const cool = (p) => (dim(p) ? 'hsl(192 30% 46%)' : COOL);
const neon = (p, h, l = 62) => p.pal.accent(h, l);
const dark = 'rgba(0,0,0,.5)';

/** 벽 한 판: 위가 밝고 아래로 어두워진다 */
function wall(p, x, y, w, h, { hue = p.hue, round = 0.03, rim } = {}) {
  p.body(box(x, y, w, h, round), { x: x + w / 2, y: y + h / 2, r: h * 0.62, h: hue, flat: true, ...(rim ? { rim } : {}) });
}

/** 간판 글씨. 아주 작은 글꼴은 흐려지므로 키워 그린 뒤 줄인다 */
function say(p, str, x, y, size, color, { glow = 0, vertical = false, fit = 0 } = {}) {
  const c = p.c;
  const px = c.getTransform().a;
  const chars = vertical ? [...str] : [str];
  c.save();
  c.font = `bold ${size * TEXT_SCALE}px ${FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = color;
  if (glow && !dim(p)) { c.shadowColor = color; c.shadowBlur = glow * px; }
  chars.forEach((ch, i) => {
    c.save();
    c.translate(x, y + (vertical ? (i - (chars.length - 1) / 2) * size * 1.02 : 0));
    c.scale(1 / TEXT_SCALE, 1 / TEXT_SCALE);
    if (fit) c.fillText(ch, 0, 0, fit * TEXT_SCALE); else c.fillText(ch, 0, 0);
    c.restore();
  });
  c.restore();
}

/** 네온관: 굵게 번지는 색 위에 밝은 심 */
function tube(p, path, h, w = 0.06) {
  p.line(path, { color: neon(p, h, 58), w, glow: dim(p) ? 0 : 0.35 });
  p.line(path, { color: dim(p) ? neon(p, h, 70) : `hsl(${h} 100% 88%)`, w: w * 0.38, glow: 0 });
}

/** 창 한 줄: 밝은 창과 꺼진 창이 섞인다. 가운데 창살을 넣으면 교실 창처럼 보인다 */
function windowRow(p, x, y, w, h, n, { color = lit(p), gap = 0.2, seed = 1, mullion = false } = {}) {
  const cw = w / n;
  for (let i = 0; i < n; i++) {
    const on = (i * 7 + seed * 11 + i * seed) % 5 !== 1;
    const wx = x + i * cw + cw * gap / 2;
    p.c.fillStyle = on ? color : dark;
    p.c.fillRect(wx, y, cw * (1 - gap), h);
    if (mullion) {
      p.c.fillStyle = 'rgba(0,0,0,.35)';
      p.c.fillRect(wx + cw * (1 - gap) / 2 - 0.008, y, 0.016, h);
    }
  }
}

/** 뾰족 아치 창 */
const lancet = (x, y, w, h) => (c) => {
  c.moveTo(x - w / 2, y + h); c.lineTo(x - w / 2, y + w * 0.6);
  c.quadraticCurveTo(x - w / 2, y + w * 0.1, x, y);
  c.quadraticCurveTo(x + w / 2, y + w * 0.1, x + w / 2, y + w * 0.6);
  c.lineTo(x + w / 2, y + h); c.closePath();
};

function stained(p, x, y, w, h) {
  const g = p.c.createLinearGradient(x, y, x, y + h);
  const s = dim(p) ? 30 : 85;
  g.addColorStop(0, `hsl(210 ${s}% 62%)`);
  g.addColorStop(0.5, `hsl(280 ${s}% 58%)`);
  g.addColorStop(1, `hsl(40 ${s}% 62%)`);
  p.fill(lancet(x, y, w, h), g, 0.15);
  p.line((c) => { c.moveTo(x, y + 0.04); c.lineTo(x, y + h); c.moveTo(x - w / 2, y + h * 0.55); c.lineTo(x + w / 2, y + h * 0.55); }, { color: 'rgba(0,0,0,.55)', w: 0.02, glow: 0 });
}

/** 작은 승용차 옆모습(옥상 주차장, 필로티) */
function miniCar(p, x, y, w, hue) {
  const k = w / 2;
  p.body((c) => {
    c.moveTo(x - k, y); c.lineTo(x - k, y - k * 0.32); c.lineTo(x - k * 0.55, y - k * 0.38);
    c.lineTo(x - k * 0.3, y - k * 0.7); c.lineTo(x + k * 0.35, y - k * 0.7); c.lineTo(x + k * 0.62, y - k * 0.38);
    c.lineTo(x + k, y - k * 0.3); c.lineTo(x + k, y); c.closePath();
  }, { x, y: y - k * 0.4, r: k, h: hue, w: 0.025, glow: 0.05 });
  p.fill(poly([x - k * 0.22, y - k * 0.62], [x + k * 0.3, y - k * 0.62], [x + k * 0.5, y - k * 0.4], [x - k * 0.42, y - k * 0.4]), 'rgba(190,235,255,.5)');
  for (const dx of [-0.55, 0.55]) p.dot(x + dx * k, y, k * 0.18, '#0b0e16', 0);
}

/** 길바닥의 사람 한 명. 달리는 다리와 팔, 겁먹어 뒤돌아본 얼굴 */
function runner(p, t, x, gy, H, o) {
  const a = TAU * (t + o.off);
  const lean = 0.3;
  const L1 = 0.27 * H;
  const L2 = 0.27 * H;
  const leg = (ph) => {
    const th = 0.62 * sin(ph);
    const sh = th - (0.25 + 0.95 * max(0, cos(ph + 0.6)));
    return { th, sh, drop: L1 * cos(th) + L2 * cos(sh) };
  };
  const near = leg(a);
  const far = leg(a + PI);
  const hy = gy - max(near.drop, far.drop);
  const hx = x;
  const sx = hx + sin(lean) * 0.32 * H;
  const sy = hy - cos(lean) * 0.32 * H;
  const shoe = p.pal.dark(230);
  const drawLeg = (l, color) => {
    const kx = hx + sin(l.th) * L1; const ky = hy + cos(l.th) * L1;
    const fx = kx + sin(l.sh) * L2; const fy = ky + cos(l.sh) * L2;
    p.line((c) => { c.moveTo(hx, hy); c.lineTo(kx, ky); c.lineTo(fx, fy); }, { color, w: 0.085 * H, glow: 0.03 });
    p.line((c) => { c.moveTo(fx - 0.02 * H, fy); c.lineTo(fx + 0.07 * H, fy + 0.005); }, { color: shoe, w: 0.06 * H, glow: 0 });
  };
  const drawArm = (ph, color, back) => {
    const wave = 0.2 * sin(ph * 2);
    const up = o.panic ? (back ? PI + 0.55 : PI - 0.75) + wave : -0.85 * sin(ph);
    const fore = o.panic ? up + (back ? 0.35 : -0.35) : up - 1.25;
    const ex = sx + sin(up) * 0.17 * H; const ey = sy + cos(up) * 0.17 * H;
    const wx = ex + sin(fore) * 0.15 * H; const wy = ey + cos(fore) * 0.15 * H;
    p.line((c) => { c.moveTo(sx, sy + 0.02 * H); c.lineTo(ex, ey); c.lineTo(wx, wy); }, { color, w: 0.065 * H, glow: 0.03 });
    p.dot(wx, wy, 0.04 * H, p.pal.light(28), 0);
    return [wx, wy];
  };
  drawLeg(far, p.pal.mid(o.pants));
  const [bx, by] = drawArm(a, p.pal.mid(o.shirt), true);
  if (o.bag === 'case') p.body(box(bx - 0.07 * H, by, 0.14 * H, 0.1 * H, 0.01 * H), { x: bx, y: by, r: 0.1 * H, h: 25, w: 0.02 * H, glow: 0 });
  drawLeg(near, p.pal.light(o.pants));
  p.body((c) => blobPath(c, [[sx - 0.12 * H, sy - 0.01 * H], [sx + 0.1 * H, sy - 0.02 * H], [hx + 0.08 * H, hy + 0.05 * H], [hx - 0.09 * H, hy + 0.06 * H]]), { x: hx, y: (sy + hy) / 2, r: 0.25 * H, h: o.shirt, w: 0.025 * H });
  if (o.bag === 'shoulder') p.body(oval(hx - 0.09 * H, hy - 0.03 * H, 0.06 * H, 0.07 * H), { x: hx, y: hy, r: 0.08 * H, h: 330, w: 0.02 * H, glow: 0 });
  const [fx2, fy2] = drawArm(a + PI, p.pal.light(o.shirt), false);
  if (o.bag === 'phone') p.fill(box(fx2 - 0.02 * H, fy2 - 0.05 * H, 0.04 * H, 0.07 * H, 0.005), cool(p), 0.2);
  head(p, sx + 0.04 * H, sy - 0.11 * H, 0.1 * H, o);
}

function head(p, x, y, r, o) {
  const back = o.look < 0;
  if (o.hair === 'long') p.fill((c) => blobPath(c, [[x + r * 0.6, y - r], [x - r * 1.2, y - r * 0.9], [x - r * 1.5, y + r * 1.7], [x - r * 0.3, y + r * 1.2]]), p.pal.dark(o.hairHue));
  p.body(circle(x, y, r), { x, y, r, h: 28, w: r * 0.25 });
  const f = back ? -1 : 1;
  p.fill((c) => c.arc(x - f * r * 0.1, y - r * 0.15, r * 1.02, PI * 1.05, PI * 1.95), p.pal.dark(o.hairHue));
  if (o.hair === 'cap') p.fill((c) => { c.rect(x - r, y - r * 0.85, r * 2, r * 0.4); c.rect(x + f * r * 0.4, y - r * 0.6, f * r * 1, r * 0.18); }, neon(p, o.shirt + 40, 50));
  p.dot(x + f * r * 0.55, y - r * 0.05, r * 0.16, '#05070c', 0);
  p.fill(oval(x + f * r * 0.6, y + r * 0.45, r * 0.14, r * 0.2), '#2a0a0a');
}

const PEOPLE = [
  { x: -0.95, gy: 0.56, H: 1.28, off: 0.55, shirt: 200, pants: 225, hair: 'short', hairHue: 25, look: 1, bag: 'phone', back: true },
  { x: 0.45, gy: 0.56, H: 1.34, off: 0.1, shirt: 120, pants: 30, hair: 'cap', hairHue: 20, look: -1, panic: true, back: true },
  { x: -1.45, gy: 0.7, H: 1.5, off: 0.3, shirt: 215, pants: 230, hair: 'short', hairHue: 220, look: -1, bag: 'case' },
  { x: -0.4, gy: 0.7, H: 1.42, off: 0.8, shirt: 340, pants: 260, hair: 'long', hairHue: 25, look: 1, bag: 'shoulder' },
  { x: 0.15, gy: 0.7, H: 0.9, off: 0.45, shirt: 48, pants: 210, hair: 'short', hairHue: 30, look: 1 },
  { x: 0.95, gy: 0.7, H: 1.46, off: 0.05, shirt: 10, pants: 220, hair: 'long', hairHue: 300, look: -1, panic: true },
  { x: 1.5, gy: 0.7, H: 1.38, off: 0.65, shirt: 160, pants: 40, hair: 'short', hairHue: 230, look: 1 },
];

/** 헬기 날개: 위에서 돌아가는 네 날개를 옆에서 보면 길이가 줄었다 늘었다 한다 */
function mainRotor(p, x, y, R, t) {
  p.fill(oval(x, y, R, 0.06), 'rgba(200,240,255,.13)');
  p.line((c) => {
    for (let i = 0; i < 4; i++) {
      const a = TAU * t / 2 + i * PI / 2;
      c.moveTo(x, y); c.lineTo(x + R * cos(a), y + 0.05 * sin(a));
    }
  }, { w: 0.045, glow: 0.12 });
}

function tailRotor(p, x, y, r, t) {
  p.fill(circle(x, y, r), 'rgba(200,240,255,.12)');
  const a = TAU * t * 3;
  p.line((c) => { c.moveTo(x - cos(a) * r, y - sin(a) * r); c.lineTo(x + cos(a) * r, y + sin(a) * r); }, { w: 0.035, glow: 0.08 });
}

export const townArt = {
  crowd(p, c, t) {
    for (const o of PEOPLE) {
      c.save();
      if (o.back) c.globalAlpha = 0.82;
      runner(p, t, o.x, o.gy, o.H, o);
      c.restore();
    }
  },

  /** 필로티 주차장 위에 붉은 벽돌 3층, 옥상엔 물탱크 */
  house(p) {
    const G = 1.15;
    wall(p, -0.95, -0.95, 1.9, 1.5, { hue: 16 });
    p.line((c) => { for (let y = -0.85; y < 0.55; y += 0.1) { c.moveTo(-0.92, y); c.lineTo(0.92, y); } }, { color: 'rgba(0,0,0,.22)', w: 0.012, glow: 0 });
    // 필로티: 기둥 사이 어두운 주차장과 차 한 대
    p.fill(box(-0.95, 0.55, 1.9, G - 0.55, 0), p.pal.dark(16));
    p.fill(box(-0.88, 0.62, 1.2, G - 0.62, 0), 'rgba(255,220,150,.12)');
    p.dot(-0.3, 0.64, 0.045, lit(p), 0.4);
    miniCar(p, -0.3, G - 0.02, 0.92, 210);
    for (const x of [-0.95, 0.33, 0.83]) p.body(box(x, 0.55, 0.12, G - 0.55, 0.01), { x, y: 0.85, r: 0.3, h: 16, w: 0.03 });
    p.fill(box(0.45, 0.66, 0.38, G - 0.66, 0.02), p.pal.light(200));
    p.fill(box(0.5, 0.71, 0.13, G - 0.71, 0.01), 'rgba(190,235,255,.55)');
    p.fill(box(0.66, 0.71, 0.13, G - 0.71, 0.01), 'rgba(190,235,255,.55)');
    // 층마다 방범창 달린 창과 작은 발코니
    for (let f = 0; f < 3; f++) {
      const y = -0.85 + f * 0.47;
      const on = f !== 1;
      p.fill(box(-0.78, y + 0.06, 0.62, 0.28, 0.01), on ? lit(p) : dark, on ? 0.12 : 0);
      p.line((c) => { for (let i = 1; i < 6; i++) { c.moveTo(-0.78 + i * 0.103, y + 0.06); c.lineTo(-0.78 + i * 0.103, y + 0.34); } }, { color: 'rgba(30,30,40,.7)', w: 0.012, glow: 0 });
      p.fill(box(0.15, y + 0.04, 0.6, 0.3, 0.01), f === 0 ? dark : lit(p), 0.1);
      p.body(box(0.08, y + 0.24, 0.74, 0.13, 0.01), { y: y + 0.3, r: 0.15, h: 210, w: 0.022, glow: 0.04 });
      p.line((c) => { for (let i = 0; i < 9; i++) { c.moveTo(0.12 + i * 0.083, y + 0.25); c.lineTo(0.12 + i * 0.083, y + 0.36); } }, { color: 'rgba(0,0,0,.35)', w: 0.01, glow: 0 });
      p.fill(box(-0.9, y + 0.43, 1.8, 0.035, 0), 'rgba(255,255,255,.12)');
    }
    // 옥상: 난간, 계단실, 물탱크
    p.body(box(-1, -1.03, 2, 0.1, 0.02), { y: -1, r: 0.3, h: 16 });
    p.body(box(-0.8, -1.3, 0.55, 0.28, 0.02), { x: -0.5, y: -1.17, r: 0.3, h: 200, w: 0.035 });
    p.body((c) => { c.roundRect(0.25, -1.4, 0.48, 0.36, [0.12, 0.12, 0.02, 0.02]); }, { x: 0.5, y: -1.25, r: 0.35, h: 140, w: 0.035 });
    p.line((c) => { c.moveTo(0.27, -1.25); c.lineTo(0.71, -1.25); }, { color: 'rgba(0,0,0,.3)', w: 0.015, glow: 0 });
    p.fill(box(-0.88, 0.47, 0.2, 0.08, 0.01), neon(p, 210, 70), 0.2);
  },

  /** 층마다 간판이 빼곡한 동네 근린상가 */
  shop(p) {
    const G = 1.25;
    wall(p, -1, -1.3, 2, G + 1.3, { hue: 250 });
    const floors = [
      { y: -1.22, sign: '학원', h: 210 },
      { y: -0.62, sign: '노래방', h: 300 },
      { y: -0.02, sign: '치과', h: 170 },
    ];
    floors.forEach((f, i) => {
      p.fill(box(-0.94, f.y, 1.6, 0.2, 0.02), neon(p, f.h, 55), 0.25);
      say(p, f.sign, -0.14, f.y + 0.1, 0.15, dim(p) ? '#ccc' : '#fff', { fit: 1.4 });
      windowRow(p, -0.92, f.y + 0.27, 1.56, 0.26, 3, { color: i === 1 ? neon(p, 290, 66) : lit(p), seed: i + 2, gap: 0.12 });
    });
    // 1층 가게 두 곳: 차양과 유리
    for (const [x, h, word] of [[-0.95, 25, '치킨'], [0.08, 140, '약국']]) {
      p.fill(box(x + 0.04, 0.66, 0.82, 0.55, 0.01), dim(p) ? 'hsl(40 30% 45%)' : (x < 0 ? 'hsl(38 100% 74%)' : 'hsl(160 80% 86%)'), 0.2);
      p.body((c) => { c.moveTo(x, 0.66); c.lineTo(x + 0.9, 0.66); c.lineTo(x + 0.95, 0.82); c.lineTo(x - 0.05, 0.82); c.closePath(); }, { y: 0.74, r: 0.2, h, w: 0.025 });
      p.fill(box(x + 0.02, 0.5, 0.86, 0.15, 0.01), neon(p, h, 58), 0.3);
      say(p, word, x + 0.45, 0.575, 0.12, '#fff', { fit: 0.8 });
    }
    p.fill(box(-0.07, 0.66, 0.14, 0.59, 0), p.pal.dark(250));
    // 오른쪽 세로 돌출 간판
    p.body(box(0.72, -1.25, 0.26, 1.6, 0.03), { x: 0.85, y: -0.45, r: 0.8, h: 200, w: 0.03 });
    const words = [['PC', 190], ['헬스', 50], ['카페', 25], ['미용', 330]];
    words.forEach(([w, h], i) => {
      p.fill(box(0.75, -1.2 + i * 0.39, 0.2, 0.34, 0.02), neon(p, h, 60), 0.2);
      say(p, w, 0.85, -1.03 + i * 0.39, 0.1, '#fff', { vertical: w.length > 1 && w !== 'PC', fit: 0.19 });
    });
    p.fill(box(-0.62, -1.48, 0.9, 0.18, 0.02), 'rgba(255,255,255,.85)');
    say(p, '임대문의', -0.17, -1.39, 0.11, '#c11', { fit: 0.84 });
    p.line((c) => { c.moveTo(-0.52, -1.3); c.lineTo(-0.52, -1.48); c.moveTo(0.18, -1.3); c.lineTo(0.18, -1.48); }, { w: 0.02, glow: 0 });
  },

  /** 15층 판상형 아파트. 옆벽에 큰 동 번호 */
  apartment(p) {
    const G = 1.75;
    const top = -1.72;
    const fh = (G - 0.3 - top) / 15;
    wall(p, -1.1, top, 1.62, G - top, { hue: 210 });
    wall(p, 0.52, top, 0.58, G - top, { hue: 222 });
    for (let f = 0; f < 15; f++) {
      const y = top + 0.04 + f * fh;
      windowRow(p, -1.04, y + fh * 0.18, 1.5, fh * 0.58, 4, { seed: f * 3 + 1, gap: 0.14, mullion: true });
      p.fill(box(-1.08, y + fh * 0.76, 1.58, fh * 0.1, 0), 'rgba(255,255,255,.16)');
    }
    // 옆벽: 작은 세로창과 큰 동 번호
    for (let f = 0; f < 15; f++) p.fill(box(0.95, top + 0.08 + f * fh, 0.06, fh * 0.5, 0), f % 3 ? dark : lit(p));
    say(p, '101', 0.72, top + 0.55, 0.3, dim(p) ? '#bbb' : '#f4f6ff', { vertical: true });
    // 1층 필로티와 공동현관
    p.fill(box(-1.1, G - 0.3, 1.62, 0.3, 0), p.pal.dark(210));
    for (const x of [-1.05, -0.55, -0.05, 0.42]) p.fill(box(x, G - 0.3, 0.08, 0.3, 0), p.pal.mid(210));
    p.fill(box(-0.42, G - 0.26, 0.28, 0.26, 0.01), cool(p), 0.25);
    // 옥상 장식 틀
    p.body((c) => { c.moveTo(-1.12, top); c.lineTo(-1.12, top - 0.12); c.lineTo(-0.6, top - 0.26); c.lineTo(0.1, top - 0.26); c.lineTo(0.55, top - 0.12); c.lineTo(0.55, top); c.closePath(); }, { y: top - 0.1, r: 0.3, h: 210 });
    p.line((c) => { c.moveTo(-1.05, top - 0.11); c.lineTo(0.5, top - 0.11); }, { color: neon(p, 200, 70), w: 0.025, glow: 0.3 });
  },

  /** 경찰 헬기(AS350 같은 단발 경헬기). 앞이 오른쪽 */
  heli(p, c, t) {
    tailRotor(p, -1.86, -0.52, 0.26, t);
    p.body(poly([-0.4, -0.3], [-1.75, -0.38], [-1.78, -0.26], [-0.4, 0.04]), { x: -1.1, y: -0.2, r: 0.7 });
    p.body(poly([-1.58, -0.36], [-1.8, -0.86], [-1.95, -0.86], [-1.88, -0.36], [-1.92, -0.12], [-1.74, -0.22]), { x: -1.8, y: -0.5, r: 0.4 });
    p.body(oval(-1.42, -0.3, 0.2, 0.045), { x: -1.42, y: -0.3, r: 0.2, w: 0.03 });
    // 엔진 덮개와 배기구
    p.body(box(-0.6, -0.82, 0.95, 0.3, 0.12), { x: -0.1, y: -0.7, r: 0.5, h: 172 });
    p.body(box(-0.78, -0.76, 0.22, 0.14, 0.04), { x: -0.67, y: -0.7, r: 0.15, h: 220, w: 0.03 });
    // 몸통과 큰 유리창
    p.body((x) => blobPath(x, [[1.18, 0.04], [1.05, -0.36], [0.55, -0.6], [-0.1, -0.62], [-0.62, -0.45], [-0.72, -0.05], [-0.45, 0.32], [0.3, 0.4], [0.95, 0.3]]), { r: 1 });
    p.fill((x) => blobPath(x, [[1.1, 0.04], [0.98, -0.32], [0.58, -0.52], [0.3, -0.5], [0.26, 0.02], [0.68, 0.16]]), 'rgba(180,235,255,.72)');
    p.fill(box(-0.25, -0.42, 0.42, 0.32, 0.05), 'rgba(180,235,255,.55)');
    p.line((x) => { x.moveTo(0.22, -0.48); x.lineTo(0.2, 0.3); x.moveTo(-0.3, -0.5); x.lineTo(-0.3, 0.3); }, { color: 'rgba(0,0,0,.45)', w: 0.02, glow: 0 });
    // 경찰 띠와 글씨
    p.fill((x) => { x.moveTo(-0.7, 0.04); x.lineTo(1.12, 0.1); x.lineTo(1.08, 0.2); x.lineTo(-0.6, 0.16); x.closePath(); }, neon(p, 220, 52));
    p.fill(poly([-0.42, -0.06], [-1.7, -0.3], [-1.72, -0.25], [-0.42, 0.0]), neon(p, 220, 52));
    say(p, '경찰', -0.95, -0.4, 0.13, dim(p) ? '#aaa' : '#fff', { fit: 0.4 });
    // 스키드
    p.line((x) => {
      x.moveTo(-0.55, 0.64); x.lineTo(0.85, 0.64); x.quadraticCurveTo(1.05, 0.64, 1.08, 0.52);
      x.moveTo(-0.3, 0.33); x.lineTo(-0.38, 0.64); x.moveTo(0.55, 0.33); x.lineTo(0.62, 0.64);
    }, { w: 0.05 });
    // 탐조등과 깜빡이는 충돌 방지등
    p.body(oval(0.85, 0.36, 0.09, 0.06), { x: 0.85, y: 0.36, r: 0.1, h: 220, w: 0.02, glow: 0 });
    p.dot(0.93, 0.38, 0.04, cool(p), 0.5);
    const blink = t < 0.2;
    p.dot(-0.1, 0.38, 0.05, blink ? 'hsl(355 100% 62%)' : 'hsl(355 60% 25%)', blink ? 0.8 : 0);
    p.line((x) => { x.moveTo(-0.05, -0.82); x.lineTo(-0.05, -0.97); }, { w: 0.07 });
    mainRotor(p, -0.05, -0.99, 1.88, t);
    p.dot(-0.05, -0.99, 0.06, p.pal.rim, 0.2);
  },

  /** 동네 교회: 뾰족탑 꼭대기의 빨간 네온 십자가 */
  church(p) {
    const G = 1.4;
    wall(p, -1.12, -0.2, 1.62, G + 0.2, { hue: 38 });
    p.body(poly([-1.24, -0.14], [-0.31, -0.84], [0.62, -0.14]), { y: -0.5, r: 0.7, h: 15 });
    p.fill(circle(-0.31, -0.4, 0.14), dim(p) ? 'hsl(280 25% 40%)' : 'hsl(280 80% 62%)', 0.2);
    p.line((c) => { for (let i = 0; i < 4; i++) { const a = i * PI / 4; c.moveTo(-0.31 - cos(a) * 0.14, -0.4 - sin(a) * 0.14); c.lineTo(-0.31 + cos(a) * 0.14, -0.4 + sin(a) * 0.14); } }, { color: 'rgba(0,0,0,.5)', w: 0.018, glow: 0 });
    for (const [x, y] of [[-0.85, 0.02], [-0.31, 0.02], [0.23, 0.02], [-0.85, 0.72], [0.23, 0.72]]) stained(p, x, y, 0.24, 0.48);
    // 아치 문과 계단
    p.body(lancet(-0.31, 0.78, 0.4, 0.58), { x: -0.31, y: 1.1, r: 0.4, h: 25, w: 0.03 });
    p.line((c) => { c.moveTo(-0.31, 0.86); c.lineTo(-0.31, 1.36); }, { color: 'rgba(0,0,0,.5)', w: 0.02, glow: 0 });
    p.dot(-0.31, 0.68, 0.04, lit(p), 0.4);
    for (let i = 0; i < 3; i++) p.fill(box(-0.62 + i * 0.05, G - 0.05 - i * 0.04, 0.62 - i * 0.1, 0.05, 0.005), p.pal.light(38));
    // 종탑
    wall(p, 0.5, -1.22, 0.58, G + 1.22, { hue: 30 });
    p.fill(lancet(0.79, -1.08, 0.3, 0.34), p.pal.dark(30));
    p.line((c) => { for (let i = 0; i < 4; i++) { c.moveTo(0.66, -0.94 + i * 0.07); c.lineTo(0.92, -0.98 + i * 0.07); } }, { w: 0.02, glow: 0.05 });
    p.fill(box(0.62, -0.62, 0.34, 0.9, 0.03), 'rgba(10,10,20,.75)');
    say(p, '교회', 0.79, -0.17, 0.26, dim(p) ? '#ddd' : '#fff6f6', { vertical: true, glow: 0.25 });
    for (const y of [0.5, 0.92]) p.fill(lancet(0.79, y, 0.18, 0.3), lit(p), 0.1);
    p.body(poly([0.42, -1.2], [0.79, -1.74], [1.16, -1.2]), { x: 0.79, y: -1.4, r: 0.4, h: 15 });
    // 네온 십자가
    p.line((c) => { c.moveTo(0.79, -1.74); c.lineTo(0.79, -1.82); }, { w: 0.03, glow: 0 });
    tube(p, (c) => { c.moveTo(0.79, -2.3); c.lineTo(0.79, -1.84); c.moveTo(0.6, -2.12); c.lineTo(0.98, -2.12); }, 356, 0.075);
  },

  /** 동네 편의점: 1층 유리 매장, 띠 간판, 밖에 파라솔 탁자 */
  store(p) {
    const G = 0.9;
    wall(p, -1.3, -1.12, 2.6, G + 1.12, { hue: 215 });
    windowRow(p, -1.2, -0.98, 2.4, 0.4, 4, { seed: 4, gap: 0.16 });
    p.fill(box(-1.3, -0.5, 2.6, 0.07, 0), 'rgba(255,255,255,.12)');
    // 띠 간판: 흰 바탕에 색 줄
    p.fill(box(-1.28, -0.36, 2.56, 0.34, 0.02), dim(p) ? 'hsl(150 10% 55%)' : 'hsl(150 30% 94%)', 0.35);
    p.fill(box(-1.28, -0.36, 2.56, 0.07, 0), neon(p, 150, 45));
    p.fill(box(-1.28, -0.08, 2.56, 0.06, 0), neon(p, 200, 52));
    p.fill(box(-1.18, -0.28, 0.4, 0.2, 0.02), neon(p, 30, 58));
    say(p, '24', -0.98, -0.18, 0.14, '#fff', { fit: 0.36 });
    say(p, '편의점', 0.15, -0.18, 0.2, dim(p) ? '#244' : 'hsl(160 70% 22%)', { fit: 1.6 });
    // 유리 매장: 형광등 아래 진열대
    p.fill(box(-1.25, 0.02, 2.5, G - 0.02, 0), p.pal.dark(215));
    p.fill(box(-1.2, 0.06, 2.0, G - 0.1, 0.01), dim(p) ? 'hsl(190 15% 45%)' : 'hsl(190 60% 90%)', 0.25);
    for (let row = 0; row < 3; row++) {
      const y = 0.22 + row * 0.2;
      p.c.fillStyle = 'rgba(40,60,80,.55)';
      p.c.fillRect(-1.16, y + 0.1, 1.92, 0.025);
      for (let i = 0; i < 22; i++) {
        p.c.fillStyle = `hsl(${(i * 47 + row * 90) % 360} ${dim(p) ? 25 : 75}% ${48 + (i % 3) * 8}%)`;
        p.c.fillRect(-1.14 + i * 0.087, y + 0.01 + (i % 2) * 0.02, 0.06, 0.09 - (i % 2) * 0.02);
      }
    }
    p.line((c) => { for (const x of [-0.6, 0, 0.8]) { c.moveTo(x, 0.06); c.lineTo(x, G); } }, { color: p.pal.mid(215), w: 0.04, glow: 0 });
    p.fill(box(0.82, 0.08, 0.36, G - 0.08, 0.01), 'rgba(200,240,255,.35)');
    p.line((c) => { c.moveTo(0.88, 0.4); c.lineTo(0.88, 0.62); }, { color: '#dde', w: 0.025, glow: 0 });
    p.fill(box(-0.5, 0.12, 0.22, 0.16, 0.01), neon(p, 0, 62));
    p.fill(box(0.3, 0.12, 0.22, 0.16, 0.01), neon(p, 50, 62));
    // 밖: 아이스크림 냉동고, 파라솔 탁자
    p.body(box(-1.42, 0.55, 0.5, 0.35, 0.03), { x: -1.17, y: 0.7, r: 0.3, h: 205, w: 0.03 });
    p.fill(box(-1.38, 0.58, 0.42, 0.08, 0.01), cool(p), 0.2);
    p.line((c) => { c.moveTo(1.2, G); c.lineTo(1.2, 0.2); }, { w: 0.03, glow: 0 });
    p.body((c) => { c.moveTo(0.68, 0.36); c.quadraticCurveTo(0.85, 0.1, 1.2, 0.08); c.quadraticCurveTo(1.55, 0.1, 1.72, 0.36); c.closePath(); }, { x: 1.2, y: 0.25, r: 0.5, h: 150, w: 0.03 });
    p.fill(box(0.98, 0.62, 0.44, 0.05, 0.01), p.pal.light(0));
    p.line((c) => { c.moveTo(1.02, 0.66); c.lineTo(1.0, G); c.moveTo(1.38, 0.66); c.lineTo(1.4, G); c.moveTo(1.55, 0.6); c.lineTo(1.55, G); c.lineTo(1.55, 0.72); c.lineTo(1.7, 0.72); c.lineTo(1.7, G); }, { color: p.pal.light(0), w: 0.03, glow: 0 });
  },

  /** 119안전센터: 차고 셔터 셋(하나는 열려 소방차가 보인다)과 훈련탑 */
  firestation(p) {
    const G = 1;
    wall(p, -1.4, -0.82, 2.3, G + 0.82, { hue: 8 });
    windowRow(p, -1.32, -0.66, 2.14, 0.34, 5, { seed: 2, gap: 0.2, mullion: true });
    p.fill(box(-1.36, -0.2, 2.22, 0.24, 0.02), dim(p) ? 'hsl(0 5% 60%)' : 'hsl(0 0% 96%)', 0.25);
    say(p, '119안전센터', -0.25, -0.08, 0.17, dim(p) ? '#733' : 'hsl(358 85% 45%)', { fit: 2 });
    p.fill(box(-1.4, 0.06, 2.3, 0.05, 0), neon(p, 0, 55), 0.2);
    const bays = [-1.3, -0.56, 0.18];
    bays.forEach((x, i) => {
      p.fill(box(x, 0.18, 0.64, G - 0.18, 0.01), p.pal.dark(0));
      if (i === 1) return truck(p, x + 0.32, G);
      p.fill(box(x + 0.03, 0.2, 0.58, G - 0.2, 0), neon(p, 2, 46));
      p.line((c) => { for (let y = 0.26; y < G; y += 0.07) { c.moveTo(x + 0.04, y); c.lineTo(x + 0.6, y); } }, { color: 'rgba(0,0,0,.3)', w: 0.012, glow: 0 });
      p.fill(box(x + 0.22, 0.36, 0.2, 0.1, 0.01), 'rgba(255,255,255,.4)');
    });
    // 훈련탑
    wall(p, 0.9, -1.82, 0.52, G + 1.82, { hue: 4 });
    p.fill(box(0.96, -1.66, 0.4, 0.98, 0.02), dim(p) ? '#999' : '#f6f2f2');
    say(p, '119', 1.16, -1.17, 0.3, dim(p) ? '#733' : 'hsl(358 90% 48%)', { vertical: true, glow: 0.1 });
    for (let i = 0; i < 4; i++) p.fill(box(1.06, -0.5 + i * 0.36, 0.2, 0.2, 0.01), i % 2 ? dark : lit(p), 0.1);
    p.body(box(0.86, -1.94, 0.6, 0.12, 0.02), { x: 1.16, y: -1.88, r: 0.3, h: 8 });
    p.dot(1.16, -2.02, 0.07, neon(p, 0, 62), 0.7);
  },

  /** 초등학교: 가운데 시계탑, 4층 교실 창, 국기 게양대와 운동장 펜스 */
  school(p) {
    const G = 1;
    wall(p, -1.75, -0.86, 3.5, G + 0.86, { hue: 32 });
    for (let f = 0; f < 4; f++) {
      const y = -0.74 + f * 0.43;
      windowRow(p, -1.68, y, 1.3, 0.27, 5, { seed: f + 1, gap: 0.12, mullion: true, color: f % 2 ? lit(p) : cool(p) });
      windowRow(p, 0.38, y, 1.3, 0.27, 5, { seed: f + 4, gap: 0.12, mullion: true, color: f % 2 ? cool(p) : lit(p) });
      p.fill(box(-1.74, y + 0.33, 3.48, 0.04, 0), 'rgba(255,255,255,.18)');
    }
    // 가운데 계단실과 시계
    wall(p, -0.34, -1.5, 0.68, G + 1.5, { hue: 26 });
    p.fill(circle(0, -1.18, 0.19), dim(p) ? '#aaa' : '#fbfaf2', 0.3);
    p.line((c) => { c.moveTo(0, -1.18); c.lineTo(0, -1.32); c.moveTo(0, -1.18); c.lineTo(0.1, -1.13); }, { color: '#222', w: 0.025, glow: 0 });
    p.line(circle(0, -1.18, 0.19), { w: 0.03, glow: 0.1 });
    p.fill(box(-0.3, -0.92, 0.6, 0.14, 0.01), dim(p) ? '#555' : 'hsl(150 40% 28%)');
    say(p, '초등학교', 0, -0.85, 0.1, '#fff', { fit: 0.56 });
    windowRow(p, -0.12, -0.7, 0.24, 1.2, 1, { color: lit(p), gap: 0 });
    p.line((c) => { for (let i = 1; i < 6; i++) { c.moveTo(-0.12, -0.7 + i * 0.2); c.lineTo(0.12, -0.7 + i * 0.2); } }, { color: 'rgba(0,0,0,.4)', w: 0.015, glow: 0 });
    p.body(box(-0.44, 0.58, 0.88, 0.07, 0.02), { y: 0.6, r: 0.3, h: 26, w: 0.03 });
    p.fill(box(-0.26, 0.65, 0.52, G - 0.65, 0.01), cool(p), 0.25);
    // 국기 게양대
    for (const [x, h] of [[-1.58, 0], [-1.4, 1], [-1.22, 2]]) {
      p.line((c) => { c.moveTo(x, G); c.lineTo(x, -0.2 + h * 0.06); }, { color: '#cfd6e0', w: 0.02, glow: 0 });
      p.fill(box(x, -0.2 + h * 0.06, 0.16, 0.11, 0), dim(p) ? '#bbb' : '#f7f7f7');
      if (h === 0) { p.dot(x + 0.08, -0.145, 0.03, 'hsl(355 90% 50%)', 0); p.dot(x + 0.08, -0.13, 0.02, 'hsl(220 90% 45%)', 0); }
    }
    // 운동장 펜스
    p.line((c) => {
      c.moveTo(-1.85, 0.66); c.lineTo(1.85, 0.66); c.moveTo(-1.85, 0.97); c.lineTo(1.85, 0.97);
      for (let x = -1.85; x <= 1.86; x += 0.37) { c.moveTo(x, 0.62); c.lineTo(x, G); }
    }, { color: neon(p, 120, 45), w: 0.03, glow: 0.1 });
    p.line((c) => { for (let x = -1.85; x < 1.85; x += 0.09) { c.moveTo(x, 0.66); c.lineTo(x + 0.09, 0.97); c.moveTo(x + 0.09, 0.66); c.lineTo(x, 0.97); } }, { color: 'hsl(120 40% 40% / .35)', w: 0.01, glow: 0 });
  },

  /** 종합병원: 옥상 빨간 십자 간판, 띠 창, 1층 응급실 */
  hospital(p) {
    const G = 1.5;
    wall(p, -0.9, -1.6, 1.62, G + 1.6, { hue: 195 });
    for (let f = 0; f < 9; f++) {
      const y = -1.38 + f * 0.27;
      p.fill(box(-0.84, y, 1.5, 0.15, 0.01), (f * 5) % 4 === 1 ? dark : cool(p), 0.08);
      p.line((c) => { for (let i = 1; i < 6; i++) { c.moveTo(-0.84 + i * 0.25, y); c.lineTo(-0.84 + i * 0.25, y + 0.15); } }, { color: 'rgba(0,0,0,.35)', w: 0.012, glow: 0 });
    }
    // 옥상 간판틀: 흰 원 안의 빨간 십자와 병원 글씨
    p.line((c) => { c.moveTo(-0.6, -1.6); c.lineTo(-0.6, -1.72); c.moveTo(0.4, -1.6); c.lineTo(0.4, -1.72); }, { w: 0.025, glow: 0 });
    p.fill(box(-0.78, -2.06, 1.36, 0.36, 0.03), 'rgba(8,12,20,.85)');
    p.fill(circle(-0.56, -1.88, 0.15), dim(p) ? '#bbb' : '#fff', 0.3);
    const cross = (c) => { c.rect(-0.6, -1.99, 0.08, 0.22); c.rect(-0.67, -1.92, 0.22, 0.08); };
    p.fill(cross, dim(p) ? '#844' : 'hsl(358 92% 52%)', 0.2);
    say(p, '병원', 0.08, -1.88, 0.24, dim(p) ? '#ccc' : '#f2fbff', { glow: 0.2, fit: 0.8 });
    // 응급실 별관
    wall(p, 0.72, 0.62, 0.42, G - 0.62, { hue: 200 });
    p.fill(box(0.74, 0.68, 0.38, 0.17, 0.02), 'rgba(10,5,8,.85)');
    say(p, '응급실', 0.93, 0.765, 0.11, neon(p, 358, 62), { glow: 0.35, fit: 0.36 });
    p.fill(box(0.78, 0.98, 0.3, G - 0.98, 0.01), cool(p), 0.25);
    p.body(box(0.66, 0.9, 0.52, 0.05, 0.01), { y: 0.92, r: 0.3, w: 0.02 });
    // 정문 차양과 유리문
    p.body(box(-0.82, 1.06, 1.0, 0.07, 0.02), { y: 1.08, r: 0.4, w: 0.03 });
    p.fill(box(-0.74, 1.13, 0.84, G - 1.13, 0.01), lit(p), 0.2);
    p.line((c) => { for (const x of [-0.53, -0.32, -0.11]) { c.moveTo(x, 1.13); c.lineTo(x, G); } }, { color: 'rgba(0,0,0,.4)', w: 0.015, glow: 0 });
  },

  /** 대형마트: 큰 간판, 옥상 주차장, 경사로, 입구 앞 카트 */
  mart(p) {
    const G = 0.9;
    wall(p, -1.95, -0.95, 3.3, G + 0.95, { hue: 95 });
    p.line((c) => { for (let x = -1.8; x < 1.35; x += 0.3) { c.moveTo(x, -0.25); c.lineTo(x, 0.4); } }, { color: 'rgba(0,0,0,.2)', w: 0.015, glow: 0 });
    // 옥상 주차장의 차와 난간
    p.line((c) => { c.moveTo(-1.95, -1.08); c.lineTo(1.35, -1.08); for (let x = -1.9; x < 1.35; x += 0.22) { c.moveTo(x, -0.95); c.lineTo(x, -1.08); } }, { w: 0.02, glow: 0.04 });
    [[-1.45, 350], [-0.9, 210], [-0.1, 48], [0.75, 0]].forEach(([x, h]) => miniCar(p, x, -0.96, 0.42, h));
    // 간판
    p.fill(box(-1.6, -0.8, 2.5, 0.44, 0.04), dim(p) ? 'hsl(90 8% 58%)' : 'hsl(80 40% 95%)', 0.3);
    p.fill(box(-1.6, -0.42, 2.5, 0.06, 0), neon(p, 100, 42));
    p.fill(circle(-1.3, -0.6, 0.16), dim(p) ? '#bb9' : 'hsl(48 100% 55%)', 0.15);
    p.fill(circle(-1.3, -0.6, 0.07), neon(p, 100, 40));
    say(p, '마트', -0.25, -0.6, 0.3, dim(p) ? '#465' : 'hsl(105 75% 28%)');
    p.fill(box(0.4, -0.72, 0.38, 0.28, 0.03), neon(p, 0, 58));
    say(p, '할인', 0.59, -0.58, 0.14, '#fff', { fit: 0.34 });
    // 입구 유리 차양
    p.fill(box(-0.6, 0.38, 1.1, G - 0.38, 0.01), lit(p), 0.25);
    p.line((c) => { for (const x of [-0.32, -0.05, 0.22]) { c.moveTo(x, 0.4); c.lineTo(x, G); } }, { color: 'rgba(0,0,0,.4)', w: 0.015, glow: 0 });
    p.body(box(-0.75, 0.3, 1.4, 0.08, 0.02), { y: 0.33, r: 0.4, h: 200, w: 0.03 });
    // 카트 줄
    for (let i = 0; i < 4; i++) cart(p, -1.75 + i * 0.16, G);
    // 오른쪽 주차 경사로와 P 표지
    wall(p, 1.35, -0.95, 0.6, G + 0.95, { hue: 210 });
    p.line((c) => { c.moveTo(1.38, G - 0.05); c.lineTo(1.92, 0.4); c.moveTo(1.38, 0.35); c.lineTo(1.92, -0.15); c.moveTo(1.38, -0.2); c.lineTo(1.92, -0.7); }, { w: 0.04, glow: 0.1 });
    p.fill(box(1.5, -1.38, 0.3, 0.3, 0.04), neon(p, 215, 52), 0.3);
    say(p, 'P', 1.65, -1.23, 0.24, '#fff');
    p.line((c) => { c.moveTo(1.65, -1.08); c.lineTo(1.65, -0.95); }, { w: 0.03, glow: 0 });
  },

  /** 백화점: 창 없는 큰 벽(미디어 파사드), 세로 현수막, 쇼윈도와 회전문 */
  dept(p) {
    const G = 1.4;
    wall(p, -1.38, -1.45, 2.76, G + 1.45, { hue: 330 });
    // 마름모 격자와 빛 점
    p.c.save();
    p.c.beginPath(); p.c.rect(-1.3, -0.9, 2.6, 1.6); p.c.clip();
    p.line((c) => { for (let k = -3; k <= 3; k += 0.26) { c.moveTo(k, -0.9); c.lineTo(k + 1.6, 0.7); c.moveTo(k, -0.9); c.lineTo(k - 1.6, 0.7); } }, { color: neon(p, 330, 40), w: 0.012, glow: 0 });
    for (let i = 0; i < 11; i++) {
      for (let j = 0; j < 13; j++) {
        const x = -1.3 + i * 0.26 + (j % 2) * 0.13;
        const y = -0.9 + j * 0.13;
        const wave = sin(i * 0.7 + j * 0.45) * 0.5 + 0.5;
        p.c.fillStyle = dim(p) ? `rgba(200,180,190,${0.1 + wave * 0.2})` : `hsl(${40 + wave * 290} 90% ${55 + wave * 20}% / ${0.25 + wave * 0.6})`;
        p.c.fillRect(x - 0.02, y - 0.02, 0.04, 0.04);
      }
    }
    p.c.restore();
    // 이름 간판
    p.fill(box(-1.3, -1.36, 2.6, 0.38, 0.02), 'rgba(10,4,10,.7)');
    say(p, '백화점', 0, -1.17, 0.3, dim(p) ? '#cbb' : 'hsl(42 90% 75%)', { glow: 0.3 });
    // 세로 현수막
    for (const [x, h] of [[-1.12, 330], [0.88, 200]]) {
      p.fill(box(x, -0.82, 0.24, 1.3, 0.01), neon(p, h, 52), 0.25);
      say(p, '세일', x + 0.12, -0.17, 0.16, '#fff', { vertical: true });
    }
    // 1층: 쇼윈도 두 칸, 가운데 회전문과 차양
    p.fill(box(-1.38, 0.72, 2.76, 0.06, 0), neon(p, 42, 66), 0.3);
    for (const x of [-1.28, 0.42]) {
      p.fill(box(x, 0.84, 0.86, G - 0.9, 0.01), lit(p), 0.2);
      for (let i = 0; i < 3; i++) mannequin(p, x + 0.18 + i * 0.25, G - 0.06, i);
    }
    p.body(box(-0.48, 0.8, 0.96, 0.08, 0.02), { y: 0.84, r: 0.4, w: 0.03 });
    p.fill(box(-0.36, 0.9, 0.72, G - 0.9, 0.01), cool(p), 0.25);
    p.fill(oval(0, G - 0.24, 0.2, 0.24), 'rgba(0,0,0,.25)');
    p.line((c) => { c.moveTo(0, 0.92); c.lineTo(0, G); c.moveTo(-0.2, 1.16); c.lineTo(0.2, 1.16); }, { color: 'rgba(0,0,0,.45)', w: 0.015, glow: 0 });
    p.body(box(-1, -1.6, 2, 0.16, 0.03), { y: -1.52, r: 0.3 });
  },

  /** 호텔: 좁고 높은 탑, 꼭대기 HOTEL 간판, 현관 차양과 깃발 */
  hotel(p) {
    const G = 2;
    wall(p, -0.72, -2.14, 1.44, G + 2.14, { hue: 270 });
    for (let f = 0; f < 15; f++) windowRow(p, -0.64, -1.7 + f * 0.2, 1.28, 0.12, 5, { seed: f * 2 + 3, gap: 0.18 });
    p.line((c) => { for (const x of [-0.39, -0.13, 0.13, 0.39]) { c.moveTo(x, -1.74); c.lineTo(x, 1.32); } }, { color: 'rgba(255,255,255,.12)', w: 0.02, glow: 0 });
    // 꼭대기 간판과 항공 장애등
    p.body(box(-0.56, -2.42, 1.12, 0.3, 0.03), { y: -2.27, r: 0.3 });
    say(p, 'HOTEL', 0, -1.92, 0.22, dim(p) ? '#ccb' : 'hsl(45 100% 80%)', { glow: 0.35, fit: 1.2 });
    p.line((c) => { for (let i = 0; i < 5; i++) { const x = -0.32 + i * 0.16; c.moveTo(x, -1.8); c.lineTo(x, -1.8); } }, { color: lit(p), w: 0.05, glow: 0.3 });
    p.dot(0, -2.47, 0.05, neon(p, 0, 60), 0.5);
    // 2층 포디움과 현관
    wall(p, -1, 1.32, 2, G - 1.32, { hue: 275 });
    p.fill(box(-0.94, 1.38, 1.88, 0.16, 0.01), lit(p), 0.15);
    p.body(box(-0.98, 1.58, 1.96, 0.08, 0.02), { y: 1.6, r: 0.5, w: 0.03 });
    for (let i = 0; i < 9; i++) p.dot(-0.88 + i * 0.22, 1.7, 0.025, WARM, 0.4);
    p.fill(box(-0.4, 1.72, 0.8, G - 1.72, 0.01), lit(p), 0.25);
    for (const [x, h] of [[-0.88, 0], [-0.72, 215], [0.72, 48]]) {
      p.line((c) => { c.moveTo(x, G); c.lineTo(x, 1.72); }, { color: '#cfd6e0', w: 0.018, glow: 0 });
      p.fill(box(x, 1.73, 0.12, 0.08, 0), neon(p, h, 56));
    }
  },
};

function truck(p, x, y) {
  p.body(box(x - 0.27, y - 0.66, 0.54, 0.6, 0.06), { x, y: y - 0.36, r: 0.4, h: 0 });
  p.fill(box(x - 0.22, y - 0.6, 0.44, 0.2, 0.03), 'rgba(190,235,255,.7)');
  p.fill(box(x - 0.24, y - 0.34, 0.48, 0.12, 0.01), '#eee');
  say(p, '119', x, y - 0.28, 0.09, 'hsl(358 85% 45%)');
  p.dot(x - 0.18, y - 0.14, 0.04, '#fff6cf', 0.4); p.dot(x + 0.18, y - 0.14, 0.04, '#fff6cf', 0.4);
  p.fill(box(x - 0.15, y - 0.72, 0.3, 0.06, 0.02), 'hsl(355 100% 62%)', 0.4);
  p.fill(box(x - 0.26, y - 0.08, 0.1, 0.08, 0), '#0b0e16'); p.fill(box(x + 0.16, y - 0.08, 0.1, 0.08, 0), '#0b0e16');
}

function cart(p, x, y) {
  p.line((c) => {
    c.moveTo(x - 0.1, y - 0.3); c.lineTo(x + 0.12, y - 0.3); c.lineTo(x + 0.08, y - 0.12); c.lineTo(x - 0.08, y - 0.12); c.closePath();
    c.moveTo(x - 0.1, y - 0.3); c.lineTo(x - 0.15, y - 0.38);
    c.moveTo(x - 0.06, y - 0.12); c.lineTo(x - 0.06, y - 0.03); c.moveTo(x + 0.07, y - 0.12); c.lineTo(x + 0.07, y - 0.03);
  }, { color: p.pal.light(210), w: 0.015, glow: 0.05 });
  p.dot(x - 0.06, y - 0.02, 0.02, '#111', 0); p.dot(x + 0.07, y - 0.02, 0.02, '#111', 0);
}

function mannequin(p, x, y, i) {
  const col = 'rgba(30,20,30,.75)';
  p.fill(circle(x, y - 0.44, 0.04), col);
  p.fill(poly([x - 0.05, y - 0.39], [x + 0.05, y - 0.39], [x + 0.09 + (i % 2) * 0.03, y - 0.14], [x - 0.09 - (i % 2) * 0.03, y - 0.14]), col);
  p.line((c) => { c.moveTo(x - 0.03, y - 0.14); c.lineTo(x - 0.03, y); c.moveTo(x + 0.03, y - 0.14); c.lineTo(x + 0.03, y); }, { color: col, w: 0.02, glow: 0 });
}
