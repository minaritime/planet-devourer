import { TAU, lerp, clamp } from '../util.js';
import { flapAt, bodyHeave } from './flap.js';
import { runAmount, moveAmount } from '../data/gait.js';
import { blobPath, curvePath, ribbon, oval, circle, poly, hsl } from './pen.js';
import { turnAround, stretchAround, mouthInside, teethAlong } from './jaws.js';
import { monsterEye, BONE, FOOT_Y } from './monsterFish.js';
import { bodyMotion, stance, lifted, groundShadow, dust, foreleg, hindleg, horn, alongSpine, backPlates, armorScales } from './kaiju.js';

const { sin, cos, PI } = Math;
const HORN = 'hsl(28 25% 18%)';
/** 3단계 용의 초당 날갯짓 수 */
const SERPENT_WING_HZ = 1.3;
/** 4단계 용의 초당 날갯짓 수(큰 몸이라 느리게) */
const WING_HZ = 0.85;
/** 날 때 몸을 앞으로 숙이는 각도와, 오르내릴 때 더 숙이거나 드는 각도 */
const FLY_PITCH = 0.3;
const CLIMB_PITCH = 0.3;
/** 날갯짓에 맞춰 몸이 오르내리는 높이 */
const FLY_HEAVE = 0.16;
/** 날 때 날개를 더 크게 펴는 몫과 앞으로 기울이는 각도 */
const FLY_SPAN = 0.25;
const FLY_SWEEP = 0.18;
/** 달릴 때 목을 내미는 몫, 꼬리를 드는 몫, 날개를 뒤로 젖히는 각도 */
const RUN_NECK = 0.45;
const RUN_TAIL = 0.6;
const RUN_WING = 0.22;
/** 날 때의 목: 황새처럼 앞으로 뻗는다(머리가 이끈다) */
const FLY_NECK = [[0.55, -0.62], [1.0, -1.05], [1.42, -1.38], [1.9, -1.6]];
const GROUND_NECK = [[0.55, -0.62], [0.95, -1.15], [1.05, -1.65], [1.32, -1.98]];
const lerpPt = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

/** 몸 줄기에서 i번째 마디의 자리와 옆 방향 */
function node(chain, i) {
  const a = chain[Math.max(0, i - 1)];
  const b = chain[Math.min(chain.length - 1, i + 1)];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { x: chain[i][0], y: chain[i][1], nx: -(b[1] - a[1]) / len, ny: (b[0] - a[0]) / len, tx: (a[0] - b[0]) / len, ty: (a[1] - b[1]) / len };
}

function cell(p, v) {
  const { chain } = v;
  const whips = v.grow > 0.5 ? 2 : 1;
  for (let k = 0; k < whips; k++) {
    const pts = chain.map(([x, y], i) => {
      const n = node(chain, i);
      const w = sin(v.t * 14 - i * 0.75 + k * 2) * 0.1 * Math.min(1, i / 5) + (k ? 0.12 : 0) * (i / 8);
      return [x + n.nx * w, y + n.ny * w];
    });
    p.line((c) => curvePath(c, pts), { w: 0.08 - k * 0.02 });
  }
  p.c.save();
  p.c.rotate(v.ang);
  p.c.scale(1, v.face);
  p.body((c) => blobPath(c, [[1.05, 0], [0.7, -0.5], [0, -0.66], [-0.75, -0.42], [-1, 0], [-0.75, 0.42], [0, 0.66], [0.7, 0.5]]), { w: 0.07 });
  for (let i = 0; i < 4; i++) p.line((c) => { c.moveTo(0.55 - i * 0.34, -0.5 + i * 0.03); c.quadraticCurveTo(0.35 - i * 0.34, 0, 0.55 - i * 0.34, 0.5 - i * 0.03); }, { w: 0.03, glow: 0, color: hsl(v.hue, 90, 70, 0.6) });
  p.body(circle(-0.32, 0.05, 0.25), { x: -0.32, r: 0.25, h: v.hue - 30, w: 0.035 });
  p.fill((c) => blobPath(c, [[1.02, 0.05], [0.72, 0.1], [0.62, 0.22 + v.mouth * 0.2], [0.85, 0.3 + v.mouth * 0.2]]), '#1a0b02');
  p.eye(0.5, -0.18, 0.2);
  p.c.restore();
}

