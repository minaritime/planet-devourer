import { TAU } from '../util.js';
import { blobPath, curvePath, ribbon, oval, box, poly, circle } from './pen.js';

const { sin, cos, hypot, sqrt, max, min, PI } = Math;
const wave = (t, k = 0) => sin(TAU * (t + k));

/** 두 마디 다리의 관절 위치. bend 1 이면 관절이 뒤(-x)로 꺾인다 */
function joint(a, b, len, bend) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = hypot(dx, dy) || 1;
  const h = sqrt(max(0, len * len - (d * d) / 4));
  return [(a[0] + b[0]) / 2 - (dy / d) * h * bend, (a[1] + b[1]) / 2 + (dx / d) * h * bend];
}

/** 걷는 발 끝: 들린 동안 앞으로 가고 땅에서는 뒤로 밀린다 */
function step(x0, ground, t, k, stride, lift) {
  const a = TAU * (t + k);
  return [x0 - stride * cos(a), ground - max(0, sin(a)) * lift];
}

/** 테두리가 빛나는 팔다리. w 를 배열로 주면 마디마다 굵기가 달라진다 */
function limb(p, pts, w, h = p.hue, tone = 'mid') {
  const ws = Array.isArray(w) ? w : pts.slice(1).map(() => w);
  const seg = (i) => (x) => { x.moveTo(pts[i][0], pts[i][1]); x.lineTo(pts[i + 1][0], pts[i + 1][1]); };
  ws.forEach((wi, i) => p.line(seg(i), { w: wi + 0.07, color: tone === 'dark' ? p.pal.mid(h) : p.pal.rim, glow: 0.05 }));
  ws.forEach((wi, i) => p.line(seg(i), { w: wi, color: p.pal[tone](h), glow: 0 }));
}

/** 점들을 지나는 매끈한 곡선 위의 점 (Catmull-Rom) */
function smooth(pts, per = 5) {
  const out = [];
  const at = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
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

const open = (pts) => (x) => curvePath(x, pts);
const ivory = (p) => p.pal.accent(48, 90);
const withAlpha = (c, a, draw) => { const k = c.globalAlpha; c.globalAlpha = k * a; draw(); c.globalAlpha = k; };

/** 쥐와 쥐왕: 같은 몸에 쥐왕만 털 가시, 흉터, 찢긴 귀, 앞니를 더한다 */
function rodent(p, c, t, king) {
  const bob = sin(TAU * t * 2) * 0.025;
  const G = 0.8;
  const back = king ? -0.98 : -0.74;
  const pink = 350;
  // 꼬리: 굵은 뿌리에서 가늘어지며 물결친다
  const tail = smooth(Array.from({ length: 7 }, (_, i) => {
    const u = i / 6;
    const kink = king && i === 3 ? -0.12 : 0;
    return [-1.12 - u * 1.28, 0.12 + u * 0.32 + sin(TAU * t - u * 4) * 0.16 * u + kink];
  }), 4);
  p.body((x) => blobPath(x, ribbon(tail, (u) => 0.11 * (1 - u) + 0.018)), { h: pink, r: 1, w: 0.04 });
  for (let i = 3; i < tail.length - 3; i += 2) {
    const [x0, y0] = tail[i];
    p.line((x) => { x.moveTo(x0, y0 - 0.07); x.lineTo(x0 + 0.02, y0 + 0.07); }, { w: 0.018, glow: 0, color: p.pal.dark(pink) });
  }
  // 먼 쪽 다리
  const legs = (far) => {
    const tone = far ? 'dark' : 'light';
    const k = far ? 0.5 : 0;
    const fh = [0.82, 0.22 + bob];
    const ff = step(0.88, G, t, k, 0.2, 0.12);
    limb(p, [fh, joint(fh, ff, 0.33, -1), ff], [0.17, 0.1], p.hue, far ? 'dark' : 'mid');
    p.body(oval(ff[0] + 0.07, ff[1] - 0.02, 0.11, 0.05), { h: pink, r: 0.1, w: 0.03 });
    const hh = [-0.62, 0.2 + bob];
    const hf = step(-0.55, G, t, k + 0.5, 0.24, 0.12);
    limb(p, [hh, joint(hh, hf, 0.36, 1), hf], [0.24, 0.11], p.hue, far ? 'dark' : 'mid');
    p.body(oval(hf[0] + 0.1, hf[1] - 0.02, 0.17, 0.055), { h: pink, r: 0.15, w: 0.03 });
    return tone;
  };
  legs(true);
  // 쥐왕의 곤두선 털
  if (king) {
    for (let i = 0; i < 9; i++) {
      const x0 = 0.75 - i * 0.22;
      const y0 = back * (1 - ((x0 + 0.35) / 1.5) ** 2) * 0.95 + bob;
      const lean = 0.18 + sin(i * 2.3) * 0.06;
      p.body(poly([x0 + 0.1, y0 + 0.12], [x0 - lean, y0 - 0.26 - (i % 2) * 0.08], [x0 - 0.12, y0 + 0.12]), { x: x0, y: y0, r: 0.3, w: 0.035 });
    }
  }
  const body = [[1.78, 0.12 + bob], [1.5, -0.17 + bob], [1.1, -0.44 + bob], [0.55, back * 0.74 + bob], [-0.1, back + bob],
    [-0.7, back * 1.02 + bob], [-1.15, back * 0.62 + bob], [-1.3, 0.02 + bob], [-1.02, 0.4 + bob], [-0.35, 0.47 + bob],
    [0.45, 0.43 + bob], [1.05, 0.33 + bob], [1.5, 0.26 + bob]];
  p.body((x) => blobPath(x, body), { x: -0.1, y: -0.2, r: 1.4 });
  // 털 결과 밝은 배
  for (let i = 0; i < 9; i++) {
    const x0 = 0.9 - i * 0.24;
    const y0 = back * (1 - ((x0 + 0.35) / 1.65) ** 2) * 0.72 + 0.12 + bob + (i % 2) * 0.1;
    p.line((x) => { x.moveTo(x0, y0); x.lineTo(x0 - 0.2, y0 + 0.05); }, { w: 0.025, glow: 0, color: p.pal.dark(p.hue) });
  }
  p.line(open([[1.2, 0.3 + bob], [0.5, 0.4 + bob], [-0.4, 0.42 + bob], [-0.95, 0.34 + bob]]), { w: 0.035, glow: 0, color: p.pal.accent(p.hue, 72) });
  legs(false);
  // 귀: 얇고 둥근 귀, 쥐왕은 찢겨 있다
  const ear = king
    ? (x) => { x.moveTo(0.78, -0.48 + bob); x.quadraticCurveTo(0.55, -0.95 + bob, 0.82, -1.0 + bob); x.lineTo(0.9, -0.82 + bob); x.lineTo(1.0, -0.95 + bob); x.quadraticCurveTo(1.18, -0.7 + bob, 1.02, -0.45 + bob); x.closePath(); }
    : (x) => x.ellipse(0.9, -0.66 + bob, 0.2, 0.25, -0.3, 0, TAU);
  p.body(ear, { x: 0.9, y: -0.7, r: 0.3, h: pink });
  p.fill(oval(0.92, -0.64 + bob, 0.1, 0.14, -0.3), p.pal.dark(pink));
  // 눈, 코, 수염
  if (king) {
    p.dot(1.2, -0.22 + bob, 0.11, '#05070c', 0);
    p.dot(1.22, -0.22 + bob, 0.07, p.pal.accent(0, 58), 0.35);
  } else {
    p.eye(1.18, -0.22 + bob, 0.1, 0.3);
  }
  p.dot(1.79, 0.1 + bob, 0.075, p.pal.accent(pink, 70), 0.1);
  for (const [dx, dy] of [[0.55, -0.22], [0.6, 0.02], [0.5, 0.22]]) {
    p.line((x) => { x.moveTo(1.6, 0.13 + bob); x.quadraticCurveTo(1.6 + dx * 0.5, 0.13 + dy * 0.3 + bob, 1.6 + dx, 0.13 + dy + bob); }, { w: 0.015, glow: 0.05, color: p.pal.accent(p.hue, 80) });
  }
  if (!king) return;
  // 앞니와 흉터
  p.fill(poly([1.62, 0.28 + bob], [1.7, 0.28 + bob], [1.68, 0.48 + bob], [1.61, 0.46 + bob]), p.pal.accent(48, 70), 0.04);
  const scar = (pts) => {
    p.line(open(pts), { w: 0.04, glow: 0.05, color: p.pal.accent(345, 72) });
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i];
      p.line((x) => { x.moveTo(x0 - 0.04, y0 - 0.07); x.lineTo(x0 + 0.04, y0 + 0.07); }, { w: 0.018, glow: 0, color: p.pal.accent(345, 72) });
    }
  };
  scar([[1.0, -0.42 + bob], [1.15, -0.32 + bob], [1.3, -0.05 + bob], [1.38, 0.08 + bob]]);
  scar([[-0.15, -0.7 + bob], [-0.35, -0.4 + bob], [-0.48, -0.12 + bob]]);
}

