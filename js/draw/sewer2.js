/** 하수구 물 생물(미꾸라지, 장구벌레 떼, 황소개구리, 뉴트리아, 가물치) */
import { TAU, lerp } from '../util.js';
import { blobPath, curvePath, ribbon, oval, poly, circle } from './pen.js';

const { sin, cos, hypot, atan2, max, min, abs, PI } = Math;
const wave = (t, k = 0) => sin(TAU * (t + k));
const open = (pts) => (x) => curvePath(x, pts);
const ivory = (p) => p.pal.accent(48, 90);
const withAlpha = (c, a, draw) => { const k = c.globalAlpha; c.globalAlpha = k * a; draw(); c.globalAlpha = k; };
/** 같은 번호면 언제나 같은 0~1 값: 얼룩 자리를 고정한다 */
const noise = (i) => { const v = sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };
const seg = (a, b) => (x) => { x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); };

/** 테두리가 빛나는 팔다리. w 를 배열로 주면 마디마다 굵기가 달라진다 */
function limb(p, pts, w, h = p.hue, tone = 'mid') {
  const ws = Array.isArray(w) ? w : pts.slice(1).map(() => w);
  const part = (i) => seg(pts[i], pts[i + 1]);
  ws.forEach((wi, i) => p.line(part(i), { w: wi + 0.07, color: tone === 'dark' ? p.pal.mid(h) : p.pal.rim, glow: 0.05 }));
  ws.forEach((wi, i) => p.line(part(i), { w: wi, color: p.pal[tone](h), glow: 0 }));
}

/** 점들을 지나는 매끈한 곡선 위의 점 (Catmull-Rom) */
function smooth(pts, per = 5) {
  const out = [];
  const at = (i) => pts[max(0, min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < per; k++) {
      const s = k / per;
      const f = (j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * s + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * s * s + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * s ** 3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** 머리(u=0)에서 꼬리(u=1)로 흐르는 물결 가운데 줄 */
function spine(t, n, x0, x1, amp, freq, env = (u) => u) {
  return Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1);
    return [x0 + (x1 - x0) * u, sin(TAU * t - u * freq) * amp * env(u)];
  });
}

/** 머리→꼬리 순서의 가운데 줄을 따라 위(up)·아래(down) 굵기가 다른 윤곽 */
function band(pts, up, down = up) {
  const top = [];
  const bot = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[max(0, i - 1)];
    const b = pts[min(n - 1, i + 1)];
    const len = hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len;
    const ny = (b[0] - a[0]) / len;
    const u = i / (n - 1);
    top.push([pts[i][0] + nx * up(u), pts[i][1] + ny * up(u)]);
    bot.push([pts[i][0] - nx * down(u), pts[i][1] - ny * down(u)]);
  }
  return { top, bot, outline: [...top, ...[...bot].reverse()] };
}

/** 몸 가운데 줄(f=0)과 윤곽(f=1) 사이의 줄 */
const between = (side, pts, f) => side.map(([x, y], i) => [pts[i][0] + (x - pts[i][0]) * f, pts[i][1] + (y - pts[i][1]) * f]);

/** 꼬리 끝에서 부채처럼 퍼지는 둥근 꼬리지느러미. root 는 꼬리 뿌리 굵기 */
function roundTail(p, pts, len, wid, h, rays = 5, root = 0.1) {
  const [tx, ty] = pts[pts.length - 1];
  const [px, py] = pts[pts.length - 3];
  const a = atan2(ty - py, tx - px);
  const at = (l, s) => [tx + cos(a) * l - sin(a) * s, ty + sin(a) * l + cos(a) * s];
  const shape = [at(-0.08, -root), at(len * 0.45, -wid), at(len * 0.85, -wid * 0.8), at(len * 1.05, 0), at(len * 0.85, wid * 0.8), at(len * 0.45, wid), at(-0.08, root)];
  p.body((x) => blobPath(x, shape), { x: tx, y: ty, r: len, h, w: 0.035 });
  for (let i = 0; i < rays; i++) {
    const s = (i / (rays - 1)) * 2 - 1;
    p.line(seg(at(0, s * root * 0.6), at(len * (0.95 - abs(s) * 0.15), s * wid * 0.85)), { w: 0.014, glow: 0, color: p.pal.dark(h) });
  }
}