/** 뱀에서 용까지 같은 뼈대로 그리고, 자랄수록 부위를 더한다 */
function serpent(p, v, o) {
  const { chain } = v;
  const n = chain.length;
  const width = (u) => o.w * (1 - u * 0.9) * (0.75 + 0.35 * sin(Math.min(1, u * 3.2) * PI * 0.5));

  if (o.wings) wings(p, v, o);
  if (o.light) {
    p.line((c) => curvePath(c, chain), { color: hsl(v.hue, 100, 62, 0.13), w: o.w * 3.6, glow: 0 });
    for (let k = 0; k < 2; k++) {
      const pts = chain.map(([x, y], i) => { const q = node(chain, i); const w = sin(v.t * 2.4 + i * 0.55 + k * PI) * o.w * 1.7 * (i / n); return [x + q.nx * w, y + q.ny * w]; });
      p.line((c) => curvePath(c, pts), { color: hsl(v.hue + (k ? 150 : -20), 100, 76, 0.7), w: 0.05 });
    }
  }
  if (o.legs) {
    for (let k = 0; k < o.legs; k++) {
      const q = node(chain, Math.floor(n * (0.26 + k * (0.42 / o.legs))));
      // 나는 동양 용처럼 다리를 배에 붙여 꼬리 쪽으로 흘리고, 발톱은 뒤로 오므린다(헤엄칠 때도 같음)
      const s = v.face;
      const drift = sin(v.t * 1.6 + k * 1.7) * 0.05;
      const out = -0.55 * o.w * 1.6;
      const kx = q.x + q.nx * s * out - q.tx * (0.3 + drift);
      const ky = q.y + q.ny * s * out - q.ty * (0.3 + drift);
      const back = Math.atan2(-q.ty, -q.tx);
      p.line((c) => { c.moveTo(q.x, q.y); c.lineTo(kx, ky); }, { w: 0.18, color: hsl(v.hue, 70, 40) });
      for (const a of [-0.45, 0, 0.45]) {
        const d = back + a * 0.6 + s * 0.35;
        p.line((c) => { c.moveTo(kx, ky); c.quadraticCurveTo(kx + cos(d) * 0.16, ky + sin(d) * 0.16, kx + cos(d + s * 0.7) * 0.2, ky + sin(d + s * 0.7) * 0.2); }, { w: 0.06, color: '#fff4d6' });
      }
    }
  }
  for (let i = 2; i < n - 1; i += o.finStep) {
    const q = node(chain, i);
    const u = i / n;
    const h = o.fin * (1 - u * 0.7) * (1 + 0.2 * sin(v.t * 4 + i));
    const s = v.face;
    const w = width(u);
    p.body(poly([q.x + q.nx * s * w * 0.8 + q.tx * 0.16, q.y + q.ny * s * w * 0.8 + q.ty * 0.16], [q.x + q.nx * s * (w + h) - q.tx * 0.2, q.y + q.ny * s * (w + h) - q.ty * 0.2], [q.x + q.nx * s * w * 0.8 - q.tx * 0.16, q.y + q.ny * s * w * 0.8 - q.ty * 0.16]), { x: q.x, y: q.y, r: h + w, h: v.hue + o.finHue, w: 0.035 });
  }
  const end = node(chain, n - 1);
  for (const s of [-1, 0, 1]) {
    p.body((c) => c.ellipse(end.x - end.tx * 0.3 + end.nx * s * 0.2, end.y - end.ty * 0.3 + end.ny * s * 0.2, 0.42 * o.tuft, 0.12 * o.tuft, Math.atan2(-end.ty, -end.tx) + s * 0.5, 0, TAU), { x: end.x, y: end.y, r: 0.4, h: v.hue + o.finHue, w: 0.035 });
  }
  const xs = chain.map((q) => q[0]);
  const ys = chain.map((q) => q[1]);
  const mx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const my = (Math.min(...ys) + Math.max(...ys)) / 2;
  p.body((c) => blobPath(c, ribbon(chain, width)), { x: mx, y: my, r: o.len * 0.6, w: 0.05 });
  for (let i = 1; i < n - 2; i++) {
    const q = node(chain, i);
    const w = width(i / n) * 0.82;
    p.line((c) => { c.moveTo(q.x + q.nx * w, q.y + q.ny * w); c.quadraticCurveTo(q.x - q.tx * 0.14, q.y - q.ty * 0.14, q.x - q.nx * w, q.y - q.ny * w); }, { color: hsl(v.hue, 100, 74, 0.5), w: 0.03, glow: 0 });
    if (o.gems && i % 3 === 0) p.dot(q.x, q.y, 0.08 * (1 - i / n / 1.6), hsl(v.hue + 150, 100, 80), 0);
  }
  head(p, v, o);
}

