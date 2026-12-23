import { TAU } from '../util.js';
import { blobPath, ribbon, oval, circle, poly, hsl } from './pen.js';
import { monsterFish, monsterEye, FOOT_Y } from './monsterFish.js';
import { turnAround, stretchAround, mouthInside, teethAlong } from './jaws.js';
import { gait, stance, groundShadow, dust, limb, alongSpine, backPlates, armorScales } from './kaiju.js';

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

/** 몸을 b만큼 들썩인 채 그린다(걸음에 맞춰 몸통만 오르내린다) */
function lifted(p, b, draw) {
  p.c.save();
  p.c.translate(0, b);
  draw();
  p.c.restore();
}

/** 물고기 괴수의 머리: 한 윤곽선의 머리와 아래턱, 앞으로 나온 주걱턱, 작고 매서운 눈 */
function fishKaijuHead(p, v) {
  const open = 0.08 + v.mouth * 0.5 + v.act * 0.3;
  const H = [0.95, 0.04];
  const jawA = open * 0.5;
  const turn = turnAround(H, jawA);
  const skin = stretchAround(H, jawA, 0.55, 1.35);
  const snout = [2.02, -0.1 - open * 0.08];
  const up = [H, [1.45, 0.02], snout];
  const low = [H, [1.5, 0.2], [2.12, 0.08]].map(turn);
  const chin = [[2.2, 0.34], [1.8, 0.58]].map(turn);
  const throat = [[1.2, 0.6], [0.62, 0.48]].map(skin);
  mouthInside(p, up, low, v.hue);
  p.body((c) => {
    c.moveTo(...H); c.quadraticCurveTo(...up[1], ...snout);
    c.quadraticCurveTo(2.12, -0.42, 1.7, -0.62);
    c.quadraticCurveTo(1.2, -0.84, 0.6, -0.74);
    c.quadraticCurveTo(0.4, -0.2, ...throat[1]);
    c.quadraticCurveTo(...throat[0], ...chin[1]);
    c.quadraticCurveTo(...chin[0], ...low[2]);
    c.quadraticCurveTo(...low[1], ...H);
    c.closePath();
  }, { x: 1.3, y: -0.25, r: 1.05, w: 0.06 });
  armorScales(p, v, [[1.05, -0.55], [1.3, -0.6], [1.55, -0.55], [1.2, -0.35]], 0.11);
  // 아가미: 숨쉴 때마다 빛이 샌다
  const breath = 0.45 + 0.35 * sin(v.t * 2);
  for (let i = 0; i < 3; i++) {
    const x = 0.66 + i * 0.12;
    p.line((c) => { c.moveTo(x + 0.06, -0.48); c.quadraticCurveTo(x - 0.08, -0.1, x + 0.05, 0.3); }, { color: hsl(v.hue + 40, 100, 75, breath), w: 0.04, glow: 0.1 });
  }
  teethAlong(p, low, { n: 6, from: 0.35, size: 0.12, fangs: [4], fangScale: 1.9, side: -1, shift: 0.5 });
  teethAlong(p, up, { n: 7, from: 0.35, size: 0.13, fangs: [5], fangScale: 2, side: 1 });
  p.dot(1.92, -0.34 - open * 0.06, 0.035, hsl(v.hue, 70, 18), 0);
  monsterEye(p, [1.42, -0.46 - open * 0.05], 0.12, v.hue);
}

/**
 * 4단계: 네 발로 땅을 짚은 물고기 괴수. 물고기 머리와 꼬리지느러미는 남기고,
 * 굵은 다리, 빛나는 등판, 갑옷 비늘, 땅에 끌리는 무거운 꼬리를 더했다.
 */