/** 거북 공통: 헤엄치는 다리(물갈퀴) 하나 */
function flipper(p, root, ang, len, h, tone, claws = 3) {
  const tip = [root[0] + cos(ang) * len, root[1] + sin(ang) * len];
  const nx = -sin(ang);
  const ny = cos(ang);
  p.body((x) => blobPath(x, [root, [root[0] + nx * 0.16, root[1] + ny * 0.16], [tip[0] + nx * 0.14, tip[1] + ny * 0.14], [tip[0] + cos(ang) * 0.08, tip[1] + sin(ang) * 0.08], [tip[0] - nx * 0.12, tip[1] - ny * 0.12], [root[0] - nx * 0.14, root[1] - ny * 0.14]]), { x: root[0], y: root[1], r: len, h, w: 0.04, rim: tone === 'dark' ? p.pal.mid(h) : p.pal.rim });
  for (let i = 0; i < claws; i++) {
    const s = (i - (claws - 1) / 2) * 0.09;
    const bx = tip[0] + nx * s;
    const by = tip[1] + ny * s;
    p.line((x) => { x.moveTo(bx, by); x.lineTo(bx + cos(ang) * 0.13, by + sin(ang) * 0.13); }, { w: 0.03, glow: 0, color: ivory(p) });
  }
}