function wings(p, v, o) {
  const q = node(v.chain, Math.floor(v.chain.length * 0.2));
  const flap = sin(v.t * 5) * 0.4;
  const air = v.air ?? 0;
  p.c.save();
  p.c.translate(q.x, q.y);
  p.c.rotate(Math.atan2(q.ty, q.tx));
  p.c.scale(1, v.face);
  for (const back of [true, false]) {
    const k = o.wings * (back ? 0.85 : 1);
    // 날 때는 날갯짓 주기를 따른다: 펴서 내려치고(배 아래까지), 접어서 올린다
    const f = flapAt(v.t, SERPENT_WING_HZ, back ? 0.04 : 0);
    const up = lerp(-1.5 - flap * (back ? 0.7 : 1), -1.6 * f.face, air);
    const span = k * lerp(1, 1 - f.fold * 0.45, air);
    const tips = [[-0.1, up * k], [-0.85 * span, up * 0.92 * k], [-1.45 * span, up * 0.62 * k], [-1.7 * span, up * 0.22 * k]];
    p.body((c) => {
      c.moveTo(0.25, 0); c.lineTo(tips[0][0], tips[0][1]);
      for (let i = 1; i < 4; i++) c.quadraticCurveTo((tips[i - 1][0] + tips[i][0]) / 2 + 0.2, (tips[i - 1][1] + tips[i][1]) / 2 + 0.24, tips[i][0], tips[i][1]);
      c.quadraticCurveTo(-0.8, -0.05, -0.45, 0.05); c.closePath();
    }, { x: -0.5, y: up * 0.5, r: 1.5 * k, h: v.hue + o.finHue + (back ? 10 : 0), w: 0.045 });
    for (const [x, y] of tips) p.line((c) => { c.moveTo(0.1, 0); c.lineTo(x, y); }, { w: 0.045, glow: 0 });
  }
  p.c.restore();
}

