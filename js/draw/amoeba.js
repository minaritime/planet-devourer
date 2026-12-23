import { TAU } from '../util.js';
import { blobPath, oval, circle, poly, hsl } from './pen.js';
import { monsterFish } from './monsterFish.js';

const { sin, cos, exp, PI } = Math;

/** 삼킨 먹이가 몸속에 잠깐 비친다 */
function swallowed(p, v, spread) {
  v.bits.forEach((b, i) => {
    const a = i * 2.4 + v.t * 0.7;
    const d = spread * (0.35 + 0.25 * sin(i * 1.7 + v.t));
    p.dot(cos(a) * d - 0.1, sin(a) * d, 0.1 * b.life, hsl(b.hue, 90, 66, 0.85 * b.life), 0);
  });
}

function drop(p, v) {
  const n = 40;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const near = Math.min(a, TAU - a);
    let r = 1 + 0.08 * sin(3 * a + v.t * 1.7) + 0.06 * sin(5 * a - v.t * 2.3) + 0.03 * sin(8 * a + v.t * 3.1);
    r += (0.12 + 0.2 * v.grow) * Math.max(0, sin(4 * a + v.t * 0.8)) ** 4;
    r -= v.mouth * 0.62 * exp(-((near / 0.42) ** 2));
    pts.push([cos(a) * r * (1 + v.speed * 0.1), sin(a) * r * (1 - v.speed * 0.08)]);
  }
  p.body((c) => blobPath(c, pts), { r: 1.1, w: 0.07 });
  p.line((c) => c.arc(0, 0, 0.82, 3.5, 4.6), { color: 'rgba(255,255,255,.5)', w: 0.05, glow: 0 });
  swallowed(p, v, 0.9);
  const nx = -0.32 + sin(v.t * 0.9) * 0.06;
  p.body(circle(nx, 0.12, 0.34), { x: nx, y: 0.12, r: 0.34, h: v.hue + 60, w: 0.04 });
  p.dot(nx + 0.04, 0.1, 0.12, hsl(v.hue + 60, 100, 82), 0.2);
  const eyes = v.grow > 0.55 ? [[0.42, -0.3, 0.2], [0.12, -0.56, 0.12]] : [[0.4, -0.26, 0.21]];
  for (const [x, y, r] of eyes) p.eye(x, y, r);
}

function livingHole(p, v) {
  const { c } = p;
  const halo = c.createRadialGradient(0, 0, 0.6, 0, 0, 2.7);
  halo.addColorStop(0, hsl(v.hue, 100, 60, 0.55)); halo.addColorStop(0.4, hsl(v.hue + 60, 100, 50, 0.16)); halo.addColorStop(1, 'transparent');
  p.fill(circle(0, 0, 2.7), halo);
  const disk = (from, to) => {
    for (let i = 0; i < 8; i++) {
      const r = 1.2 + i * 0.17;
      p.line((x) => x.ellipse(0, 0, r, r * 0.3, -0.24 + sin(v.t * 0.5) * 0.05, from, to), { color: hsl(v.hue + i * 14, 100, 80 - i * 6, 0.85 - i * 0.09), w: 0.1, glow: i < 3 ? 0.1 : 0 });
    }
  };
  disk(PI, TAU);
  p.fill(circle(0, 0, 1), '#000');
  p.line(circle(0, 0, 1.03), { color: hsl(v.hue, 100, 86), w: 0.05 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU - v.t * 0.5;
    const r = 0.94 - v.mouth * 0.08;
    p.fill(poly([cos(a - 0.1) * r, sin(a - 0.1) * r], [cos(a) * (r - 0.26), sin(a) * (r - 0.26)], [cos(a + 0.1) * r, sin(a + 0.1) * r]), hsl(v.hue, 70, 88, 0.55));
  }
  p.fill(oval(0, -0.05, 0.44, 0.2 + 0.03 * sin(v.t * 2)), hsl(v.hue, 100, 72));
  p.fill(oval(0.06, -0.05, 0.08, 0.2), '#000');
  disk(0, PI);
  for (let i = 0; i < 14; i++) { const a = i * 0.45 + v.t * (1.5 - i * 0.05); const r = 1.3 + (i % 7) * 0.17; const x = cos(a) * r; const y = sin(a) * r * 0.3 - x * 0.24; if (sin(a) > 0) p.dot(x, y, 0.045, '#fff', 0); }
}

export function drawAmoeba(p, v, form) {
  if (form === 0) return drop(p, v);
  // 2단계: 기본 부위만 있는 작은 물고기, 3단계: 형상이 보이는 물고기(걷는 다리), 4단계: 조금 뒤틀리고 괴물 요소가 붙은 물고기
  if (form === 1) {
    return monsterFish(p, v, { shape: 'small', basic: true, eye: 0.19, tooth: 0.1, fang: 1, spikes: 3, spikeLen: 0.16 + v.sub * 0.03, teeth: 4, dots: 0, plates: 0, legs: 0, lure: false, extraEyes: [] });
  }
  if (form === 2) {
    return monsterFish(p, v, { shape: 'fish', eye: 0.16, tooth: 0.14, fang: 1.6, spikes: 6 + v.sub, spikeLen: 0.3 + v.sub * 0.06, teeth: 5, dots: 4 + v.sub, plates: 0, legs: 2 + (v.sub > 0 ? 2 : 0), lure: false, extraEyes: [] });
  }
  if (form === 3) {
    return monsterFish(p, v, { shape: 'twisted', eye: 0.16, tooth: 0.16, fang: 2.5, spikes: 9 + v.sub, spikeLen: 0.5, teeth: 6, dots: 8, plates: 3, legs: 3, lure: true, extraEyes: [[0.36, -0.55, 0.075], [0.14, -0.66, 0.055], [-0.25, -0.6, 0.08], [-0.95, -0.36, 0.055], [0.02, 0.42, 0.06]] });
  }
  return livingHole(p, v);
}