/** 개구리 뒷다리 하나: e=0 접힘, e=1 뒤로 쭉 뻗음 */
function frogLeg(p, hip, e, tone) {
  const h = p.hue;
  const folded = [0.75, PI + 0.3, PI - 0.18, PI - 0.05];
  const kicked = [PI - 0.2, PI - 0.17, PI - 0.14, PI - 0.1];
  const lens = [0.55, 0.55, 0.27, 0.36];
  const pts = [hip];
  lens.forEach((len, i) => {
    const a = lerp(folded[i], kicked[i], e);
    const [x0, y0] = pts[pts.length - 1];
    pts.push([x0 + cos(a) * len, y0 + sin(a) * len]);
  });
  const [, knee, ankle, heel, tip] = pts;
  limb(p, [hip, knee, ankle, heel], [0.3, 0.17, 0.1], h, tone);
  // 물갈퀴 발: 찰 때 발가락이 부채처럼 펴진다
  const fa = atan2(tip[1] - heel[1], tip[0] - heel[0]);
  const spread = 0.12 + e * 0.32;
  const toes = [-1, -0.5, 0, 0.5, 1].map((k, i) => {
    const len = 0.36 * (0.75 + noise(i + 3) * 0.3);
    return [heel[0] + cos(fa + k * spread) * len, heel[1] + sin(fa + k * spread) * len];
  });
  withAlpha(p.c, 0.8, () => p.body(poly(heel, ...toes), { x: heel[0], y: heel[1], r: 0.35, h: h - 10, w: 0.03, rim: tone === 'dark' ? p.pal.mid(h) : p.pal.rim }));
  toes.forEach((q) => p.line(seg(heel, q), { w: 0.035, glow: 0, color: p.pal[tone === 'dark' ? 'mid' : 'light'](h) }));
  // 넓적다리 가로 줄무늬
  if (tone !== 'dark') {
    for (const f of [0.35, 0.65]) {
      const mx = hip[0] + (knee[0] - hip[0]) * f;
      const my = hip[1] + (knee[1] - hip[1]) * f;
      const na = atan2(knee[1] - hip[1], knee[0] - hip[0]) + PI / 2;
      p.line(seg([mx + cos(na) * 0.12, my + sin(na) * 0.12], [mx - cos(na) * 0.12, my - sin(na) * 0.12]), { w: 0.035, glow: 0, color: p.pal.dark(h) });
    }
  }
}

/** 뉴트리아 뒷발 하나: 몸 아래에서 앞뒤로 젓는다 */
function nutriaFoot(p, t, k, tone, dx) {
  const h = p.hue;
  const a = wave(t, k);
  const hip = [-0.62 + dx, 0.22];
  const ft = [-0.72 + dx + a * 0.42, 0.72 - max(0, -a) * 0.1];
  const kn = [(hip[0] + ft[0]) / 2 + 0.18, (hip[1] + ft[1]) / 2 + 0.05];
  limb(p, [hip, kn, ft], [0.26, 0.13], h, tone);
  // 미는 동안(a 가 줄 때) 물갈퀴가 펴진다
  const fan = 0.1 + max(0, cos(TAU * (t + k))) * 0.22;
  const toes = [-1, -0.33, 0.33, 1].map((s) => [ft[0] - 0.36 * cos(s * fan), ft[1] + 0.06 + 0.36 * sin(s * fan) * 0.8]);
  const rim = tone === 'dark' ? p.pal.mid(h) : p.pal.rim;
  withAlpha(p.c, 0.85, () => p.body(poly(ft, ...toes), { x: ft[0], y: ft[1], r: 0.3, h: 15, w: 0.03, rim }));
  toes.forEach((q) => p.line(seg(ft, q), { w: 0.03, glow: 0, color: p.pal.dark(15) }));
}