function head(p, v, o) {
  const { c } = p;
  const open = 0.08 + v.mouth * 0.34 + v.act * 0.22;
  c.save();
  c.rotate(v.ang);
  c.scale(o.head, v.face * o.head);
  if (o.mane) for (let i = 0; i < 7; i++) {
    const a = PI - 1.1 + i * 0.36;
    const l = 0.75 + 0.18 * sin(v.t * 4 + i * 1.8);
    p.body(poly([-0.1 + cos(a - 0.22) * 0.3, sin(a - 0.22) * 0.42], [-0.15 + cos(a) * (0.42 + l), sin(a) * (0.42 + l * 0.8)], [-0.1 + cos(a + 0.22) * 0.3, sin(a + 0.22) * 0.42]), { x: -0.4, r: 0.8, h: v.hue + o.finHue, w: 0.035 });
  }
  if (o.crown) {
    // 뒤로 젖혀진 뿔 왕관: 큰 뿔 둘과 그 사이 작은 뿔들
    for (const [bx, by, cx, cy, tx, ty, w] of [[-0.3, -0.05, -0.8, 0.05, -1.25, 0.3, 0.13], [0.2, -0.4, -0.45, -0.6, -1.45, -0.35, 0.2], [0.0, -0.35, -0.7, -0.35, -1.65, 0.0, 0.22], [0.42, -0.45, -0.1, -0.75, -0.95, -0.7, 0.13], [-0.15, -0.22, -0.8, -0.12, -1.5, 0.2, 0.16]]) {
      horn(p, [bx, by], [cx, cy], [tx, ty], w);
    }
  }
  for (let i = 0; i < o.horns; i++) {
    const k = 1 - i * 0.24;
    p.body((x) => { x.moveTo(0.02 - i * 0.22, -0.36); x.quadraticCurveTo(-0.25 - i * 0.2, -0.95 * k, -0.85 * k - i * 0.1, -1.05 * k); x.quadraticCurveTo(-0.42 - i * 0.2, -0.72 * k, -0.22 - i * 0.22, -0.3); x.closePath(); }, { x: -0.3, y: -0.7, r: 0.6, h: 46, w: 0.04 });
  }
  const H = [0, 0.1];
  const snout = [1.1, -0.04 - open * 0.12];
  const up = [H, [0.55, 0.06], snout];
  const jawA = open * 1.05;
  const turn = turnAround(H, jawA);
  const skin = stretchAround(H, jawA, -0.3, 0.7);
  const low = [H, [0.5, 0.12], [1.02, 0.06]].map(turn);
  const chin = [[1.08, 0.2], [0.8, 0.3]].map(turn);
  const throat = [[0.3, 0.4], [-0.15, 0.3]].map(skin);
  mouthInside(p, up, low, v.hue);
  // 머리와 아래턱을 한 윤곽선으로
  p.body((x) => {
    x.moveTo(...H); x.quadraticCurveTo(...up[1], ...snout);
    x.quadraticCurveTo(1.18, -0.3 - open * 0.08, 0.9, -0.36);
    x.quadraticCurveTo(0.5, -0.42, 0.1, -0.56);
    x.quadraticCurveTo(-0.45, -0.56, -0.55, -0.1);
    x.quadraticCurveTo(-0.5, 0.25, ...throat[1]);
    x.quadraticCurveTo(...throat[0], ...chin[1]);
    x.quadraticCurveTo(...chin[0], ...low[2]);
    x.quadraticCurveTo(...low[1], ...H);
    x.closePath();
  }, { x: 0.2, y: -0.1, r: 0.85, w: 0.05 });
  // 이빨: 뿌리는 제 턱 속에 숨고, 끝은 반대쪽 턱 위로 겹친다
  teethAlong(p, low, { n: 4, size: 0.11, fangs: [2], fangScale: o.fierce ? 2.2 : 1.75, side: -1, shift: 0.5 });
  teethAlong(p, up, { n: 5, size: 0.12, fangs: [3], fangScale: o.fierce ? 2.4 : 1.75, side: 1 });
  // 주둥이 위 비늘 줄과 콧구멍
  for (let i = 0; i < 3; i++) p.line((x) => x.arc(0.45 + i * 0.16, -0.36 + i * 0.02, 0.08, 0.3, PI - 0.3), { color: hsl(v.hue, 100, 82, 0.35), w: 0.022, glow: 0 });
  p.dot(0.98, -0.24 - open * 0.1, 0.03, hsl(v.hue, 70, 20), 0);
  if (o.whisker) for (const s of [-1, 1]) {
    p.line((x) => { x.moveTo(0.9, -0.1); x.bezierCurveTo(0.9, 0.5 * s - 0.1, 0.1, 0.6 * s + sin(v.t * 3) * 0.2, -0.9, 0.75 * s + sin(v.t * 3 + 1) * 0.25); }, { w: 0.045 });
  }
  if (o.fierce) monsterEye(p, [0.3, -0.24], 0.12, v.hue);
  else p.eye(0.28, -0.22, 0.16);
  c.restore();
}

/** 2차 곡선 위 u 자리 */
const quadAt = (a, c, b, u) => [0, 1].map((k) => (1 - u) * (1 - u) * a[k] + 2 * (1 - u) * u * c[k] + u * u * b[k]);

/**
 * 치켜든 거대한 박쥐 날개. 팔뼈가 위로 솟아 손목에서 손가락뼈가 펼쳐지고,
 * 뼈 사이 막은 깊게 파였으며 가장자리가 찢겨 있다. far 면 건너편 날개.
 */
