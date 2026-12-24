import { lerp } from '../util.js';
import { blobPath, ribbon, hsl } from './pen.js';
import { FOOT_Y, monsterEye } from './monsterFish.js';
import { turnAround, mouthInside, teethAlong } from './jaws.js';
import { groundShadow, dust, capsule, part, foot, horn, alongSpine } from './kaiju.js';
import { moveAmount, gaitHz } from '../data/gait.js';
import { TITAN } from '../data/titanShape.js';

/**
 * 아메바의 마지막 모습(나라): 두 발로 선 거대한 바다 괴수(사용자 결정 12/24 "웅장하고 거대한 괴수, 창작").
 * 상체를 조금 숙여 세우고, 기둥 같은 두 다리로 서며, 무거운 꼬리를 땅에 끈다. 머리는 작게 높이 들고,
 * 등에는 목덜미부터 꼬리 끝까지 빛나는 결정 가시, 목에는 빛나는 아가미, 머리에는 뒤로 젖힌 왕관 뿔.
 * 몸 반지름 1, 앞이 +x, 발바닥은 FOOT_Y.
 */
const { sin, cos, PI, hypot, atan2, acos, min, max } = Math;

/** 무거운 두 발 걸음: 땅을 딛는 비율, 보폭, 드는 높이, 발 디딜 때 몸이 내려앉는 깊이 */
const STEP = { duty: 0.65, len: 0.75, lift: 0.22, sink: 0.05 };
const THIGH = 0.95;
const SHIN = 0.85;
const frac = (x) => x - Math.floor(x);
const smooth = (q) => q * q * (3 - 2 * q);

/** 몸통 앞(가슴, 배) 윤곽. 배 비늘 띠도 이 선을 따른다 */
const FRONT = [[0.85, -2.5], [1.05, -2.1], [1.2, -1.6], [1.08, -1.0], [0.78, -0.42], [0.25, -0.02]];
/** 등줄기(목덜미에서 엉덩이까지). 결정 가시가 여기서 솟는다 */
const BACK = [[0.02, -2.86], [-0.48, -2.45], [-0.85, -1.85], [-1.0, -1.15], [-0.95, -0.55]];
/** 상체를 엉덩이를 축으로 앞으로 숙인다(수치는 data/titanShape.js) */
const LEAN = TITAN.lean;
const HIP = TITAN.hip;

/** 엉덩이에서 발목까지 두 마디. 무릎은 앞으로 꺾인다 */
function kneeOf(hip, at) {
  const dx = at[0] - hip[0];
  const dy = at[1] - hip[1];
  const d = min(hypot(dx, dy), THIGH + SHIN - 0.01);
  const base = atan2(dy, dx);
  const bend = acos(max(-1, min(1, (THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d))));
  return [hip[0] + THIGH * cos(base - bend), hip[1] + THIGH * sin(base - bend)];
}

/** 걸음 주기 u 에서 한 발의 자리 */
function stepOf(u, mv) {
  if (u < STEP.duty) return { dx: STEP.len * (0.5 - u / STEP.duty) * mv, lift: 0 };
  const q = (u - STEP.duty) / (1 - STEP.duty);
  return { dx: STEP.len * (-0.5 + smooth(q)) * mv, lift: sin(PI * q) * STEP.lift * mv };
}

/** 기둥 같은 다리: 거대한 넓적다리, 굵은 정강이, 땅을 누르는 넓은 발. 발 x 를 돌려준다 */
function leg(p, v, hip, u, mv, far) {
  const s = stepOf(u, mv);
  const fx = hip[0] + 0.2 + s.dx;
  const fy = FOOT_Y - s.lift;
  const ankle = [fx - 0.12, fy - 0.22];
  const knee = kneeOf(hip, ankle);
  foot(p, v, ankle, fx, fy, 1.8, far);
  part(p, v, capsule(knee, ankle, 0.36, 0.3), far, 0.5);
  part(p, v, capsule(hip, knee, 0.5, 0.38), far, 0.75);
  // 무릎 갑옷과 넓적다리 근육 선
  p.line((c) => c.arc(knee[0] + 0.05, knee[1] - 0.02, 0.26, -1.2, 0.9), { color: hsl(v.hue, 60, 75, far ? 0.15 : 0.35), w: 0.035, glow: 0 });
  p.line((c) => c.arc(hip[0] + 0.1, hip[1] + 0.3, 0.42, 0.5, 2.1), { color: hsl(v.hue, 70, 18, 0.55), w: 0.035, glow: 0 });
  return fx;
}