export const sewerArt = {
  /** 미국바퀴: 납작한 몸, 노란 테두리 앞가슴등판, 뒤로 넘긴 긴 더듬이, 옆으로 벌린 가시 다리 */
  roach(p, c, t) {
    const G = 0.55;
    for (const [k, len, up] of [[0, 1, 0.75], [0.35, 0.9, 0.35]]) {
      const ant = Array.from({ length: 8 }, (_, i) => {
        const u = i / 7;
        return [1.02 + u * 0.85 * len - u * u * 0.25, 0.08 - u * up * len + sin(TAU * (t + k) - u * 3) * 0.08 * u];
      });
      p.line(open(ant), { w: 0.03, glow: 0.06 });
    }
    // 다리: 넓적다리는 위로 솟고 종아리는 바깥으로 뻗는다
    const leg = (hip, x0, k, far) => {
      const ft = step(x0, G, t, k, 0.14, 0.1);
      const kn = [hip[0] + (ft[0] - hip[0]) * 0.5, hip[1] + 0.02];
      limb(p, [hip, kn, ft], [0.08, 0.05], p.hue, far ? 'dark' : 'mid');
      for (let i = 1; i <= 3; i++) {
        const sx = kn[0] + (ft[0] - kn[0]) * (i / 4);
        const sy = kn[1] + (ft[1] - kn[1]) * (i / 4);
        p.line((x) => { x.moveTo(sx, sy); x.lineTo(sx - 0.07 * Math.sign(ft[0] - kn[0] || 1), sy - 0.05); }, { w: 0.016, glow: 0, color: p.pal.rim });
      }
    };
    const hips = [[0.55, 0.1], [0.12, 0.14], [-0.28, 0.14]];
    const feet = [1.12, 0.3, -1.2];
    hips.forEach((h, i) => leg([h[0] - 0.08, h[1] - 0.04], feet[i] - 0.12, i % 2 ? 0 : 0.5, true));
    p.line((x) => { x.moveTo(-1.2, -0.04); x.lineTo(-1.5, -0.14); x.moveTo(-1.18, 0.04); x.lineTo(-1.46, 0.08); }, { w: 0.04, glow: 0.05 });
    // 날개가 덮은 배
    p.body((x) => blobPath(x, [[0.45, -0.28], [-0.3, -0.34], [-1.05, -0.24], [-1.32, -0.02], [-1.1, 0.14], [-0.4, 0.2], [0.35, 0.18]]), { x: -0.4, y: -0.1, r: 1 });
    for (const [a, b] of [[-0.14, -0.22], [-0.04, -0.07], [0.06, 0.08]]) {
      p.line(open([[0.35, a], [-0.4, b - 0.02], [-1.15, b * 0.6]]), { w: 0.02, glow: 0, color: p.pal.dark(p.hue) });
    }
    p.line(open([[0.4, -0.28], [-0.3, -0.33], [-1.0, -0.24]]), { w: 0.025, glow: 0, color: p.pal.accent(p.hue, 72) });
    // 머리(앞가슴등판 아래로 숙인)와 앞가슴등판
    p.body(oval(1.02, 0.14, 0.16, 0.19, 0.5), { x: 1, y: 0.14, r: 0.2 });
    p.line((x) => { x.moveTo(1.1, 0.28); x.lineTo(1.14, 0.42); x.moveTo(1.02, 0.3); x.lineTo(1.0, 0.44); }, { w: 0.022, glow: 0 });
    p.dot(1.07, 0.07, 0.055, '#05070c', 0);
    const shield = [[1.02, 0.02], [0.92, -0.24], [0.62, -0.36], [0.34, -0.3], [0.3, 0.05], [0.64, 0.15]];
    p.body((x) => blobPath(x, shield), { x: 0.6, y: -0.15, r: 0.45, h: p.hue - 4 });
    p.fill(oval(0.64, -0.13, 0.17, 0.09, 0.15), p.pal.dark(p.hue));
    p.line(open([[0.34, -0.27], [0.62, -0.33], [0.9, -0.2], [0.98, 0.0]]), { w: 0.045, glow: 0.08, color: p.pal.accent(48, 70) });
    hips.forEach((h, i) => leg(h, feet[i], i % 2 ? 0.5 : 0, false));
  },

  rat(p, c, t) { rodent(p, c, t, false); },
  ratking(p, c, t) { rodent(p, c, t, true); },

  /** 붉은귀거북: 매끈한 둥근 등딱지, 노란 줄무늬, 눈 뒤 빨간 무늬 */
  turtle(p, c, t) {
    const s = wave(t) * 0.45;
    const green = p.hue;
    const yellow = p.pal.accent(52, 66);
    flipper(p, [0.55, 0.12], 0.4 - s, 0.62, green, 'dark');
    flipper(p, [-0.75, 0.12], 2.3 + s, 0.5, green, 'dark');
    p.body(poly([-1.05, 0.0], [-1.45, 0.12 + s * 0.1], [-1.0, 0.2]), { x: -1.2, r: 0.3, h: green });
    // 목과 머리
    p.body((x) => blobPath(x, [[0.7, -0.2], [1.15, -0.22], [1.3, 0.1], [1.0, 0.26], [0.6, 0.22]]), { x: 1, y: 0, r: 0.4, h: green });
    const head = [[1.98, -0.06], [1.85, -0.24], [1.55, -0.3], [1.22, -0.2], [1.15, 0.08], [1.45, 0.2], [1.85, 0.12]];
    p.body((x) => blobPath(x, head), { x: 1.55, y: -0.1, r: 0.45, h: green });
    for (const dy of [-0.1, 0.02, 0.12]) p.line(open([[0.72, dy + 0.02], [1.2, dy - 0.02], [1.7, dy * 0.8]]), { w: 0.025, glow: 0, color: yellow });
    p.body(oval(1.42, -0.06, 0.15, 0.07, -0.1), { x: 1.42, y: -0.06, r: 0.15, h: 0, w: 0.02, rim: p.pal.accent(0, 65) });
    p.eye(1.7, -0.13, 0.07, 0.3);
    p.line((x) => { x.moveTo(1.96, 0.02); x.quadraticCurveTo(1.8, 0.1, 1.62, 0.06); }, { w: 0.02, glow: 0 });
    // 배딱지와 등딱지
    p.body(box(-1.05, 0.05, 2.0, 0.26, 0.13), { x: 0, y: 0.15, r: 1, h: 52, flat: true });
    const shell = [[1.05, 0.12], [0.85, -0.45], [0.2, -0.78], [-0.55, -0.72], [-1.12, -0.32], [-1.18, 0.12], [0, 0.16]];
    p.body((x) => blobPath(x, shell), { x: -0.1, y: -0.35, r: 1.1, h: green + 8 });
    p.line((x) => {
      x.moveTo(-1.08, 0.02); x.quadraticCurveTo(0, -0.04, 0.95, 0.02);
      for (const sx of [-0.7, -0.2, 0.3, 0.7]) { x.moveTo(sx, -0.02); x.lineTo(sx * 0.85, -0.38 + Math.abs(sx) * 0.15); }
      x.moveTo(-0.95, -0.4); x.quadraticCurveTo(0, -0.62, 0.75, -0.38);
    }, { w: 0.035, glow: 0.03, color: p.pal.dark(green) });
    for (const sx of [-0.55, -0.05, 0.45]) p.line(open([[sx - 0.1, -0.18], [sx, -0.3], [sx + 0.12, -0.15]]), { w: 0.025, glow: 0, color: yellow });
    for (let i = 0; i < 6; i++) p.line((x) => { const sx = -1.0 + i * 0.36; x.moveTo(sx, 0.05); x.lineTo(sx - 0.02, 0.14); }, { w: 0.02, glow: 0, color: p.pal.dark(green) });
    flipper(p, [0.6, 0.18], 0.75 + s, 0.68, green, 'mid');
    flipper(p, [-0.7, 0.18], 2.1 - s, 0.55, green, 'mid');
  },

  /** 하수 작업자: 가슴장화, 반사띠 형광 상의, 방독 마스크, 헤드램프 안전모 */
  worker(p, c, t) {
    const G = 1.7;
    const bob = -max(0, sin(TAU * t * 2)) * 0.04;
    const beam = c.createLinearGradient(0.42, 0, 2.9, 0);
    beam.addColorStop(0, 'rgba(255,240,170,.55)'); beam.addColorStop(1, 'rgba(255,240,170,0)');
    p.fill(poly([0.42, -1.42 + bob], [2.9, -2.05], [2.9, -0.2], [0.42, -1.3 + bob]), beam);
    const wader = 150;
    const legPair = (k, tone) => {
      const hip = [0, 0.3 + bob];
      const ft = step(0.05, G - 0.08, t, k, 0.36, 0.16);
      const kn = joint(hip, ft, 0.74, -1);
      limb(p, [hip, kn, ft], 0.24, wader, tone);
      p.body(box(ft[0] - 0.16, ft[1] - 0.1, 0.42, 0.18, 0.06), { x: ft[0], y: ft[1], r: 0.25, h: 30 });
    };
    const arm = (k, tone) => {
      const sh = [0.02, -0.62 + bob];
      const sw = wave(t, k) * 0.35;
      const hand = [sh[0] + sin(sw) * 0.7, sh[1] + cos(sw) * 0.7];
      const el = joint(sh, hand, 0.4, 1);
      limb(p, [sh, el, hand], 0.18, p.hue, tone);
      p.body(circle(hand[0], hand[1], 0.1), { x: hand[0], y: hand[1], r: 0.1, h: 25 });
    };
    arm(0.5, 'dark');
    legPair(0.5, 'dark');
    // 몸통: 형광 상의 위로 가슴장화 멜빵
    p.body(box(-0.34, -0.8 + bob, 0.68, 1.22, 0.22), { y: -0.3, r: 0.9 });
    p.body(box(-0.3, -0.3 + bob, 0.6, 0.82, 0.12), { y: 0.1, r: 0.6, h: wader });
    p.line((x) => { x.moveTo(-0.2, -0.3 + bob); x.lineTo(-0.12, -0.78 + bob); x.moveTo(0.2, -0.3 + bob); x.lineTo(0.14, -0.78 + bob); }, { w: 0.05, glow: 0, color: p.pal.dark(wader) });
    p.line((x) => { x.moveTo(-0.33, -0.52 + bob); x.lineTo(0.33, -0.52 + bob); }, { color: '#eef6ff', w: 0.07, glow: 0.2 });
    legPair(0, 'mid');
    // 머리: 옆얼굴, 방독 마스크, 안전모와 헤드램프
    p.body(oval(0.06, -1.12 + bob, 0.25, 0.28), { x: 0.06, y: -1.12, r: 0.28, h: 25 });
    p.body(poly([0.27, -1.2 + bob], [0.36, -1.08 + bob], [0.27, -1.04 + bob]), { r: 0.1, h: 25, w: 0.03 });
    p.body((x) => blobPath(x, [[0.36, -1.0 + bob], [0.3, -0.84 + bob], [0.05, -0.82 + bob], [0.0, -0.98 + bob], [0.2, -1.04 + bob]]), { x: 0.2, y: -0.92, r: 0.2, h: 210 });
    p.body(circle(0.36, -0.88 + bob, 0.1), { x: 0.36, y: -0.88, r: 0.1, h: 210, w: 0.035 });
    p.eye(0.18, -1.18 + bob, 0.05, 0.3);
    p.body((x) => { x.arc(0.04, -1.24 + bob, 0.32, PI, 0); x.lineTo(0.48, -1.22 + bob); x.lineTo(0.48, -1.17 + bob); x.lineTo(-0.3, -1.17 + bob); x.closePath(); }, { y: -1.4, r: 0.35, h: 48 });
    p.line((x) => x.arc(0.04, -1.24 + bob, 0.2, PI * 1.15, PI * 1.85), { w: 0.03, glow: 0, color: p.pal.dark(48) });
    p.body(box(0.3, -1.45 + bob, 0.13, 0.12, 0.03), { r: 0.1, h: 220, w: 0.03 });
    p.dot(0.44, -1.39 + bob, 0.06, '#fffbe0', 0.45);
    arm(0, 'mid');
    p.line((x) => { const sw = wave(t) * 0.35; x.moveTo(0.02 + sin(sw) * 0.22, -0.62 + bob + cos(sw) * 0.22 - 0.05); x.lineTo(0.02 + sin(sw) * 0.42, -0.62 + bob + cos(sw) * 0.42 - 0.04); }, { color: '#eef6ff', w: 0.06, glow: 0.15 });
  },

  /** 하수구 악어(앨리게이터): 넓적한 주둥이, 등 비늘판, 꼬리 볏 */
  croc(p, c, t) {
    const pts = smooth(spine(t, 12, 1.15, -2.9, 0.3, 4, (u) => max(0, u - 0.22) ** 1.3 * 1.7), 3);
    const up = (u) => (u < 0.2 ? 0.44 + u * 0.55 : 0.55 * (1 - (u - 0.2) / 0.8) ** 1.15 + 0.035);
    const { top, bot, outline } = band(pts, up, (u) => up(u) * 1.08);
    const at = (u) => pts[Math.round(u * (pts.length - 1))];
    const leg = (u, k, tone, back) => {
      const [hx, hy] = at(u);
      const a = wave(t, k) * 0.5;
      const hip = [hx, hy + 0.22];
      const el = [hx + sin(a) * 0.32 - (back ? 0.12 : 0), hy + 0.55];
      const ft = [el[0] + 0.12 + sin(a) * 0.3, hy + 0.82 + cos(a) * 0.04];
      limb(p, [hip, el, ft], 0.2, p.hue, tone);
      for (let i = 0; i < 4; i++) p.line((x) => { x.moveTo(ft[0], ft[1]); x.lineTo(ft[0] + 0.2 - i * 0.07, ft[1] + 0.06 + i * 0.015); }, { w: 0.035, glow: 0, color: tone === 'dark' ? p.pal.mid(p.hue) : ivory(p) });
    };
    leg(0.08, 0.5, 'dark', false);
    leg(0.34, 0, 'dark', true);
    // 꼬리 볏과 등 비늘판: 몸통 위로 줄지어 솟는다
    for (let i = 2; i < top.length - 2; i += 2) {
      const u = i / (top.length - 1);
      const [x0, y0] = top[i];
      const h = (u > 0.42 ? 0.2 : 0.11) * (1 - u * 0.6);
      p.body(poly([x0 + 0.1, y0 + 0.05], [x0 - 0.02, y0 - h], [x0 - 0.12, y0 + 0.05]), { x: x0, y: y0, r: 0.2, w: 0.03 });
    }
    p.body((x) => blobPath(x, outline), { x: -0.4, y: -0.3, r: 1.8 });
    // 옆구리 비늘 줄과 밝은 배
    c.setLineDash([0.14, 0.08]);
    for (const f of [0.55, 0.15]) p.line(open(top.map(([x, y], i) => [x + (pts[i][0] - x) * f, y + (pts[i][1] - y) * f]).slice(1, -3)), { w: 0.05, glow: 0, color: p.pal.dark(p.hue) });
    c.setLineDash([]);
    p.line(open(bot.map(([x, y], i) => [x + (pts[i][0] - x) * 0.3, y + (pts[i][1] - y) * 0.3]).slice(0, -6)), { w: 0.04, glow: 0, color: p.pal.accent(p.hue - 40, 70) });
    leg(0.08, 0, 'mid', false);
    leg(0.34, 0.5, 'mid', true);
    // 머리: 아래턱이 천천히 벌어진다
    const jaw = 0.06 + 0.13 * (0.5 + 0.5 * wave(t));
    const hinge = [0.95, 0.06];
    p.fill(poly(hinge, [2.75, 0.04], [2.75, 0.06 + jaw * 1.8]), p.pal.accent(350, 38));
    c.save();
    c.translate(hinge[0], hinge[1]); c.rotate(jaw); c.translate(-hinge[0], -hinge[1]);
    for (let i = 0; i < 9; i++) { const x0 = 1.25 + i * 0.17; p.fill(poly([x0, 0.12], [x0 + 0.07, 0.12], [x0 + 0.035, 0.0]), ivory(p), 0.03); }
    p.body((x) => blobPath(x, [[2.78, 0.08], [2.1, 0.12], [1.3, 0.16], [0.82, 0.3], [0.8, 0.46], [1.4, 0.4], [2.1, 0.28], [2.68, 0.2]]), { x: 1.6, y: 0.25, r: 1, h: p.hue - 10 });
    c.restore();
    for (let i = 0; i < 10; i++) { const x0 = 1.15 + i * 0.165; p.fill(poly([x0, 0.03], [x0 + 0.07, 0.03], [x0 + 0.035, 0.15 + (i % 3 === 0 ? 0.04 : 0)]), ivory(p), 0.03); }
    const head = [[2.9, -0.04], [2.8, -0.24], [2.5, -0.2], [2.0, -0.26], [1.55, -0.34], [1.32, -0.58], [1.0, -0.56], [0.82, -0.36], [0.8, 0.06], [1.4, 0.07], [2.0, 0.05], [2.7, 0.04]];
    p.body((x) => blobPath(x, head), { x: 1.6, y: -0.3, r: 1.1 });
    p.line(open([[0.95, 0.05], [1.6, 0.05], [2.2, 0.02], [2.75, 0.03]]), { w: 0.03, glow: 0, color: p.pal.dark(p.hue) });
    p.body(circle(2.72, -0.22, 0.07), { x: 2.72, y: -0.22, r: 0.07, w: 0.03 });
    p.body(oval(1.16, -0.52, 0.17, 0.12), { x: 1.16, y: -0.52, r: 0.17 });
    p.eye(1.18, -0.52, 0.09, 0.3);
    c.setLineDash([0.1, 0.07]);
    p.line(open([[1.5, -0.22], [2.1, -0.16], [2.6, -0.12]]), { w: 0.035, glow: 0, color: p.pal.dark(p.hue) });
    c.setLineDash([]);
  },

  /** 들개: 마른 몸, 갈비뼈, 선 귀, 처진 꼬리, 걸음걸이 */
  dog(p, c, t) {
    const G = 1.32;
    const bob = sin(TAU * t * 2) * 0.035;
    const fur = p.hue;
    const paw = (q, tone) => p.body(oval(q[0] + 0.07, q[1] - 0.05, 0.13, 0.065), { x: q[0], y: q[1], r: 0.1, h: fur, w: 0.03, rim: tone === 'dark' ? p.pal.mid(fur) : p.pal.rim });
    const legs = (k, far) => {
      const tone = far ? 'dark' : 'mid';
      const dx = far ? -0.08 : 0;
      // 앞다리: 팔꿈치에서 곧게 내려와 들릴 때 발목이 꺾인다
      const el = [0.78 + dx, 0.22 + bob];
      const fp = step(0.86 + dx, G, t, k, 0.3, 0.2);
      const lifted = max(0, sin(TAU * (t + k)));
      const wr = [fp[0] - 0.05 - lifted * 0.14, fp[1] - 0.22 + lifted * 0.04];
      limb(p, [[0.74 + dx, -0.2 + bob], el, wr, fp], [0.26, 0.15, 0.11], fur, tone);
      paw(fp, tone);
      // 뒷다리: 넓적다리, 앞으로 나온 무릎, 뒤로 꺾인 뒤꿈치
      const hf = step(-0.82 + dx, G, t, k + 0.3, 0.3, 0.2);
      const hock = [hf[0] - 0.24, hf[1] - 0.44];
      const hip = [-0.86 + dx, -0.22 + bob];
      const stifle = joint(hip, hock, 0.42, -1);
      limb(p, [hip, stifle, hock, hf], [0.32, 0.16, 0.11], fur, tone);
      paw(hf, tone);
    };
    legs(0.5, true);
    // 꼬리: 낮게 처져 살짝 흔들린다
    const wag = wave(t) * 0.12;
    const tail = smooth([[-1.12, -0.44 + bob], [-1.45, -0.32 + bob], [-1.66, 0.0 + wag * 0.5], [-1.78 + wag, 0.36]], 4);
    p.body((x) => blobPath(x, ribbon(tail, (u) => 0.11 * (1 - u * 0.6))), { x: -1.5, r: 0.5, h: fur, w: 0.04 });
    // 목과 갈기
    for (let i = 0; i < 5; i++) {
      const x0 = 0.78 + i * 0.13;
      const y0 = -0.62 - i * 0.13 + bob;
      p.body(poly([x0 - 0.1, y0 + 0.08], [x0 - 0.24, y0 - 0.12], [x0 + 0.06, y0 + 0.02]), { x: x0, y: y0, r: 0.2, h: fur - 6, w: 0.03 });
    }
    p.body((x) => blobPath(x, [[0.62, -0.58 + bob], [1.28, -1.28 + bob], [1.82, -0.95 + bob], [1.2, -0.1 + bob]]), { x: 1.2, y: -0.7, r: 0.6, h: fur });
    // 몸통: 깊은 가슴, 홀쭉한 허리
    const torso = [[1.08, -0.62], [0.4, -0.64], [-0.3, -0.56], [-0.95, -0.66], [-1.3, -0.44], [-1.25, -0.02], [-0.92, 0.16], [-0.48, -0.04], [0.0, 0.08], [0.5, 0.34], [0.95, 0.32], [1.24, 0.0], [1.22, -0.4]].map(([x, y]) => [x, y + bob]);
    p.body((x) => blobPath(x, torso), { x: -0.1, y: -0.3, r: 1.3, h: fur });
    p.fill((x) => blobPath(x, [[0.7, -0.62 + bob], [-0.2, -0.6 + bob], [-0.95, -0.66 + bob], [-1.05, -0.4 + bob], [-0.2, -0.38 + bob], [0.55, -0.42 + bob]]), p.pal.dark(fur));
    for (const x0 of [0.42, 0.22, 0.02]) p.line(open([[x0 + 0.05, -0.3 + bob], [x0 - 0.04, -0.08 + bob], [x0 + 0.04, 0.12 + bob]]), { w: 0.03, glow: 0, color: p.pal.dark(fur) });
    legs(0, false);
    p.line(open([[-0.62, -0.38 + bob], [-0.5, -0.08 + bob], [-0.62, 0.08 + bob]]), { w: 0.03, glow: 0, color: p.pal.dark(fur) });
    // 머리
    c.save();
    c.translate(1.66, -1.02 + bob + wave(t, 0.25) * 0.02);
    const ear = wave(t, 0.1) * 0.03;
    p.body(poly([-0.34, -0.18], [-0.26 + ear, -0.66], [-0.08, -0.22]), { y: -0.4, r: 0.3, h: fur, rim: p.pal.mid(fur) });
    p.body(poly([-0.24, -0.2], [-0.1 + ear, -0.74], [0.1, -0.2]), { y: -0.4, r: 0.3, h: fur });
    p.fill(poly([-0.17, -0.22], [-0.09 + ear, -0.6], [0.02, -0.22]), p.pal.dark(fur));
    const skull = [[0.22, -0.3], [-0.14, -0.32], [-0.38, -0.08], [-0.3, 0.22], [0.02, 0.3], [0.36, 0.24], [0.6, 0.2], [0.68, 0.08], [0.62, -0.06], [0.36, -0.14], [0.3, -0.24]];
    p.body((x) => blobPath(x, skull), { r: 0.5, h: fur });
    p.fill((x) => blobPath(x, [[0.36, 0.18], [0.64, 0.16], [0.68, 0.04], [0.42, 0.0]]), p.pal.dark(fur));
    p.dot(0.67, 0.02, 0.065, '#05070c', 0);
    p.line(open([[0.6, 0.17], [0.42, 0.21], [0.24, 0.17]]), { w: 0.025, glow: 0, color: '#05070c' });
    p.fill(poly([0.5, 0.16], [0.54, 0.16], [0.52, 0.24]), ivory(p));
    p.eye(0.14, -0.1, 0.07, 0.3);
    p.line((x) => { x.moveTo(0.04, -0.19); x.lineTo(0.26, -0.15); }, { w: 0.025, glow: 0, color: p.pal.dark(fur) });
    c.restore();
  },

  /** 왜가리: 회색 몸, 흰 목의 검은 줄점, 검은 눈썹줄과 댕기, 노란 단검 부리 */
  heron(p, c, t) {
    const G = 2.45;
    const b = wave(t);
    const legH = 45;
    // 다리: 발목 마디가 뒤로 살짝 꺾이고 발가락 셋은 앞, 하나는 뒤
    const legDraw = (x0, tone) => {
      const knee = [x0 - 0.1, 1.38];
      limb(p, [[x0, 0.35], knee, [x0 + 0.04, G]], [0.09, 0.07], legH, tone);
      p.dot(knee[0], knee[1], 0.06, p.pal[tone](legH), 0);
      for (const [dx, dy] of [[0.44, 0], [0.34, -0.03], [0.26, 0.02], [-0.24, 0]]) p.line((x) => { x.moveTo(x0 + 0.04, G - 0.02); x.lineTo(x0 + 0.04 + dx, G + dy - 0.01); }, { w: 0.035, glow: 0.04, color: p.pal[tone](legH) });
    };
    legDraw(-0.34, 'dark');
    // 목: S자로 접힌 채 앞뒤로 천천히 흔들린다
    const head = [0.82 + b * 0.16, -2.2 + cos(TAU * t) * 0.04];
    const neck = smooth([[0.5, -0.4], [0.78, -0.9], [0.45 + b * 0.04, -1.4], [0.54 + b * 0.1, -1.86], head], 5);
    const neckOut = ribbon(neck, (u) => 0.22 - u * 0.1);
    p.body((x) => blobPath(x, neckOut), { x: 0.5, y: -1.2, r: 1, h: p.hue });
    withAlpha(c, 0.75, () => p.fill((x) => blobPath(x, ribbon(neck, (u) => 0.17 - u * 0.08)), p.pal.accent(p.hue, 90)));
    for (let i = 3; i < neck.length - 4; i += 2) {
      const [x0, y0] = neck[i];
      p.fill(oval(x0 + 0.07, y0 + 0.02, 0.022, 0.045, 0.3), '#0a0d14');
    }
    // 몸통, 가슴 장식깃, 접은 날개와 늘어진 검은 날개깃
    p.body(oval(-0.25, -0.02, 1.12, 0.6, -0.32), { x: -0.25, y: -0.1, r: 1.1, h: p.hue });
    for (const dx of [0, 0.1, 0.2]) p.line(open([[0.45 + dx * 0.5, 0.1], [0.42 + dx, 0.42], [0.35 + dx, 0.66 + b * 0.02]]), { w: 0.03, glow: 0.04, color: p.pal.accent(p.hue, 88) });
    p.body((x) => blobPath(x, [[0.62, -0.45], [0.05, -0.6], [-0.75, -0.3], [-1.7, 0.4], [-1.4, 0.52], [-0.5, 0.36], [0.3, 0.14]]), { x: -0.4, y: -0.2, r: 1.1, h: p.hue + 5 });
    p.fill((x) => blobPath(x, [[-0.65, 0.1], [-1.7, 0.4], [-1.42, 0.52], [-0.6, 0.34]]), p.pal.dark(p.hue));
    for (const k of [0.12, 0.24, 0.36]) p.line(open([[0.35 - k, -0.34 + k * 0.6], [-0.4 - k * 0.5, -0.08 + k * 0.6], [-1.2, 0.32 + k * 0.15]]), { w: 0.02, glow: 0, color: p.pal.accent(p.hue, 80) });
    p.fill(oval(0.55, -0.26, 0.13, 0.22, 0.2), '#0a0d14');
    legDraw(-0.08, 'mid');
    // 머리: 노란 부리, 검은 눈썹줄과 댕기
    const [hx, hy] = head;
    p.line(open([[hx - 0.1, hy - 0.08], [hx - 0.45, hy - 0.06 + b * 0.03], [hx - 0.9, hy + 0.04 + b * 0.06]]), { w: 0.045, glow: 0.05, color: '#0a0d14' });
    p.line(open([[hx - 0.1, hy - 0.04], [hx - 0.4, hy + 0.0 + b * 0.03], [hx - 0.75, hy + 0.1 + b * 0.05]]), { w: 0.03, glow: 0.05, color: '#0a0d14' });
    p.body(poly([hx + 0.12, hy - 0.08], [hx + 1.1, hy + 0.12], [hx + 0.12, hy + 0.08]), { x: hx + 0.5, y: hy, r: 0.5, h: 42, w: 0.04 });
    p.line((x) => { x.moveTo(hx + 0.12, hy + 0.01); x.lineTo(hx + 0.95, hy + 0.1); }, { w: 0.015, glow: 0, color: p.pal.dark(42) });
    p.body(oval(hx, hy, 0.21, 0.15, 0.1), { x: hx, y: hy, r: 0.2, h: p.hue });
    withAlpha(c, 0.8, () => p.fill(oval(hx + 0.02, hy + 0.03, 0.18, 0.1, 0.1), p.pal.accent(p.hue, 92)));
    p.fill((x) => { x.moveTo(hx + 0.1, hy - 0.09); x.quadraticCurveTo(hx - 0.05, hy - 0.17, hx - 0.22, hy - 0.05); x.lineTo(hx - 0.16, hy); x.quadraticCurveTo(hx - 0.02, hy - 0.07, hx + 0.1, hy - 0.04); x.closePath(); }, '#0a0d14');
    p.eye(hx + 0.08, hy - 0.035, 0.045, 0.3);
  },

  /** 장어: 긴 몸, 몸 뒤쪽에서 시작해 꼬리를 감싸는 등·뒷지느러미, 작은 가슴지느러미 */
  eel(p, c, t) {
    const pts = smooth(spine(t, 14, 2.75, -2.8, 0.5, 7.5, (u) => 0.18 + u * 0.82), 3);
    const thick = (u) => (u < 0.06 ? 0.16 + (u / 0.06) * 0.18 : 0.34 * (1 - max(0, (u - 0.35) / 0.65)) ** 0.9 + 0.03);
    const fin = (start) => (u) => thick(u) + 0.17 * min(1, max(0, (u - start) / 0.12)) * (1 - max(0, u - 0.9) * 4);
    const fins = band(pts, fin(0.36), fin(0.46));
    p.body((x) => blobPath(x, fins.outline), { x: -0.8, y: 0, r: 1.6, h: p.hue + 25, w: 0.035 });
    for (let i = 8; i < pts.length - 2; i += 2) {
      for (const side of [fins.top, fins.bot]) {
        const [x0, y0] = side[i];
        p.line((x) => { x.moveTo(x0, y0); x.lineTo(x0 + (pts[i][0] - x0) * 0.5, y0 + (pts[i][1] - y0) * 0.5); }, { w: 0.015, glow: 0, color: p.pal.dark(p.hue + 25) });
      }
    }
    const body = band(pts, thick, (u) => thick(u) * 0.95);
    p.body((x) => blobPath(x, body.outline), { x: 0.6, y: -0.35, r: 1.8, h: p.hue });
    // 밝은 배와 옆줄
    const mid = (f, from, to) => body.bot.slice(from, to).map(([x, y], i) => [x + (pts[i + from][0] - x) * f, y + (pts[i + from][1] - y) * f]);
    withAlpha(c, 0.55, () => p.line(open(mid(0.38, 3, body.bot.length - 10)), { w: 0.13, glow: 0, color: p.pal.accent(p.hue + 5, 80) }));
    c.setLineDash([0.06, 0.08]);
    p.line(open(pts.slice(4, -6)), { w: 0.025, glow: 0, color: p.pal.accent(p.hue, 70) });
    c.setLineDash([]);
    // 머리: 아래턱이 살짝 길고 입이 조금씩 벌어진다
    const [hx, hy] = pts[0];
    const gape = 0.03 + max(0, wave(t)) * 0.08;
    p.fill(poly([hx - 0.02, hy + 0.04], [hx - 0.42, hy + 0.07], [hx - 0.04, hy + 0.08 + gape]), '#140308');
    p.line(open([[hx - 0.42, hy + 0.06], [hx - 0.2, hy + 0.06], [hx + 0.02, hy + 0.04]]), { w: 0.025, glow: 0, color: p.pal.dark(p.hue) });
    p.eye(hx - 0.3, hy - 0.08, 0.06, 0.3);
    const g = pts[6];
    p.line((x) => { x.moveTo(g[0] + 0.03, g[1] - 0.1); x.quadraticCurveTo(g[0] - 0.05, g[1], g[0] + 0.03, g[1] + 0.12); }, { w: 0.025, glow: 0, color: p.pal.dark(p.hue) });
    const fy = wave(t) * 0.05;
    p.body((x) => blobPath(x, [[g[0] - 0.05, g[1] + 0.02], [g[0] - 0.3, g[1] - 0.06 + fy], [g[0] - 0.4, g[1] + 0.14 + fy], [g[0] - 0.1, g[1] + 0.15]]), { x: g[0] - 0.2, y: g[1], r: 0.2, h: p.hue + 25, w: 0.03 });
  },

  /** 늑대거북(악어거북): 혹이 줄지은 세 줄 용골 등딱지, 큰 머리와 갈고리 부리, 톱니 꼬리 */
  snapper(p, c, t) {
    const s = wave(t) * 0.4;
    const h = p.hue;
    flipper(p, [0.55, 0.2], 0.55 - s, 0.62, h, 'dark', 4);
    flipper(p, [-0.8, 0.2], 2.2 + s, 0.55, h, 'dark', 4);
    // 꼬리: 굵고 길며 위에 톱니
    const tail = smooth(spine(t, 5, -1.0, -2.3, 0.12, 3, (u) => u), 3).map(([x, y]) => [x, y + 0.08]);
    const tb = band(tail, (u) => 0.21 * (1 - u) + 0.03);
    for (let i = 2; i < tb.top.length - 1; i += 2) {
      const [x0, y0] = tb.top[i];
      p.body(poly([x0 + 0.08, y0 + 0.03], [x0 - 0.02, y0 - 0.12 * (1 - i / tb.top.length)], [x0 - 0.08, y0 + 0.03]), { x: x0, y: y0, r: 0.1, w: 0.025 });
    }
    p.body((x) => blobPath(x, tb.outline), { x: -1.6, r: 0.6 });
    // 목과 큰 세모 머리, 갈고리 부리 (입이 벌어지면 분홍 미끼 혀가 보인다)
    const jaw = 0.04 + max(0, wave(t, 0.2)) * 0.2;
    const hinge = [1.05, 0.2];
    p.body((x) => blobPath(x, [[0.55, -0.35], [1.15, -0.45], [1.2, 0.38], [0.55, 0.36]]), { x: 0.9, r: 0.5 });
    p.fill(poly(hinge, [2.15, 0.1], [2.08, 0.2 + jaw * 1.0]), p.pal.accent(350, 32));
    p.dot(1.66, 0.22 + jaw * 0.45, 0.06, p.pal.accent(340, 70), 0.25);
    c.save();
    c.translate(hinge[0], hinge[1]); c.rotate(jaw); c.translate(-hinge[0], -hinge[1]);
    p.body((x) => blobPath(x, [[2.15, 0.2], [1.7, 0.2], [1.1, 0.16], [0.98, 0.46], [1.5, 0.54], [2.08, 0.36]]), { x: 1.5, y: 0.35, r: 0.55, h: h - 8 });
    c.restore();
    const headPts = [[2.22, 0.22], [2.26, -0.02], [2.08, -0.3], [1.65, -0.52], [1.1, -0.55], [0.95, -0.15], [1.02, 0.18], [1.55, 0.16], [2.0, 0.12], [2.16, 0.32]];
    p.body((x) => blobPath(x, headPts), { x: 1.55, y: -0.2, r: 0.75, h });
    p.line(open([[1.08, 0.18], [1.65, 0.15], [2.05, 0.14], [2.18, 0.3]]), { w: 0.03, glow: 0, color: p.pal.dark(h) });
    for (const [x0, y0] of [[1.3, -0.12], [1.18, 0.0], [1.45, 0.0], [1.2, -0.34], [1.38, -0.4]]) p.dot(x0, y0, 0.032, p.pal.dark(h), 0);
    p.eye(1.72, -0.26, 0.07, 0.3);
    for (const [x0, y0] of [[1.62, -0.36], [1.7, -0.38], [1.8, -0.36], [1.86, -0.28]]) p.dot(x0, y0, 0.024, p.pal.accent(h, 70), 0);
    // 등딱지: 둥근 등 위로 용골 혹이 한 줄, 옆에 한 줄 더 보인다
    const domeY = (x0) => -0.8 * sqrt(max(0, 1 - ((x0 + 0.12) / 1.2) ** 2)) + 0.1;
    const dome = Array.from({ length: 13 }, (_, i) => { const x0 = 1.05 - i * 0.195; return [x0, domeY(x0)]; });
    p.body(poly([1.08, 0.24], ...dome, [-1.32, 0.24]), { x: -0.1, y: -0.4, r: 1.2 });
    const knob = (x0, y0, hgt, tone) => p.body(poly([x0 + 0.14, y0 + 0.05], [x0 + 0.02, y0 - hgt], [x0 - 0.14, y0 + 0.05]), { x: x0, y: y0, r: 0.15, w: 0.03, h: h - 6, rim: tone });
    for (let i = 0; i < 5; i++) { const x0 = 0.7 - i * 0.4; knob(x0, domeY(x0) + 0.02, 0.2, p.pal.rim); }
    for (let i = 0; i < 5; i++) { const x0 = 0.75 - i * 0.42; knob(x0, domeY(x0) * 0.5 + 0.08, 0.13, p.pal.mid(h)); }
    p.line((x) => {
      for (let i = 0; i < 4; i++) { const x0 = 0.5 - i * 0.4; x.moveTo(x0, domeY(x0) + 0.05); x.lineTo(x0 + 0.04, 0.2); }
      x.moveTo(0.95, domeY(0.95) * 0.5 + 0.1); x.lineTo(-1.2, domeY(-1.2) * 0.5 + 0.1);
    }, { w: 0.03, glow: 0, color: p.pal.dark(h) });
    // 가장자리 비늘: 뒤쪽은 톱니
    p.body((x) => {
      x.moveTo(1.08, 0.12);
      for (let i = 0; i <= 9; i++) { const x0 = 1.0 - i * 0.24; x.lineTo(x0 - 0.12, 0.32 + (i > 5 ? 0.08 : 0.02)); x.lineTo(x0 - 0.24, 0.22); }
      x.lineTo(-1.32, 0.08); x.closePath();
    }, { x: 0, y: 0.15, r: 1.2, h: h - 10, w: 0.035 });
    flipper(p, [0.65, 0.3], 0.9 + s, 0.62, h, 'mid', 4);
    flipper(p, [-0.75, 0.3], 2.0 - s, 0.55, h, 'mid', 4);
  },

  /** 거대 메기(유럽메기): 넓적한 머리, 긴 수염 둘, 작은 등지느러미, 꼬리까지 이어지는 긴 뒷지느러미 */
  catfish(p, c, t) {
    const pts = smooth(spine(t, 12, 2.45, -2.0, 0.3, 4, (u) => max(0, u - 0.2) ** 1.2 * 1.5), 3);
    const top = (u) => (u < 0.2 ? 0.2 + (u / 0.2) ** 0.6 * 0.4 : 0.6 * (1 - (u - 0.2) / 0.8) ** 1.15 + 0.06);
    const down = (u) => (u < 0.2 ? 0.26 + (u / 0.2) ** 0.7 * 0.3 : 0.56 * (1 - (u - 0.2) / 0.8) ** 1.05 + 0.06);
    const finCol = p.hue - 20;
    // 꼬리지느러미와 긴 뒷지느러미
    const [tx, ty] = pts[pts.length - 1];
    const tw = wave(t, -0.3) * 0.1;
    p.body((x) => {
      x.moveTo(tx + 0.3, ty - 0.06);
      x.quadraticCurveTo(tx - 0.05, ty - 0.5 + tw, tx - 0.55, ty - 0.3 + tw);
      x.quadraticCurveTo(tx - 0.72, ty + 0.05 + tw, tx - 0.52, ty + 0.36 + tw);
      x.quadraticCurveTo(tx - 0.08, ty + 0.52 + tw, tx + 0.3, ty + 0.1);
      x.closePath();
    }, { x: tx, y: ty, r: 0.6, h: finCol, w: 0.035 });
    for (const a of [-0.35, -0.12, 0.1, 0.32]) p.line((x) => { x.moveTo(tx + 0.1, ty); x.lineTo(tx - 0.52, ty + a + tw); }, { w: 0.014, glow: 0, color: p.pal.dark(finCol) });
    const fringe = (u) => (u > 0.42 ? 0.24 * min(1, (u - 0.42) / 0.1) + sin(TAU * t * 2 - u * 30) * 0.015 : 0);
    const anal = band(pts, (u) => top(u) * 0.5, (u) => down(u) + fringe(u));
    p.body((x) => blobPath(x, anal.outline), { x: -0.8, y: 0.4, r: 1.2, h: finCol, w: 0.035 });
    for (let i = Math.round(pts.length * 0.48); i < pts.length - 1; i += 2) {
      const [x0, y0] = anal.bot[i];
      p.line((x) => { x.moveTo(x0, y0); x.lineTo(pts[i][0], pts[i][1] + down(i / (pts.length - 1)) * 0.6); }, { w: 0.014, glow: 0, color: p.pal.dark(finCol) });
    }
    const body = band(pts, top, down);
    p.body((x) => blobPath(x, body.outline), { x: 1, y: -0.3, r: 2.2 });
    // 얼룩무늬와 밝은 배
    for (let i = 0; i < 14; i++) {
      const k = 3 + ((i * 7) % (pts.length - 10));
      const [x0, y0] = pts[k];
      const off = (sin(i * 3.7) * 0.5 - 0.25) * top(k / (pts.length - 1));
      withAlpha(c, 0.45, () => p.fill(oval(x0, y0 + off, 0.12 + (i % 3) * 0.05, 0.07, 0.3), p.pal.dark(p.hue)));
    }
    withAlpha(c, 0.4, () => p.line(open(body.bot.slice(2, -12).map(([x, y]) => [x, y - 0.12])), { w: 0.14, glow: 0, color: p.pal.accent(p.hue, 80) }));
    // 작은 등지느러미, 가슴지느러미(가시), 배지느러미
    const d = pts[9];
    const dy = d[1] - top(9 / (pts.length - 1));
    p.body(poly([d[0] + 0.12, dy + 0.06], [d[0] - 0.02, dy - 0.26], [d[0] - 0.22, dy + 0.08]), { x: d[0], y: dy, r: 0.25, h: finCol, w: 0.035 });
    const fw = wave(t) * 0.08;
    p.body((x) => blobPath(x, [[1.75, 0.28], [1.38, 0.52 + fw], [1.08, 0.56 + fw], [1.45, 0.32]]), { x: 1.4, y: 0.4, r: 0.3, h: finCol, w: 0.03 });
    p.line((x) => { x.moveTo(1.75, 0.28); x.lineTo(1.1, 0.55 + fw); }, { w: 0.03, glow: 0, color: ivory(p) });
    const v = pts[15];
    const vy = v[1] + down(15 / (pts.length - 1));
    p.body((x) => blobPath(x, [[v[0] + 0.15, vy - 0.05], [v[0] - 0.12, vy + 0.18 - fw], [v[0] - 0.26, vy - 0.02]]), { x: v[0], y: vy, r: 0.2, h: finCol, w: 0.03 });
    // 머리: 넓은 입, 작은 눈, 수염
    const [hx, hy] = pts[0];
    p.line(open([[hx + 0.02, hy + 0.05], [hx - 0.25, hy + 0.12], [hx - 0.55, hy + 0.12]]), { w: 0.04, glow: 0, color: p.pal.dark(p.hue) });
    p.eye(hx - 0.35, hy - 0.16, 0.05, 0.3);
    const bw = wave(t, 0.15);
    for (const [k, len] of [[0, 1], [0.3, 0.85]]) {
      const bar = smooth([[hx - 0.42, hy + 0.08], [hx - 0.05 + k * 0.1, hy + 0.32], [hx + 0.05, hy + 0.75 * len + bw * 0.06], [hx - 0.35 + bw * 0.1, hy + 1.05 * len], [hx - 0.85 + bw * 0.12, hy + 1.1 * len + bw * 0.1]], 4);
      p.line(open(bar), { w: 0.045 - k * 0.04, glow: 0.08, color: p.pal.accent(p.hue, 70) });
    }
    for (const dx of [0.05, 0.18, 0.3]) p.line((x) => { x.moveTo(hx - dx, hy + 0.2); x.quadraticCurveTo(hx - dx + 0.04, hy + 0.36, hx - dx - 0.04, hy + 0.48 + bw * 0.03); }, { w: 0.025, glow: 0.04, color: p.pal.accent(p.hue, 70) });
  },
};