function dragonWing(p, v, root, k, far) {
  const { c } = p;
  const air = v.air ?? 0;
  const lag = far ? 0.03 : 0;
  // 땅에서는 숨쉬듯 조금만. 날 때는 팔과 날개 끝이 조금 어긋나게(끝이 늦게) 쓸어내린다
  const arm = flapAt(v.t, WING_HZ, lag);
  const tipF = flapAt(v.t, WING_HZ, lag + 0.07);
  const fA = lerp(1, arm.face, air);
  const fT = lerp(1, tipF.face, air);
  const fold = arm.fold * air;
  const map = ([x, y]) => [x, y * lerp(fA, fT, Math.min(1, Math.hypot(x, y) / 2.4))];
  c.save();
  c.translate(...root);
  // 날 때 날개는 조금 앞으로 기울여(내려칠 때 앞으로 쓸어내림) 더 크게 편다
  // 달릴 때는 날개를 반쯤 들어 뒤로 젖혀 균형을 잡는다
  const run = runAmount(v.speed) * moveAmount(v.speed) * (1 - air);
  c.rotate(sin(v.t * 1.3) * 0.05 * (1 - air) - FLY_SWEEP * air - RUN_WING * run + fold * 0.2 + (far ? -0.18 : 0));
  c.scale(k * (1 + FLY_SPAN * air), k * (1 + FLY_SPAN * air));
  // 올려칠 때는 손목을 접어 날개를 좁힌다
  const elbow = lerpPt([-0.5, -0.95], [-0.62, -0.82], fold);
  const wrist = lerpPt([-0.05, -1.8], [-0.5, -1.45], fold);
  const tips = [[-1.0, -2.1], [-1.95, -1.65], [-2.4, -0.8], [-1.8, -0.05]].map((t) => {
    const w0 = [-0.05, -1.8];
    const keep = 1 - fold * 0.5;
    return [wrist[0] + (t[0] - w0[0]) * keep - fold * 0.15, wrist[1] + (t[1] - w0[1]) * keep];
  });
  const back = [-0.6, 0.2];
  const edge = [];
  tips.forEach((t, i) => {
    const nxt = tips[i + 1] ?? back;
    const mid = [(t[0] + nxt[0]) / 2, (t[1] + nxt[1]) / 2];
    const ctrl = [mid[0] + (wrist[0] - mid[0]) * 0.38, mid[1] + (wrist[1] - mid[1]) * 0.38];
    for (let j = 0; j < 8; j++) {
      const q = quadAt(t, ctrl, nxt, j / 8);
      const tear = j % 2 ? 0.06 : 0;
      edge.push(map([q[0] + (wrist[0] - q[0]) * tear, q[1] + (wrist[1] - q[1]) * tear]));
    }
  });
  const E = map(elbow);
  const W = map(wrist);
  const T = tips.map(map);
  const path = (x) => {
    x.moveTo(0.2, 0.05); x.lineTo(...E); x.lineTo(...W);
    edge.forEach((q) => x.lineTo(...q));
    x.lineTo(...map(back)); x.closePath();
  };
  const h = v.hue - 35;
  p.body(path, { x: -1.0, y: -1.2 * fA, r: 1.6, h, w: 0.04 });
  if (far) p.fill(path, 'rgba(0,0,0,.35)');
  const bone = hsl(v.hue, 55, far ? 40 : 66);
  p.line((x) => { x.moveTo(0.1, 0); x.lineTo(...E); x.lineTo(...W); }, { w: 0.12, color: bone });
  for (const t of T) p.line((x) => { x.moveTo(...W); x.lineTo(...t); }, { w: 0.045, color: bone, glow: 0 });
  p.fill(poly(map([wrist[0] - 0.06, wrist[1]]), map([wrist[0] + 0.18, wrist[1] - 0.28]), map([wrist[0] + 0.08, wrist[1] + 0.05])), BONE);
  c.restore();
}

/** 가슴과 목 아래 비늘 틈으로 비치는 불빛. 입을 벌릴수록 밝아진다 */
function innerFire(p, v, cracks) {
  const a = 0.25 + 0.15 * sin(v.t * 3) + v.mouth * 0.45 + v.act * 0.2;
  for (const [x0, y0, x1, y1] of cracks) p.line((c) => { c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + 0.06, (y0 + y1) / 2, x1, y1); }, { color: hsl(22, 100, 62, a), w: 0.05, glow: 0.2 });
}