/** 팔: 굵은 위팔, 앞으로 내민 손과 갈고리 발톱 셋. 뱉을 때(act) 앞으로 뻗는다 */
/** 내리치기(v.swipe 1 → 0): 앞발을 치켜들었다가 아래로 내리찍는다. 손목이 움직일 높이 */
function swipeLift(swipe) {
  if (!swipe) return 0;
  const q = 1 - swipe;
  const env = min(1, swipe * 3);
  return (q < 0.35 ? -0.6 * sin((PI / 2) * (q / 0.35)) : -0.6 + 1.15 * smooth(min(1, (q - 0.35) / 0.25))) * env;
}

function arm(p, v, sh, far) {
  const sway = sin(v.t * 1.3 + (far ? 1.1 : 0)) * 0.05;
  const reach = v.act * 0.25;
  const lift = swipeLift(v.swipe ?? 0) * (far ? 0.6 : 1);
  const elbow = [sh[0] + 0.3 + reach * 0.4 - lift * 0.15, sh[1] + 0.42 + sway + lift * 0.45];
  const wrist = [elbow[0] + 0.45 + reach - lift * 0.1, elbow[1] - 0.05 - reach * 0.5 + sway + lift * 0.6];
  part(p, v, capsule(elbow, wrist, 0.2, 0.15), far, 0.3);
  part(p, v, capsule(sh, elbow, 0.3, 0.2), far, 0.4);
  const claw = far ? 'hsl(40 20% 58%)' : 'hsl(40 40% 86%)';
  [-0.09, 0, 0.09].forEach((d, i) => {
    const x = wrist[0] + 0.1;
    const y = wrist[1] + d;
    const s = i === 1 ? 1.15 : 1;
    p.fill((c) => { c.moveTo(x - 0.04, y - 0.05 * s); c.quadraticCurveTo(x + 0.26 * s, y - 0.02, x + 0.22 * s, y + 0.18 * s); c.quadraticCurveTo(x + 0.12 * s, y + 0.04, x - 0.04, y + 0.05 * s); c.closePath(); }, claw);
  });
}

/** 등의 결정 가시 하나: 끝이 갈라진 날카로운 수정 조각 */
function shard(p, v, { x, y, nx, ny, s }, i, hue, far) {
  const at = (a, b) => [x - ny * a * s + nx * b * s, y + nx * a * s + ny * b * s];
  const pts = [at(-0.26, -0.05), at(-0.2, 0.5), at(-0.36, 0.62), at(-0.06, 1), at(0.08, 0.6), at(0.2, 0.68), at(0.24, -0.05)];
  const path = (c) => { pts.forEach((q, j) => (j ? c.lineTo(...q) : c.moveTo(...q))); c.closePath(); };
  const pulse = 0.55 + 0.45 * sin(v.t * 2 - i * 0.45);
  const g = p.c.createLinearGradient(x, y, ...at(0, 1));
  g.addColorStop(0, hsl(hue, 60, far ? 14 : 22));
  g.addColorStop(0.5, hsl(hue, 90, (far ? 32 : 46) + pulse * 10));
  g.addColorStop(1, hsl(hue, 100, (far ? 60 : 82) + pulse * 8));
  p.fill(path, g);
  p.line(path, { color: hsl(hue, 100, 82, (far ? 0.25 : 0.55) + pulse * 0.35), w: 0.025, glow: far ? 0 : 0.14 * pulse });
  p.line((c) => { c.moveTo(x, y); c.lineTo(...at(-0.04, 0.95)); }, { color: hsl(hue, 100, 90, far ? 0.15 : 0.45), w: 0.018, glow: 0 });
}

/** 등줄기와 꼬리 위를 따라 솟은 결정 가시 줄 */
function spines(p, v, back, tail, far) {
  const tailTop = [2, 4, 6, 8, 10, 12].map((j) => [tail[j][0], tail[j][1] - tailW(j / 14) * 0.85]);
  // 가시는 등에 수직이 아니라 위로 솟게 기울인다
  const line = alongSpine([...back, ...tailTop], (u) => 0.3 + 0.85 * sin(PI * min(1, u * 1.3 + 0.1)) * (1 - u * 0.6)).map((q) => {
    const nx = q.nx * 0.55;
    const ny = q.ny * 0.55 - 0.75;
    const L = hypot(nx, ny);
    return { ...q, nx: nx / L, ny: ny / L };
  });
  const shift = far ? [0.12, -0.06] : [0, 0];
  line.forEach((q, i) => shard(p, v, { ...q, x: q.x + shift[0], y: q.y + shift[1], s: q.s * (far ? 0.8 : 1) }, i, v.hue + 40, far));
}

const tailW = (u) => 0.55 * (1 - u * 0.88);