function fishKaiju(p, v) {
  const { bob } = gait(v);
  stance(p, v, 0.8);
  groundShadow(p, -0.6, 2.8);
  const tw = (u) => 0.44 * (1 - u * 0.82);
  const tail = [];
  for (let j = 0; j <= 10; j++) {
    const u = j / 10;
    tail.push([-0.9 - u * 2.3, Math.min(FOOT_Y - 0.08, -0.35 + u * 0.92 - u * u * 0.05 + sin(v.t * 2 - u * 3) * 0.08 * u)]);
  }
  const torso = [[0.8, -0.55], [0.4, -0.98], [-0.25, -1.12], [-0.9, -0.9], [-1.3, -0.45], [-1.2, 0.15], [-0.7, 0.48], [0.05, 0.58], [0.65, 0.48], [0.95, 0.02]];
  const spine = [[0.5, -0.8], [0.15, -1.0], [-0.25, -1.04], [-0.65, -0.94], [-1.0, -0.72], ...[2, 4, 6, 8].map((j) => [tail[j][0], tail[j][1] - tw(j / 10) * 0.8])];
  lifted(p, bob, () => {
    const [tx, ty] = tail[10];
    const flap = sin(v.t * 2.4) * 0.08;
    p.body((c) => { c.moveTo(tx + 0.15, ty - 0.1); c.lineTo(tx - 0.55, ty - 0.75 + flap); c.lineTo(tx - 0.35, ty - 0.2); c.lineTo(tx - 0.62, ty + 0.25 + flap); c.lineTo(tx + 0.15, ty + 0.12); c.closePath(); }, { x: tx - 0.3, y: ty, r: 0.6, h: v.hue + 30, w: 0.04 });
    backPlates(p, v, alongSpine(spine, (u) => 0.3 + 0.42 * sin(PI * (0.15 + u * 0.85))), v.hue + 40);
    p.body((c) => blobPath(c, ribbon(tail, tw)), { x: -2, y: 0.2, r: 1.4, w: 0.05 });
  });
  const feet = [];
  feet.push(limb(p, v, { hip: [0.65, 0.15], thick: 0.22, phase: PI, far: true, knee: -0.6 }));
  feet.push(limb(p, v, { hip: [-0.7, 0.05], thick: 0.26, phase: 0, far: true }));
  lifted(p, bob, () => {
    p.body((c) => blobPath(c, torso), { x: -0.2, y: -0.3, r: 1.4, w: 0.06 });
    p.fill((c) => c.ellipse(-0.2, 0.36, 0.85, 0.16, -0.05, 0, TAU), hsl(v.hue + 20, 90, 80, 0.16));
    armorScales(p, v, [[0.2, -0.7], [-0.2, -0.8], [-0.6, -0.72], [-0.95, -0.5], [0.0, -0.4], [-0.4, -0.45], [-0.8, -0.2], [0.3, -0.3]], 0.16);
    swallowed(p, v, 0.5);
  });
  feet.push(limb(p, v, { hip: [-0.85, 0.08], thick: 0.28, phase: PI }));
  feet.push(limb(p, v, { hip: [0.5, 0.18], thick: 0.24, phase: 0, knee: -0.6, fin: v.hue + 30 }));
  lifted(p, bob, () => fishKaijuHead(p, v));
  dust(p, v, feet);
  p.c.restore();
}

export function drawAmoeba(p, v, form) {
  if (form === 0) return drop(p, v);
  // 2단계: 기본 부위만 있는 작은 물고기, 3단계: 형상이 보이는 물고기(걷는 다리), 4단계: 네 발로 선 물고기 괴수
  if (form === 1) {
    return monsterFish(p, v, { shape: 'small', basic: true, eye: 0.19, tooth: 0.1, fang: 1, spikes: 3, spikeLen: 0.16 + v.sub * 0.03, teeth: 4, dots: 0, plates: 0, legs: 0 });
  }
  if (form === 2) {
    return monsterFish(p, v, { shape: 'fish', eye: 0.16, tooth: 0.14, fang: 1.6, spikes: 6 + v.sub, spikeLen: 0.3 + v.sub * 0.06, teeth: 5, dots: 4 + v.sub, plates: 0, legs: 2 + (v.sub > 0 ? 2 : 0) });
  }
  if (form === 3) return fishKaiju(p, v);
  return livingHole(p, v);
}