/**
 * 4단계: 밀라보레아스를 참고한 용 괴수. 뒤로 젖혀진 뿔 왕관, 높이 솟은 긴 목,
 * 치켜든 찢긴 날개, 굵은 네 다리와 큰 발톱, 비늘 틈으로 비치는 가슴속 불, 긴 꼬리.
 */
function dragonKaiju(p, v) {
  const air = v.air ?? 0;
  // 걸음에 따른 몸 출렁임과 기울기(날 때의 기울기는 아래에서 따로)
  const m = bodyMotion(v, -0.2, -0.4, 0);
  const run = m.run * (1 - air);
  stance(p, v, 0.7);
  groundShadow(p, -0.6, 3, v.air);
  // 날 때: 몸을 앞으로 숙여 눕히고(오르내리는 만큼 더), 날갯짓과 반대로 몸이 오르내린다
  const pitch = air * (FLY_PITCH + clamp(sin(v.ang), -1, 1) * CLIMB_PITCH * Math.min(1, v.speed));
  const heave = air * bodyHeave(v.t, WING_HZ, FLY_HEAVE);
  p.c.save();
  p.c.translate(-0.2, -0.4 + heave);
  p.c.rotate(pitch);
  p.c.translate(0.2, 0.4);
  const tw = (u) => 0.44 * (1 - u * 0.88);
  const tail = [];
  for (let j = 0; j <= 12; j++) {
    const u = j / 12;
    const sway = sin(v.t * 1.8 - u * 3) * 0.1 * u;
    const hang = Math.min(FOOT_Y - 0.08, -0.45 + u * 1.15 - u * u * u * 0.45 + sway);
    // 날 때 꼬리는 뒤로 곧게 뻗어 균형을 잡는다(숙인 만큼 몸 기준으로는 아래로)
    const fly = -0.45 + u * 2.7 * Math.tan(pitch) + u * u * 0.2 + sway;
    // 달릴 때도 꼬리를 땅에서 들어 뒤로 뻗는다(균형)
    tail.push([-1.0 - u * 2.7, lerp(hang, fly, Math.max(air, run * RUN_TAIL))]);
  }
  // 달릴 때는 목을 낮춰 앞으로 내민다(머리가 이끈다)
  const neckK = Math.max(air, run * RUN_NECK);
  const neck = GROUND_NECK.map((q, i) => lerpPt(q, FLY_NECK[i], neckK));
  const nw = (u) => 0.46 - u * 0.2;
  const torso = [[1.0, -0.5], [0.65, -1.05], [-0.1, -1.12], [-0.85, -0.88], [-1.22, -0.38], [-0.95, 0.12], [-0.25, 0.22], [0.5, 0.2], [0.98, -0.1]];
  const neckTop = [lerpPt([1.12, -1.82], [1.72, -1.74], neckK), lerpPt([0.86, -1.5], [1.3, -1.52], neckK), lerpPt([0.72, -1.15], [0.85, -1.2], neckK)];
  const spine = [...neckTop, [0.3, -1.08], [-0.15, -1.1], [-0.6, -1.0], [-1.0, -0.72], ...[2, 4, 6, 8, 10].map((j) => [tail[j][0], tail[j][1] - tw(j / 12) * 0.8])];
  const fire = [[[1.0, -1.6, 1.22, -1.75], [1.5, -1.3, 1.74, -1.42]], [[0.95, -1.25, 1.18, -1.38], [1.12, -1.02, 1.36, -1.14]]]
    .map(([g, f]) => g.map((x, i) => lerp(x, f[i], neckK)));
  lifted(p, m, () => {
    dragonWing(p, v, [0.35, -0.85], 1.2, true);
    const end = tail[12];
    for (const a of [-0.5, 0.4]) p.fill(poly([end[0] + 0.1, end[1] - 0.05], [end[0] - 0.45, end[1] + a * 0.5], [end[0] + 0.1, end[1] + 0.05]), HORN);
    backPlates(p, v, alongSpine(spine, (u) => 0.14 + 0.12 * sin(PI * (0.1 + u * 0.9))), v.hue - 25);
    p.body((c) => blobPath(c, ribbon(tail, tw)), { x: -2, y: 0.2, r: 1.4, w: 0.05 });
  });
  const feet = [
    foreleg(p, v, { at: [0.72, -0.18], k: 1.12, foot: 'LF', m, far: true }),
    hindleg(p, v, { at: [-0.58, -0.25], k: 1.12, foot: 'LH', m, far: true }),
  ];
  lifted(p, m, () => {
    p.body((c) => blobPath(c, ribbon(neck, nw)), { x: 0.9, y: -1.2, r: 0.9, w: 0.05 });
    p.body((c) => blobPath(c, torso), { x: -0.2, y: -0.4, r: 1.3, w: 0.06 });
    armorScales(p, v, [[0.2, -0.75], [-0.25, -0.8], [-0.7, -0.65], [-0.05, -0.45], [-0.5, -0.42], [-0.9, -0.25]], 0.16);
    innerFire(p, v, [...fire, [0.92, -0.85, 1.12, -0.92], [0.75, -0.45, 0.98, -0.5], [0.5, -0.15, 0.78, -0.12]]);
  });
  feet.push(hindleg(p, v, { at: [-0.72, -0.2], k: 1.18, foot: 'RH', m }));
  feet.push(foreleg(p, v, { at: [0.58, -0.12], k: 1.15, foot: 'RF', m }));
  // 가까운 날개는 다리 앞에 그린다(내려치면 배 아래로 내려와 다리를 가린다)
  lifted(p, m, () => dragonWing(p, v, [0.1, -0.8], 1.3, false));
  lifted(p, m, () => {
    const top = neck[3];
    p.c.save();
    p.c.translate(top[0] + 0.08, top[1] - 0.02);
    // 머리는 땅에서 조금 숙이고, 날 때는 앞을 본다(몸을 숙인 만큼 되돌린다)
    head(p, { ...v, ang: lerp(lerp(0.35, 0.2, run), 0.08, air) - pitch, face: 1 }, { head: 1.1, horns: 0, crown: true, fierce: true, finHue: -35 });
    p.c.restore();
  });
  dust(p, v, feet);
  p.c.restore();
  p.c.restore();
}