/** 땅에 끌리는 무거운 꼬리. 끝은 살짝 들리고 천천히 흔들린다 */
function tailPoints(v) {
  const pts = [];
  for (let j = 0; j <= 14; j++) {
    const u = j / 14;
    const sway = sin(v.t * 1.4 - u * 2.6) * 0.06 * u;
    const y = lerp(-0.5, FOOT_Y - 0.2, smooth(min(1, u * 1.5))) - max(0, u - 0.75) * 0.9 + sway;
    pts.push([-0.55 - u * 3.4, y]);
  }
  return pts;
}

/** 몸통과 목(한 덩어리), 가슴과 배의 띠 비늘, 갑옷 비늘, 빛줄기, 목의 아가미 */
function torso(p, v) {
  // 목덜미 → 가슴과 배(위에서 아래) → 엉덩이 밑 → 등줄기(아래에서 위). 한 바퀴로 이어야 몸통이 한 덩어리가 된다
  const outline = [[0.3, -3.02], [0.72, -2.72], ...FRONT, [-0.25, 0.02], [-0.8, -0.25], ...BACK.slice().reverse()];
  p.body((c) => blobPath(c, outline), { x: 0.25, y: -1.6, r: 1.9, w: 0.07 });
  // 배 띠 비늘: 앞 윤곽을 따라 안쪽으로
  const inner = FRONT.map(([x, y]) => [x - 0.4, y + 0.04]);
  const belly = [...FRONT, ...inner.slice().reverse()];
  p.fill((c) => blobPath(c, belly), hsl(v.hue + 25, 70, 72, 0.18));
  for (let i = 1; i < 10; i++) {
    const u = i / 10;
    const k = u * (FRONT.length - 1);
    const a = FRONT[Math.floor(k)];
    const b = FRONT[min(FRONT.length - 1, Math.floor(k) + 1)];
    const f = [lerp(a[0], b[0], k % 1), lerp(a[1], b[1], k % 1)];
    p.line((c) => { c.moveTo(f[0] - 0.02, f[1]); c.quadraticCurveTo(f[0] - 0.2, f[1] + 0.06, f[0] - 0.42, f[1] + 0.03); }, { color: hsl(v.hue + 25, 80, 85, 0.4), w: 0.03, glow: 0 });
  }
  // 갑옷 비늘
  for (const [x, y, r] of [[-0.2, -2.3, 0.2], [-0.45, -1.8, 0.22], [-0.55, -1.2, 0.24], [-0.5, -0.6, 0.22], [0.1, -1.9, 0.2], [-0.05, -1.35, 0.22], [0.0, -0.8, 0.2], [0.35, -1.55, 0.16], [0.3, -1.0, 0.16]]) {
    p.line((c) => c.arc(x, y, r, 0.35, PI - 0.35), { color: hsl(v.hue, 80, 82, 0.26), w: 0.03, glow: 0 });
  }
  // 몸을 따라 흐르는 빛줄기
  const pulse = 0.45 + 0.3 * sin(v.t * 2.1);
  for (const pts of [[[0.05, -2.6], [-0.3, -2.0], [-0.45, -1.3], [-0.42, -0.6], [-0.7, -0.15]], [[0.45, -2.2], [0.3, -1.6], [0.25, -0.9]]]) {
    p.line((c) => { c.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) c.lineTo(...pts[i]); }, { color: hsl(v.hue + 40, 100, 75, pulse), w: 0.035, glow: 0.12 });
  }
  // 목의 아가미: 숨쉴 때마다, 입을 벌리면 더 밝게
  const breath = 0.4 + 0.3 * sin(v.t * 2) + v.mouth * 0.3;
  for (let i = 0; i < 3; i++) {
    const x = 0.28 + i * 0.13;
    p.line((c) => { c.moveTo(x + 0.06, -2.85 + i * 0.02); c.quadraticCurveTo(x - 0.08, -2.62, x + 0.04, -2.38); }, { color: hsl(v.hue + 40, 100, 78, breath), w: 0.045, glow: 0.14 });
  }
}