export const sewerArt2 = {
  /** 미꾸라지: 가늘고 긴 원통형 몸, 얼룩덜룩한 갈색 무늬, 입가의 수염, 꼬리 뿌리의 검은 점, 둥근 꼬리지느러미 */
  loach(p, c, t) {
    const h = p.hue;
    const pts = smooth(spine(t, 12, 2.05, -1.72, 0.3, 6.8, (u) => 0.2 + u * 0.8), 3);
    const n = pts.length;
    const up = (u) => (u < 0.12 ? 0.12 + (u / 0.12) ** 0.7 * 0.15 : 0.27 - max(0, u - 0.5) * 0.18);
    const down = (u) => (u < 0.12 ? 0.13 + (u / 0.12) ** 0.7 * 0.16 : 0.29 - max(0, u - 0.45) * 0.22);
    const at = (u) => pts[Math.round(u * (n - 1))];
    roundTail(p, pts, 0.4, 0.24, h - 8, 5, 0.12);
    // 등지느러미와 배지느러미: 몸 한가운데 작고 둥글다
    const fw = wave(t, 0.2) * 0.04;
    const di = Math.round(0.5 * (n - 1));
    const [dx0, dy0] = pts[di];
    const dTop = dy0 - up(0.5);
    p.body((x) => blobPath(x, [[dx0 + 0.18, dTop + 0.04], [dx0 + 0.02, dTop - 0.24 + fw], [dx0 - 0.24, dTop - 0.2 + fw], [dx0 - 0.3, dTop + 0.04]]), { x: dx0, y: dTop, r: 0.25, h: h - 8, w: 0.03 });
    const [vx, vy0] = at(0.52);
    const vBot = vy0 + down(0.52);
    p.body((x) => blobPath(x, [[vx + 0.12, vBot - 0.03], [vx - 0.06, vBot + 0.16 - fw], [vx - 0.22, vBot + 0.12 - fw], [vx - 0.2, vBot - 0.03]]), { x: vx, y: vBot, r: 0.2, h: h - 8, w: 0.03 });
    const body = band(pts, up, down);
    p.body((x) => blobPath(x, body.outline), { x: 0.6, y: -0.2, r: 1.9 });
    // 밝은 배와 얼룩무늬
    withAlpha(c, 0.45, () => p.line(open(between(body.bot, pts, 0.62).slice(2, -5)), { w: 0.1, glow: 0, color: p.pal.accent(h + 5, 78) }));
    for (let i = 0; i < 34; i++) {
      const k = 3 + Math.floor(noise(i) * (n - 6));
      const u = k / (n - 1);
      const [x0, y0] = pts[k];
      const off = (noise(i + 40) * 1.5 - 0.9) * up(u);
      withAlpha(c, 0.55, () => p.fill(circle(x0 + noise(i + 80) * 0.08, y0 + off, 0.03 + noise(i + 9) * 0.04), p.pal.dark(h)));
    }
    c.setLineDash([0.05, 0.06]);
    p.line(open(pts.slice(5, -3)), { w: 0.03, glow: 0, color: p.pal.dark(h) });
    c.setLineDash([]);
    const [bx, by] = pts[n - 2];
    p.dot(bx + 0.04, by - 0.07, 0.065, p.pal.dark(h - 10), 0);
    // 가슴지느러미
    const [gx, gy] = at(0.1);
    p.body((x) => blobPath(x, [[gx + 0.02, gy + 0.12], [gx - 0.2, gy + 0.2 + fw], [gx - 0.26, gy + 0.28 + fw], [gx - 0.04, gy + 0.22]]), { x: gx, y: gy, r: 0.15, h: h - 8, w: 0.025 });
    // 머리: 작은 눈, 아래쪽 입, 흔들리는 수염 다섯 가닥
    const [hx, hy] = pts[0];
    p.eye(hx - 0.22, hy - 0.08, 0.045, 0.3);
    p.line(open([[hx - 0.02, hy + 0.06], [hx - 0.08, hy + 0.1], [hx - 0.16, hy + 0.1]]), { w: 0.02, glow: 0, color: p.pal.dark(h) });
    const bw = wave(t, 0.1);
    [[0.0, 0.28, 0.0], [0.04, 0.22, 0.3], [-0.06, 0.2, 0.6], [-0.1, 0.17, 0.15], [0.02, 0.14, 0.45]].forEach(([dx, len, k], i) => {
      const sx = hx - 0.06 + dx;
      const sy = hy + 0.08;
      const sway = sin(TAU * (t + k)) * 0.05;
      const ex = sx + (i % 2 ? 0.1 : 0.18) * (len / 0.2);
      p.line((x) => { x.moveTo(sx, sy); x.quadraticCurveTo(sx + len * 0.4, sy + len * 0.55 + bw * 0.02, ex, sy + len + sway); }, { w: 0.016, glow: 0.05, color: p.pal.accent(h, 76) });
    });
  },

  /** 장구벌레(모기 애벌레) 한 마리: 털솔 달린 머리, 부푼 가슴, 마디진 반투명 배, 꽁무니의 숨관과 아가미 */
  larvae(p, c, t) {
    const h = p.hue;
    const bend = wave(t);
    // 몸을 C자로 휘었다 폈다 한다. 머리와 가슴은 반대로 살짝 돈다
    c.save();
    c.rotate(-bend * 0.22);
    const segs = 9;
    const segLen = 0.15;
    const spinePts = [[0.22, 0]];
    for (let i = 1; i <= segs; i++) {
      const u = i / segs;
      const a = PI + bend * 1.25 * u ** 1.2;
      const [x0, y0] = spinePts[i - 1];
      spinePts.push([x0 + cos(a) * segLen, y0 + sin(a) * segLen]);
    }
    const thick = (u) => 0.17 - u * 0.09;
    const abd = band(spinePts, thick);
    const tip = spinePts[segs];
    const prev = spinePts[segs - 1];
    const ta = atan2(tip[1] - prev[1], tip[0] - prev[0]);
    // 숨관: 끝마디 등쪽에서 비스듬히 솟는다
    const sb = spinePts[segs - 1];
    const sa = ta - 0.55;
    const sEnd = [sb[0] + cos(sa) * 0.42, sb[1] + sin(sa) * 0.42];
    withAlpha(c, 0.85, () => p.body((x) => blobPath(x, ribbon([sb, [(sb[0] + sEnd[0]) / 2, (sb[1] + sEnd[1]) / 2], sEnd], (u) => 0.06 - u * 0.02)), { x: sb[0], y: sb[1], r: 0.3, h: h - 25, w: 0.03 }));
    p.dot(sEnd[0], sEnd[1], 0.04, p.pal.dark(h - 30), 0);
    // 꽁무니: 아가미 네 개와 아래쪽 솔
    for (const s of [-0.35, -0.12, 0.12, 0.35]) {
      const ga = ta + s;
      withAlpha(c, 0.7, () => p.body(oval(tip[0] + cos(ga) * 0.14, tip[1] + sin(ga) * 0.14, 0.11, 0.03, ga), { x: tip[0], y: tip[1], r: 0.1, h: h + 20, w: 0.02 }));
    }
    for (let i = 0; i < 5; i++) {
      const ba = ta + 0.6 + i * 0.12;
      p.line(seg(tip, [tip[0] + cos(ba) * 0.2, tip[1] + sin(ba) * 0.2]), { w: 0.012, glow: 0.04, color: p.pal.accent(h, 80) });
    }
    // 반투명한 배마디와 비치는 창자
    withAlpha(c, 0.72, () => p.body((x) => blobPath(x, abd.outline), { x: -0.4, y: 0, r: 0.9, h }));
    withAlpha(c, 0.6, () => p.line(open(spinePts.slice(0, -1)), { w: 0.06, glow: 0, color: p.pal.dark(h - 20) }));
    for (let i = 1; i < segs; i++) {
      const u = i / segs;
      p.line(seg(abd.top[i], abd.bot[i]), { w: 0.014, glow: 0, color: p.pal.dark(h) });
      // 마디마다 옆으로 뻗은 털
      for (const side of [abd.top, abd.bot]) {
        const [x0, y0] = side[i];
        const ox = x0 - spinePts[i][0];
        const oy = y0 - spinePts[i][1];
        const k = 0.6 + (1 - u) * 0.6;
        p.line(seg([x0, y0], [x0 + ox * k - 0.03, y0 + oy * k]), { w: 0.01, glow: 0.03, color: p.pal.accent(h, 82) });
      }
    }
    // 가슴: 몸에서 가장 넓고 털 뭉치가 달린다
    const chest = [0.5, 0];
    withAlpha(c, 0.8, () => p.body(oval(chest[0], chest[1], 0.32, 0.27), { x: 0.5, y: 0, r: 0.32, h: h + 5 }));
    withAlpha(c, 0.5, () => p.fill(oval(0.47, 0.02, 0.16, 0.1), p.pal.dark(h - 20)));
    for (const [ax, ay, a] of [[0.62, -0.24, -1.8], [0.42, -0.25, -2.1], [0.62, 0.24, 1.8], [0.4, 0.24, 2.1]]) {
      for (const s of [-0.15, 0, 0.15]) p.line(seg([ax, ay], [ax + cos(a + s) * 0.18, ay + sin(a + s) * 0.18]), { w: 0.012, glow: 0.03, color: p.pal.accent(h, 82) });
    }
    // 머리: 검은 눈, 앞으로 뻗은 더듬이, 쉴 새 없이 흔드는 입 솔
    const hx = 0.92;
    p.line(seg([hx + 0.06, -0.1], [hx + 0.26, -0.2]), { w: 0.02, glow: 0.04, color: p.pal.accent(h, 70) });
    p.body(oval(hx, 0, 0.17, 0.15), { x: hx, y: 0, r: 0.17, h: h - 20 });
    p.dot(hx + 0.04, -0.06, 0.04, '#05070c', 0);
    const flick = wave(t * 3) * 0.15;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const a = s * (0.3 + i * 0.12 + flick);
        const bx = hx + 0.14;
        const by = s * 0.05;
        p.line(seg([bx, by], [bx + cos(a) * 0.17, by + sin(a) * 0.17]), { w: 0.012, glow: 0.05, color: p.pal.accent(h + 10, 85) });
      }
    }
    c.restore();
  },

  /** 황소개구리: 매끈한 몸, 눈보다 큰 고막, 고막을 감싸는 주름, 개구리헤엄으로 차는 긴 뒷다리 */
  bullfrog(p, c, t, variant, pose) {
    const h = p.hue;
    // 빠르게 차고 천천히 접는다
    const ph = ((t % 1) + 1) % 1;
    // pose 가 있으면 움직임 코드가 정한 다리 뻗음(0 접음, 1 뻗음)을 그대로 쓴다
    const e = pose ?? (ph < 0.3 ? sin((ph / 0.3) * PI / 2) : 0.5 + 0.5 * cos(((ph - 0.3) / 0.7) * PI));
    const glide = (1 - e) * 0.04;
    c.save();
    c.translate(glide, 0);
    frogLeg(p, [-0.5, 0.06], e, 'dark');
    // 몸: 물살을 가르는 유선형
    const body = [[1.58, 0.08], [1.45, -0.2], [1.05, -0.42], [0.45, -0.5], [-0.2, -0.46], [-0.68, -0.26], [-0.8, 0.08], [-0.45, 0.38], [0.3, 0.44], [0.95, 0.34], [1.4, 0.22]];
    p.body((x) => blobPath(x, body), { x: 0.3, y: -0.2, r: 1.3 });
    withAlpha(c, 0.55, () => p.fill((x) => blobPath(x, [[1.35, 0.18], [0.9, 0.3], [0.2, 0.4], [-0.45, 0.33], [-0.5, 0.18], [0.3, 0.2], [1.0, 0.14]]), p.pal.accent(58, 72)));
    // 등의 얼룩
    for (let i = 0; i < 9; i++) {
      const x0 = -0.5 + noise(i + 2) * 1.5;
      const y0 = -0.32 + noise(i + 20) * 0.3;
      withAlpha(c, 0.5, () => p.fill(oval(x0, y0, 0.06 + noise(i + 7) * 0.06, 0.04 + noise(i + 5) * 0.03, 0.3), p.pal.dark(h)));
    }
    // 입, 콧구멍, 고막, 고막 주름, 툭 튀어나온 눈
    p.line(open([[1.56, 0.1], [1.25, 0.1], [0.85, 0.04], [0.55, 0.06]]), { w: 0.03, glow: 0, color: p.pal.dark(h) });
    p.dot(1.42, -0.17, 0.028, p.pal.dark(h), 0);
    p.body(circle(0.6, -0.16, 0.19), { x: 0.6, y: -0.2, r: 0.19, h: h - 25, w: 0.03 });
    p.line(circle(0.6, -0.16, 0.11), { w: 0.018, glow: 0, color: p.pal.dark(h - 25) });
    p.line(open([[0.92, -0.45], [0.66, -0.42], [0.36, -0.3], [0.3, -0.05], [0.4, 0.14]]), { w: 0.04, glow: 0.05, color: p.pal.dark(h) });
    p.body(circle(0.96, -0.42, 0.17), { x: 0.96, y: -0.5, r: 0.17, h });
    p.eye(0.98, -0.43, 0.11, 0.3);
    // 앞다리: 헤엄칠 때는 몸에 붙여 뒤로 둔다
    limb(p, [[0.72, 0.28], [0.5, 0.5], [0.18, 0.5]], [0.13, 0.09], h, 'mid');
    for (const s of [-0.15, 0, 0.15]) p.line(seg([0.18, 0.5], [0.04, 0.5 + s * 0.5]), { w: 0.03, glow: 0, color: p.pal.light(h) });
    frogLeg(p, [-0.42, 0.12], e, 'mid');
    c.restore();
  },

  /** 뉴트리아: 수면에서 헤엄치는 큰 설치류, 주황 앞니, 흰 수염, 비늘 진 둥근 꼬리, 물갈퀴 뒷발 */
  nutria(p, c, t) {
    const h = p.hue;
    const bob = wave(t, 0.25) * 0.03;
    // 꼬리: 굵고 둥글며 뒤로 늘어진다
    const tail = smooth(Array.from({ length: 6 }, (_, i) => {
      const u = i / 5;
      return [-1.15 - u * 1.08, 0.05 + u * 0.18 + sin(TAU * t - u * 3.5) * 0.12 * u];
    }), 4);
    p.body((x) => blobPath(x, ribbon(tail, (u) => 0.13 * (1 - u) + 0.025)), { x: -1.7, r: 0.8, h: 15, w: 0.035 });
    for (let i = 2; i < tail.length - 2; i += 2) {
      const [x0, y0] = tail[i];
      const w = 0.11 * (1 - i / tail.length);
      p.line(seg([x0, y0 - w], [x0 - 0.02, y0 + w]), { w: 0.014, glow: 0, color: p.pal.dark(15) });
    }
    nutriaFoot(p, t, 0.5, 'dark', 0.12);
    c.save();
    c.translate(0, bob);
    // 몸통: 등이 낮고 둥근 수영 자세
    const body = [[1.1, -0.5], [0.4, -0.7], [-0.4, -0.68], [-1.05, -0.45], [-1.32, -0.05], [-1.1, 0.32], [-0.3, 0.46], [0.5, 0.42], [1.05, 0.26], [1.22, -0.12]];
    p.body((x) => blobPath(x, body), { x: -0.1, y: -0.3, r: 1.4 });
    // 거친 털결
    for (let i = 0; i < 16; i++) {
      const x0 = 1.0 - i * 0.14;
      const y0 = -0.52 + noise(i + 11) * 0.5 + abs(x0) * 0.1;
      withAlpha(c, 0.5, () => p.line(seg([x0, y0], [x0 - 0.16, y0 + 0.05]), { w: 0.02, glow: 0, color: p.pal.dark(h) }));
    }
    p.line(open([[1.0, 0.25], [0.3, 0.38], [-0.5, 0.38], [-1.0, 0.24]]), { w: 0.03, glow: 0, color: p.pal.accent(h, 62) });
    // 앞발: 가슴에 접어 붙인다
    const fp = wave(t, 0.25);
    const paw = [1.08 + fp * 0.14, 0.52 - max(0, fp) * 0.08];
    limb(p, [[0.85, 0.2], [0.92 + fp * 0.05, 0.44], paw], [0.13, 0.09], h, 'mid');
    p.body(oval(paw[0] + 0.04, paw[1], 0.07, 0.045), { x: paw[0], y: paw[1], r: 0.07, h: 15, w: 0.02 });
    // 머리: 뭉툭한 주둥이를 물 위로 든다
    const head = [[2.08, -0.28], [1.98, -0.5], [1.62, -0.66], [1.18, -0.6], [0.95, -0.3], [1.1, 0.02], [1.55, 0.08], [1.95, -0.02]];
    p.body((x) => blobPath(x, head), { x: 1.5, y: -0.35, r: 0.65 });
    withAlpha(c, 0.7, () => p.fill((x) => blobPath(x, [[2.04, -0.2], [1.98, -0.02], [1.72, 0.04], [1.66, -0.18], [1.85, -0.3]]), p.pal.accent(h, 78)));
    p.body(circle(1.22, -0.66, 0.1), { x: 1.22, y: -0.7, r: 0.1, h: h - 5, w: 0.03 });
    p.fill(circle(1.23, -0.65, 0.05), p.pal.dark(h));
    p.eye(1.5, -0.45, 0.065, 0.3);
    p.fill(oval(2.02, -0.32, 0.06, 0.045, 0.3), '#05070c');
    // 주황색 앞니 둘
    const orange = p.pal.accent(28, 58);
    p.body(poly([1.84, 0.0], [1.95, -0.02], [1.94, 0.2], [1.85, 0.2]), { x: 1.9, y: 0.1, r: 0.12, h: 28, w: 0.02, rim: orange });
    p.fill(poly([1.86, 0.01], [1.94, -0.01], [1.93, 0.19], [1.86, 0.19]), orange, 0.08);
    p.line(seg([1.895, 0.02], [1.895, 0.19]), { w: 0.012, glow: 0, color: p.pal.dark(28) });
    // 수염
    const sw = wave(t, 0.1) * 0.03;
    for (const [dx, dy] of [[0.7, -0.3], [0.75, -0.05], [0.65, 0.2], [-0.45, -0.25], [-0.5, 0.05]]) {
      p.line((x) => { x.moveTo(1.9, -0.18); x.quadraticCurveTo(1.9 + dx * 0.5, -0.18 + dy * 0.3 + sw, 1.9 + dx * 0.55, -0.18 + dy + sw); }, { w: 0.012, glow: 0.05, color: p.pal.accent(h, 88) });
    }
    c.restore();
    nutriaFoot(p, t, 0, 'mid', 0);
  },

  /** 가물치: 뱀 같은 납작한 머리, 긴 원통형 몸, 꼬리까지 이어지는 긴 등·뒷지느러미, 큰 검은 얼룩, 이빨 난 큰 입 */
  snakehead(p, c, t, variant, pose) {
    const h = p.hue;
    const pts = smooth(spine(t, 12, 2.12, -1.72, 0.26, 4.5, (u) => max(0, u - 0.15) ** 1.2 * 1.6), 3);
    const n = pts.length;
    const up = (u) => (u < 0.18 ? 0.16 + (u / 0.18) ** 0.6 * 0.26 : 0.42 * (1 - max(0, u - 0.45) / 0.55 * 0.62));
    const down = (u) => (u < 0.18 ? 0.18 + (u / 0.18) ** 0.6 * 0.22 : 0.4 * (1 - max(0, u - 0.4) / 0.6 * 0.6));
    const finCol = h - 15;
    const ripple = (u) => sin(TAU * t * 2 - u * 26) * 0.015;
    const dorsal = (u) => up(u) + (u > 0.24 ? 0.24 * min(1, (u - 0.24) / 0.08) * (1 - max(0, u - 0.9) * 5) + ripple(u) : 0);
    const anal = (u) => down(u) + (u > 0.5 ? 0.21 * min(1, (u - 0.5) / 0.08) * (1 - max(0, u - 0.9) * 5) + ripple(u) : 0);
    roundTail(p, pts, 0.55, 0.34, finCol, 7, 0.14);
    const fins = band(pts, dorsal, anal);
    p.body((x) => blobPath(x, fins.outline), { x: -0.5, y: 0, r: 1.6, h: finCol, w: 0.035 });
    for (let i = 4; i < n - 1; i += 2) {
      const u = i / (n - 1);
      if (u > 0.26) p.line(seg(fins.top[i], [pts[i][0], pts[i][1] - up(u) * 0.8]), { w: 0.013, glow: 0, color: p.pal.dark(finCol) });
      if (u > 0.52) p.line(seg(fins.bot[i], [pts[i][0], pts[i][1] + down(u) * 0.8]), { w: 0.013, glow: 0, color: p.pal.dark(finCol) });
    }
    // 배지느러미
    const [vx, vy0] = pts[Math.round(0.3 * (n - 1))];
    const vy = vy0 + down(0.3);
    const fw = wave(t) * 0.05;
    p.body((x) => blobPath(x, [[vx + 0.15, vy - 0.04], [vx - 0.08, vy + 0.2 - fw], [vx - 0.28, vy + 0.14 - fw], [vx - 0.16, vy - 0.04]]), { x: vx, y: vy, r: 0.2, h: finCol, w: 0.03 });
    const body = band(pts, up, down);
    p.body((x) => blobPath(x, body.outline), { x: 0.9, y: -0.3, r: 2.2 });
    // 밝은 배
    withAlpha(c, 0.45, () => p.line(open(between(body.bot, pts, 0.68).slice(2, -6)), { w: 0.12, glow: 0, color: p.pal.accent(h - 60, 80) }));
    // 큰 검은 얼룩: 등쪽과 옆구리 두 줄로 어긋나게
    for (let i = 0; i < 7; i++) {
      for (const [row, f, sz] of [[0, -0.5, 0.22], [1, 0.3, 0.17]]) {
        const u = 0.2 + i * 0.105 + row * 0.052;
        if (u > 0.93) continue;
        const k = Math.round(u * (n - 1));
        const [x0, y0] = pts[k];
        const r = sz * (1 - u * 0.45);
        const tilt = 0.6 + noise(i + row * 9) * 0.5;
        withAlpha(c, 0.7, () => p.fill((x) => blobPath(x, [[x0 + r, y0 + f * up(u)], [x0 + r * 0.3, y0 + f * up(u) - r * tilt], [x0 - r, y0 + f * up(u) - r * 0.3], [x0 - r * 0.6, y0 + f * up(u) + r * tilt], [x0 + r * 0.4, y0 + f * up(u) + r * 0.7]]), p.pal.dark(h - 10)));
      }
    }
    c.setLineDash([0.05, 0.07]);
    p.line(open(pts.slice(5, -4).map(([x, y]) => [x, y - 0.04])), { w: 0.022, glow: 0, color: p.pal.accent(h, 66) });
    c.setLineDash([]);
    // 가슴지느러미
    const [gx, gy] = pts[Math.round(0.16 * (n - 1))];
    p.body((x) => blobPath(x, [[gx + 0.05, gy + 0.05], [gx - 0.22, gy + 0.02 + fw], [gx - 0.34, gy + 0.2 + fw], [gx - 0.1, gy + 0.22]]), { x: gx, y: gy, r: 0.25, h: finCol, w: 0.03 });
    // 머리: 눈 뒤까지 찢어진 큰 입, 살짝 나온 아래턱, 송곳니, 눈 뒤 검은 줄 둘
    const [hx, hy] = pts[0];
    const gape = pose === undefined ? 0.02 + max(0, wave(t, 0.1)) * 0.07 : 0.02 + pose * 0.22;
    p.fill(poly([hx + 0.02, hy + 0.04], [hx - 0.58, hy + 0.08], [hx + 0.0, hy + 0.06 + gape]), p.pal.accent(350, 30));
    for (let i = 0; i < 6; i++) {
      const x0 = hx - 0.06 - i * 0.085;
      p.fill(poly([x0, hy + 0.05], [x0 - 0.035, hy + 0.05], [x0 - 0.018, hy + 0.11]), ivory(p), 0.03);
      p.fill(poly([x0 - 0.04, hy + 0.07 + gape * (1 - i / 6)], [x0 - 0.075, hy + 0.07 + gape * (1 - i / 6)], [x0 - 0.058, hy + 0.01 + gape * (1 - i / 6)]), ivory(p), 0.03);
    }
    p.line(open([[hx + 0.05, hy + 0.09 + gape], [hx - 0.3, hy + 0.1 + gape * 0.5], [hx - 0.6, hy + 0.08]]), { w: 0.03, glow: 0, color: p.pal.dark(h) });
    p.line(open([[hx + 0.0, hy + 0.04], [hx - 0.3, hy + 0.06], [hx - 0.6, hy + 0.07]]), { w: 0.025, glow: 0, color: p.pal.dark(h) });
    p.eye(hx - 0.34, hy - 0.12, 0.065, 0.3);
    for (const dy of [-0.06, 0.06]) p.line(open([[hx - 0.42, hy - 0.12 + dy], [hx - 0.62, hy - 0.08 + dy * 1.4], [hx - 0.82, hy - 0.02 + dy * 1.8]]), { w: 0.035, glow: 0, color: p.pal.dark(h - 10) });
    // 머리 위 뱀 비늘판과 아가미 덮개
    for (let i = 0; i < 3; i++) p.line((x) => x.arc(hx - 0.18 - i * 0.14, hy - 0.2, 0.08, PI * 1.1, PI * 1.9), { w: 0.014, glow: 0, color: p.pal.dark(h) });
    p.line((x) => { x.moveTo(hx - 0.84, hy - 0.26); x.quadraticCurveTo(hx - 0.98, hy + 0.0, hx - 0.82, hy + 0.3); }, { w: 0.03, glow: 0, color: p.pal.dark(h) });
  },
};