export function drawFlagellate(p, v, form) {
  if (form === 0) return cell(p, v);
  const s = v.sub;
  // 2단계: 뿔도 다리도 없는 기본 바다뱀, 3단계: 형상이 보이는 용, 4단계: 네 발로 선 용 괴수
  if (form === 1) return serpent(p, v, { len: 4, w: 0.42, fin: 0.16 + s * 0.05, finStep: 3, finHue: -28, tuft: 0.7, head: 0.86, horns: 0, legs: 0 });
  if (form === 2) return serpent(p, v, { len: 6, w: 0.46, fin: 0.34 + s * 0.05, finStep: 2, finHue: -36, tuft: 1.2, head: 1, horns: 1 + (s > 0), mane: true, whisker: true, legs: 2 + (s > 1 ? 2 : 0), wings: 0.8 + s * 0.22 });
  if (form === 3) return dragonKaiju(p, v);
  const { c } = p;
  const g = c.createRadialGradient(0, 0, 0.2, 0, 0, 3);
  g.addColorStop(0, hsl(v.hue, 100, 70, 0.5)); g.addColorStop(1, 'transparent');
  p.fill(circle(0, 0, 3), g);
  serpent(p, v, { len: 9, w: 0.5, fin: 0.55, finStep: 1, finHue: 150, tuft: 2, head: 1.18, horns: 3, mane: true, whisker: true, legs: 4, wings: 1.6, light: true, gems: true });
  const bx = cos(v.ang + PI) * 0.5;
  const by = sin(v.ang + PI) * 0.5;
  for (let i = 0; i < 2; i++) p.line(oval(bx, by, 1.45 + i * 0.3, 0.5 + i * 0.12, v.ang + PI / 2 + v.t * (i ? -0.2 : 0.2)), { color: hsl(v.hue + i * 20, 100, 84, 0.75), w: 0.05 });
  for (let i = 0; i < 10; i++) { const a = v.t * 0.7 + i * 0.63; p.dot(bx + cos(a) * 1.9, by + sin(a) * 1.9, 0.05 + 0.03 * sin(v.t * 5 + i), '#fff', 0); }
}
