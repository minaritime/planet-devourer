/**
 * 나라: 최종 형태 괴수(아메바)의 조작.
 * 걷기(A, D, 방향키), 흡입(좌클릭이나 스페이스를 누르고 있기), 뱉기(우클릭, W, F), 잠수(S, Shift), 해일(E, 분노가 가득 찼을 때).
 * 해안 비탈을 오르면 뭍을 걷는다. 뭍에서는 잠수를 못 한다(땅에 숨는 미생물만 숨는다, data/war.js WAR_FORMS).
 * 겨누기는 마우스가 가리키는 곳. 마우스를 쓰지 않으면 가장 가까운 탄이나 군대를 겨눈다.
 */
import { KAIJU, SUCK, DIVE, WAVE, SHORE, WAR_FORMS } from '../data/war.js';
import { clamp, damp } from '../util.js';
import { mouthOf, spit, shoreAt, standY } from './warShots.js';
import { TITAN, headPoint, headAngleToward } from '../data/titanShape.js';

/** 겨누는 쪽으로 얼굴을 돌리는 여유(몸 반지름 배) */
const TURN_GAP = 0.6;
const GAIT_PER_PX = 1 / 520;
/** 상체를 더 숙이거나(+) 젖히는(−) 각도: 흡입할 때, 뱉는 순간, 맞았을 때, 포효할 때 */
const TILT = { suck: 0.1, spit: 0.14, flinch: -0.2, roar: -0.12, rate: 9 };
/** 맞은 움찔, 내리치기가 사라지는 빠르기(초당) */
const FLINCH_FADE = 3.5;
const SWIPE_FADE = 2.4;
/** 발을 디딜 때 흙먼지와 물보라가 이는 빠르기(초당 px 넘게 걸을 때), 땅울림 */
const STEP_MIN_SPEED = 60;
const STEP_SHAKE = 0.1;

export function createKaiju(hp) {
  return { x: 0, y: KAIJU.stand * KAIJU.r, vx: 0, face: 1, hp, safe: 0, stock: 0, rage: 0, spitT: 0, diveCool: 0, diveT: 0, diveK: 0, rise: 0, mouth: 0, act: 0, roar: 0, tilt: 0, flinch: 0, swipe: 0, headA: 0, gait: 0, aim: { x: 1000, y: -300 }, sucking: false, under: false };
}

/** 지금 자리에서 숨을 수 있는지: 바다에서는 잠수, 뭍에서는 땅에 숨는 미생물만 */
export function canHide(g) {
  return shoreAt(g.k.x) < SHORE.dive || Boolean(WAR_FORMS[g.spec.id]?.burrow);
}