/** 작고 매서운 머리: 쐐기 모양 주둥이, 굵은 눈두덩, 엇갈려 맞물린 이빨, 뒤로 젖힌 왕관 뿔 */
function head(p, v) {
  const open = 0.05 + v.mouth * 0.5 + v.act * 0.35;
  const H = [0.58, -2.74];
  const turn = turnAround(H, open * 0.6);
  const tip = [1.55, -2.84];
  const up = [H, [1.05, -2.8], tip];
  const low = [H, [1.05, -2.7], [1.5, -2.76]].map(turn);
  const chin = [[1.42, -2.6], [0.95, -2.5]].map(turn);
  horn(p, [0.55, -3.18], [0.15, -3.5], [-0.42, -3.62], 0.08);
  mouthInside(p, up, low, v.hue);
  p.body((c) => {
    c.moveTo(...H);
    c.quadraticCurveTo(...up[1], ...tip);
    c.quadraticCurveTo(1.58, -2.98, 1.3, -3.08);
    c.quadraticCurveTo(1.0, -3.3, 0.55, -3.28);
    c.quadraticCurveTo(0.2, -3.2, 0.22, -2.85);
    c.quadraticCurveTo(0.4, -2.5, ...chin[1]);
    c.quadraticCurveTo(...chin[0], ...low[2]);
    c.quadraticCurveTo(...low[1], ...H);
    c.closePath();
  }, { x: 0.85, y: -3.0, r: 0.9, w: 0.055 });
  // 눈두덩과 뺨의 단단한 판
  p.line((c) => { c.moveTo(0.62, -3.22); c.quadraticCurveTo(0.95, -3.22, 1.28, -3.05); }, { color: hsl(v.hue + 20, 60, 85, 0.6), w: 0.04, glow: 0 });
  p.line((c) => { c.moveTo(0.45, -2.95); c.quadraticCurveTo(0.7, -2.86, 0.95, -2.9); }, { color: hsl(v.hue + 20, 60, 85, 0.35), w: 0.03, glow: 0 });
  teethAlong(p, low, { n: 6, from: 0.3, size: 0.09, fangs: [4], fangScale: 1.8, side: -1, shift: 0.5 });
  teethAlong(p, up, { n: 7, from: 0.3, size: 0.1, fangs: [5], fangScale: 1.9, side: 1 });
  p.dot(1.46, -2.95, 0.025, hsl(v.hue, 70, 15), 0);
  monsterEye(p, [1.0, -3.08], 0.075, v.hue);
  horn(p, [0.75, -3.24], [0.4, -3.62], [-0.1, -3.85], 0.09);
  horn(p, [1.0, -3.18], [0.85, -3.5], [0.5, -3.65], 0.06);
}

export function drawTitan(p, v) {
  const ph = v.gait ?? frac(v.t * gaitHz(v.speed) * 0.8);
  const mv = moveAmount(v.speed);
  // 발을 디딜 때마다(한 주기에 두 번) 몸이 무겁게 내려앉는다
  const bob = STEP.sink * (1 - cos(4 * PI * ph)) * 0.5 * mv;
  // 걸음의 흔들림에 흡입, 뱉기, 맞음, 포효로 숙이고 젖히는 만큼(v.tilt, 게임이 정함)을 더한다
  const lean = sin(2 * PI * ph) * 0.015 * mv + (v.tilt ?? 0);
  p.c.save();
  p.c.scale(v.face, 1);
  groundShadow(p, -0.6, 3.2, 0);
  const tail = tailPoints(v);
  const hipFar = [-0.05, -0.5 + bob];
  const hipNear = [-0.2, -0.45 + bob];
  const body = (draw) => {
    p.c.save();
    p.c.translate(HIP[0], HIP[1] + bob);
    p.c.rotate(LEAN + lean);
    p.c.translate(-HIP[0], -HIP[1]);
    draw();
    p.c.restore();
  };
  body(() => arm(p, v, [0.55, -2.15], true));
  const feet = [leg(p, v, hipFar, frac(ph + 0.5), mv, true)];
  // 등줄기 점을 숙인 몸에 맞춰 옮긴다(가시는 몸 밖에서 꼬리 가시와 한 줄로 그림)
  const a = LEAN + lean;
  const back = BACK.map(([x, y]) => [HIP[0] + (x - HIP[0]) * cos(a) - (y - HIP[1]) * sin(a), HIP[1] + (x - HIP[0]) * sin(a) + (y - HIP[1]) * cos(a) + bob]);
  spines(p, v, back, tail, true);
  p.body((c) => blobPath(c, ribbon(tail, (u) => tailW(u))), { x: -2.2, y: 0.2, r: 1.8, w: 0.06 });
  spines(p, v, back, tail, false);
  body(() => {
    torso(p, v);
  });
  feet.push(leg(p, v, hipNear, ph, mv, false));
  body(() => {
    p.c.save();
    p.c.translate(...TITAN.neck);
    p.c.rotate(v.headA ?? 0);
    p.c.translate(-TITAN.neck[0], -TITAN.neck[1]);
    head(p, v);
    p.c.restore();
    arm(p, v, [0.45, -2.05], false);
  });
  dust(p, v, feet);
  p.c.restore();
}