/** 마우스가 없을 때 겨눌 곳: 가장 가까운 탄, 없으면 가장 가까운 군대 */
function autoAim(g) {
  const k = g.k;
  let best = null;
  let bestD = Infinity;
  for (const s of g.shots) {
    if (s.phase === 'warn' || s.phase === 'rise') continue;
    const d = Math.hypot(s.x - k.x, s.y - k.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  if (!best || bestD > SUCK.range) {
    for (const u of g.units) {
      if (u.dead) continue;
      const d = Math.hypot(u.x - k.x, u.y - k.y);
      if (d < bestD) { bestD = d; best = u; }
    }
  }
  return best ? { x: best.x, y: best.y } : { x: k.x + k.face * 1000, y: -300 };
}

/** 흡입: 입 앞 부채꼴 안의 탄과 헬기, 전투기를 끌어당겨 삼킨다 */
function suck(g, dt, onSwallow) {
  const k = g.k;
  const m = mouthOf(k);
  const aim = Math.atan2(k.aim.y - m.y, k.aim.x - m.x);
  const inCone = (x, y, extra = 1) => {
    const d = Math.hypot(x - m.x, y - m.y);
    const off = Math.atan2(Math.sin(Math.atan2(y - m.y, x - m.x) - aim), Math.cos(Math.atan2(y - m.y, x - m.x) - aim));
    return d < SUCK.range * extra && Math.abs(off) < SUCK.half;
  };
  for (const s of g.shots) {
    if (s.phase === 'warn' || s.phase === 'rise' || !inCone(s.x, s.y)) continue;
    s.pullT = 0.1;
    const d = Math.hypot(m.x - s.x, m.y - s.y) || 1;
    const step = Math.min(d, SUCK.pull * dt);
    s.x += ((m.x - s.x) / d) * step;
    s.y += ((m.y - s.y) / d) * step;
    if (d < SUCK.swallowAt * KAIJU.r) { s.gone = true; k.stock = Math.min(SUCK.stockMax, k.stock + s.def.stock); onSwallow(s.x, s.y, s.def.hue); }
  }
  for (const u of g.units) {
    if (u.dead || u.def.where !== 'air' || !inCone(u.x, u.y, 0.75)) continue;
    u.held = 0.15;
    const d = Math.hypot(m.x - u.x, m.y - u.y) || 1;
    const step = Math.min(d, SUCK.craftPull * dt);
    u.x += ((m.x - u.x) / d) * step;
    u.y += ((m.y - u.y) / d) * step;
    if (d < SUCK.swallowAt * KAIJU.r + u.def.r) { g.destroy(u, true); k.stock = Math.min(SUCK.stockMax, k.stock + 2); onSwallow(u.x, u.y, 205); }
  }
  // 빨려 드는 물결
  if (Math.random() < 0.9) {
    const a = aim + (Math.random() - 0.5) * SUCK.half * 2;
    const r = SUCK.range * (0.4 + Math.random() * 0.6);
    g.fx.suck(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r, m.x, m.y, 10, g.spec.hue);
  }
}

/** 발을 디딜 때: 뭍에서는 흙먼지와 땅울림, 물에서는 물보라 */
function footfall(g) {
  const k = g.k;
  const x = k.x + k.face * KAIJU.r * 0.1;
  const land = shoreAt(x);
  if (land < 0.2) return;
  g.splash(x, KAIJU.r * 0.35 * land);
  if (land > 0.8) g.shake = Math.min(1, g.shake + STEP_SHAKE);
}

/** 상체 숙임: 흡입하면 앞으로, 뱉는 순간 내지르고, 맞으면 움찔 젖히고, 포효하면 젖힌다 */
function pose(k, dt) {
  k.flinch = Math.max(0, k.flinch - dt * FLINCH_FADE);
  k.swipe = Math.max(0, k.swipe - dt * SWIPE_FADE);
  const want = (k.sucking ? TILT.suck : 0) + k.act * TILT.spit + k.flinch * TILT.flinch + k.roar * TILT.roar;
  k.tilt = k.flinch > 0.6 ? want : damp(k.tilt, want, TILT.rate, dt);
}

/** 한 프레임의 괴수 조작. 놀이 중이 아니면 움직이지 않고 누른 것만 비운다 */
export function updateKaiju(g, dt, input, onSwallow) {
  const k = g.k;
  const R = KAIJU.r;
  const act = { spit: input.take('spit'), dive: input.take('dive'), wave: input.take('wave') };
  input.take('tap');
  const playing = g.phase === 'play';
  k.safe -= dt;
  k.spitT -= dt;
  k.diveCool -= dt;
  k.diveT -= dt;
  const aimScreen = input.aimPoint?.();
  k.aim = aimScreen ? g.toWorld(aimScreen) : autoAim(g);
  const dx = k.aim.x - k.x;
  if (playing && Math.abs(dx) > TURN_GAP * R) k.face = dx > 0 ? 1 : -1;
  // 고개를 겨눈 쪽으로 들거나 숙여 입이 흡입과 뱉기 방향을 향하게 한다
  const [nx, ny] = headPoint(TITAN.neck, 0);
  // 등장 때 포효(k.roar)하면 고개를 한껏 든다
  const wantHead = playing ? headAngleToward((k.aim.x - (k.x + k.face * nx * R)) * k.face, k.aim.y - (k.y + ny * R), k.tilt) : TITAN.headUp * k.roar;
  k.headA = damp(k.headA, wantHead, TITAN.headTurn, dt);

  const wasSucking = k.sucking;
  k.sucking = playing && input.holding() && k.diveT <= 0;
  if (k.sucking && !wasSucking) g.sound.ability?.(g.spec.id);
  const want = playing ? input.axisX() * KAIJU.walk * (k.sucking ? SUCK.slow : 1) * (k.diveT > 0 ? 0.5 : 1) : 0;
  k.vx = damp(k.vx, want, 6, dt);
  k.x = clamp(k.x + k.vx * dt, KAIJU.xMin, KAIJU.xMax);
  const step = Math.floor(k.gait * 2);
  k.gait = (k.gait + Math.abs(k.vx) * dt * GAIT_PER_PX) % 1;
  if (Math.floor(k.gait * 2) !== step && Math.abs(k.vx) > STEP_MIN_SPEED) footfall(g);

  if (playing && act.dive && k.diveCool <= 0 && canHide(g)) { k.diveT = DIVE.sec; k.diveCool = DIVE.cool; g.splash(k.x, R * 0.8); }
  k.diveK = damp(k.diveK, k.diveT > 0 ? 1 : 0, DIVE.sink, dt);
  k.under = k.diveK > 0.55;
  k.y = standY(k.x) + (k.diveK * DIVE.depth + k.rise) * R;

  if (playing && act.spit && k.spitT <= 0 && !k.under) {
    k.spitT = spit(g, mouthOf(k), k.aim);
    k.act = 1;
  }
  if (playing && act.wave && k.rage >= WAVE.rage && !k.under) {
    k.rage = 0;
    g.waves.push({ x: k.x + k.face * R * 1.5, from: k.x, dir: k.face, went: 0, k: 0, hit: new Set() });
    g.shake = 1;
    g.sound.wave?.();
  }
  if (k.sucking) suck(g, dt, onSwallow);
  pose(k, dt);
  k.mouth = damp(k.mouth, k.sucking ? 1 : Math.max(0.12, k.roar), 8, dt);
  k.act = Math.max(0, k.act - dt * 3);
}
