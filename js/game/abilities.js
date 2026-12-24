import { PLAYER_SPEED, TIER_SCALE } from '../data/balance.js';
import { CLONE_BATCH, CLONE_MAX, CLONE_COST, CLONE_SIZE } from '../data/species.js';
import { angleDiff, clamp, damp, rand, TAU } from '../util.js';
import * as blocks from './blocks.js';
import { steerAround } from './clonePath.js';
import { walking, walkStep, swimInSewer } from './walk.js';
import { distanceTo } from './entities.js';
import { gaitHz } from '../data/gait.js';

const DASH_SPEED = 30;
/** 돌진으로 상대를 겁주면 쿨타임이 이만큼 늘어난다 */
const DASH_HIT_COOL = 2.6;
/** 나보다 이만큼 넘게 큰 상대(2단계)는 돌진해도 겁먹지 않는다 */
const TOO_BIG = TIER_SCALE ** 2;
const BOUNCE = 12;
/** 같은 상대를 연달아 겁주면 점점 덜 도망간다 */
const SCARE_SEC = [3, 1.7, 0.8];
const SCARE_FORGET = 10;
export const SUCK_RANGE = 12;
export const SUCK_HALF_ANGLE = 0.96;
const SUCK_PULL = 22;
/** 흡입에 붙잡힌 못 먹는 상대가 느려지는 시간. 흡입하는 동안 계속 새로 걸린다 */
const SUCK_HOLD_SEC = 0.25;
const CLONE_SEEK = 14;
const CLONE_SPEED = 10.5;
const CLONE_CARRY_SPEED = 6.5;

/** 내려앉은 뒤 몸이 눌렸다 펴지는 시간(초) */
const LAND_SEC = 0.35;
/** 이만큼 넘게 떠 있었으면 내려앉을 때 몸이 눌린다(airK 기준) */
const LAND_FROM_AIR = 0.5;

/** 그림의 걸음 주기와 내려앉기. 걸음 주기는 빠르기가 바뀌어도 끊기지 않게 쌓아 간다 */
function stepGait(p, dt, R, grounded) {
  const speed = clamp(Math.hypot(p.vx, p.vy) / (R * 9), 0, 1);
  p.gaitPh = ((p.gaitPh ?? 0) + dt * gaitHz(speed)) % 1;
  if (grounded && (p.wasAirK ?? 0) > LAND_FROM_AIR) p.landK = 1;
  p.landK = Math.max(0, (p.landK ?? 0) - dt / LAND_SEC);
  p.wasAirK = grounded ? 0 : Math.max(p.wasAirK ?? 0, p.airK);
}

export function movePlayer(g, dt, input, R) {
  const p = g.player;
  const active = g.phase === 'play' || g.phase === 'reveal';
  let speed = PLAYER_SPEED * g.spec.speed;
  if (g.spec.id === 'flagellate') speed *= 1 + Math.min(0.45, p.combo * 0.045);
  const dir = active ? input.direction(g) : { x: 0, y: 0 };
  const jump = active && input.jumpPressed(g);
  const dashing = g.spec.id === 'flagellate' && p.act > 0;
  // 땅을 딛고 있지 않으면(날거나 헤엄치거나 뛰어오른 중) 그림에서 다리를 접는다
  const grounded = walking(g, p) ? p.onGround : g.region.top || (g.region.ground && g.region.mech !== 'sewer' && p.y >= -p.r * 0.95);
  p.airK = damp(p.airK ?? (grounded ? 0 : 1), grounded ? 0 : 1, 7, dt);
  stepGait(p, dt, R, grounded);
  if (walking(g, p)) {
    if (dashing) { p.vx = Math.cos(p.dashAng) * DASH_SPEED * R; p.vy = Math.sin(p.dashAng) * DASH_SPEED * R; }
    walkStep(g, p, dir, speed, R, dt, jump, dashing);
    // 서 있을 때는 늘 옆을 본다. 위아래로 겨누는 것은 공중에서만
    if (dir.x) p.face = Math.sign(dir.x);
    const want = p.onGround ? (p.face < 0 ? Math.PI : 0) : (dir.x || dir.y ? Math.atan2(dir.y, dir.x) : null);
    if (want !== null) p.ang += clamp(angleDiff(p.ang, want), -11 * dt, 11 * dt);
    return;
  }
  if (dashing) {
    p.vx = Math.cos(p.dashAng) * DASH_SPEED * R;
    p.vy = Math.sin(p.dashAng) * DASH_SPEED * R;
  } else {
    p.vx = damp(p.vx, dir.x * speed * R, 5.5, dt);
    p.vy = damp(p.vy, dir.y * speed * R, 5.5, dt);
  }
  p.x += (p.vx + p.pushX) * dt;
  p.y += (p.vy + p.pushY) * dt;
  if (dir.x || dir.y) p.ang += clamp(angleDiff(p.ang, Math.atan2(dir.y, dir.x)), -11 * dt, 11 * dt);
  if (g.region.top) blocks.pushOut(p, p.r * 0.85);
  else if (g.region.mech === 'sewer') swimInSewer(g, p, R, jump, dir);
  else if (g.region.ground) {
    p.y = clamp(p.y, g.ceiling() + p.r, -p.r * 0.9);
  }
}

export function useAbility(g, env) {
  const p = g.player;
  if (p.cool > 0) return;
  const { ability } = g.spec;
  // 분체가 다 나가 있으면 쿨타임을 쓰지 않는다
  if (g.spec.id === 'colony' && g.clones.length >= CLONE_MAX) return;
  p.cool = ability.cooldown;
  p.act = ability.duration;
  g.sound.ability(g.spec.id);
  env.on('ability');
  if (g.spec.id === 'flagellate') {
    p.dashAng = p.ang;
    p.dashHit = false;
  }
  if (g.spec.id === 'colony') launchClones(g);
}

function launchClones(g) {
  const p = g.player;
  const n = Math.min(CLONE_BATCH, CLONE_MAX - g.clones.length);
  const born = Array.from({ length: n }, (_, i) => {
    const a = p.ang + ((i - (n - 1) / 2) / n) * 2.2;
    return { x: p.x + Math.cos(a) * p.r, y: p.y + Math.sin(a) * p.r, vx: Math.cos(a) * p.r * 9, vy: Math.sin(a) * p.r * 9, seed: rand(0, 99), carry: null, target: null, dead: false };
  });
  g.clones = [...g.clones, ...born];
  g.spendGrowth(CLONE_COST * n);
  g.fx.burst(p.x, p.y, p.r * 0.7, g.spec.hue, 10);
}

/** 흡입: 앞쪽 먹이를 끌어당기고, 못 먹는 상대는 붙잡아 느리게 하고, 날아오는 탄은 삼킨다 */
function suck(g, dt, R) {
  const p = g.player;
  const range = SUCK_RANGE * R;
  const inCone = (x, y, r) => {
    const d = Math.hypot(x - p.x, y - p.y);
    return d <= range + r && Math.abs(angleDiff(p.ang, Math.atan2(y - p.y, x - p.x))) <= SUCK_HALF_ANGLE;
  };
  for (const e of g.ents) {
    if (!inCone(e.x, e.y, e.r)) continue;
    if (!g.canEat(e)) { e.held = SUCK_HOLD_SEC; continue; }
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const k = SUCK_PULL * R * (1.25 - d / (range + e.r));
    e.x += (dx / d) * k * dt;
    e.y += (dy / d) * k * dt;
  }
  for (const s of g.shots) {
    if (s.life <= 0 || !inCone(s.x, s.y, s.r)) continue;
    s.life = 0;
    for (let i = 0; i < 3; i++) g.fx.suck(s.x, s.y, p.x, p.y, R * 0.1, g.spec.hue);
  }
  for (let i = 0; i < 2; i++) {
    const a = p.ang + rand(-SUCK_HALF_ANGLE, SUCK_HALF_ANGLE);
    const d = range * rand(0.5, 1);
    g.fx.suck(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, p.x, p.y, R * rand(0.05, 0.12), g.spec.hue);
  }
}

/** 상대 하나를 겁준다. 같은 상대를 연달아 겁주면 점점 짧아진다 */
export function scare(g, e) {
  if (g.time - e.scaredAt > SCARE_FORGET) e.scared = 0;
  e.scare = SCARE_SEC[Math.min(e.scared, SCARE_SEC.length - 1)];
  e.scared += 1;
  e.scaredAt = g.time;
  e.reload = Math.max(e.reload, e.scare);
  g.fx.ring(e.x, e.y, e.r * 0.8, g.spec.hue, 3);
}

/**
 * 돌진하다 못 먹는 상대에 부딪혔을 때. 돌진은 거기서 끝나고 튕겨 나온다.
 * 겁줄 수 있는 상대면 그 하나만 겁먹고 쿨타임이 늘어난다. 너무 크면 겁먹지 않고 나만 다친다.
 */
export function dashInto(g, e) {
  const p = g.player;
  if (g.spec.id !== 'flagellate' || p.act <= 0 || p.dashHit) return;
  p.dashHit = true;
  p.act = 0;
  const R = g.refR();
  p.vx = -Math.cos(p.dashAng) * BOUNCE * R;
  p.vy = -Math.sin(p.dashAng) * BOUNCE * R;
  if (e.r > p.r * TOO_BIG) {
    g.fx.ring(e.x, e.y, e.r * 0.5, 0, 2);
    if (e.def.bite) g.hurt(e.x, e.y, g.harmOf(e));
    return;
  }
  scare(g, e);
  p.cool += DASH_HIT_COOL;
}

export function updateAbility(g, dt, R) {
  const p = g.player;
  if (p.act <= 0) return;
  p.act -= dt;
  if (g.phase !== 'play') { p.act = 0; return; }
  if (g.spec.id === 'amoeba') suck(g, dt, R);
  if (g.spec.id === 'flagellate') g.fx.mote(p.x + rand(-1, 1) * p.r * 0.5, p.y + rand(-1, 1) * p.r * 0.5, 0, 0, p.r * 0.3, g.spec.hue, 1.6);
}

/** 분체를 해치는 것: 내가 못 먹는 무는 상대 */
const harmsClone = (g, e) => !e.gone && !e.tucked && e.def.bite && !g.canEat(e) && !(e.scare > 0);

function nearestFood(g, c, R) {
  let best = null;
  let bestD = CLONE_SEEK * R;
  for (const e of g.ents) {
    if (e.gone || e.owner || !g.canEat(e)) continue;
    if (g.clones.some((o) => o !== c && o.target === e.id)) continue;
    const d = Math.hypot(e.x - c.x, e.y - c.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

function cloneDies(g, c) {
  c.dead = true;
  g.fx.burst(c.x, c.y, g.refR() * 0.6, g.spec.hue, 14);
  g.sound.pop();
}

/** 분체: 먹이를 물어 본체에게 날라 온다. 날라 오는 동안 느리고, 맞으면 사라진다 */
export function updateClones(g, dt, R) {
  const p = g.player;
  const size = R * CLONE_SIZE;
  g.clones.forEach((c, i) => {
    if (c.dead) return;
    if (g.ents.some((e) => harmsClone(g, e) && distanceTo(e, c.x, c.y) < size + e.r * 0.7)) { cloneDies(g, c); return; }
    const playing = g.phase === 'play';
    let to;
    let best = null;
    if (c.carry) {
      to = p;
    } else {
      best = playing ? nearestFood(g, c, R) : null;
      to = best ?? { x: p.x + Math.cos(g.time * 1.4 + i * 0.8) * p.r * 2.1, y: p.y + Math.sin(g.time * 1.4 + i * 0.8) * p.r * 2.1 };
    }
    c.target = best?.id ?? null;
    const d = Math.hypot(to.x - c.x, to.y - c.y) || 1;
    // 뒷골목에서는 건물을 돌아가는 길로 간다(A*)
    const aim = g.region.top ? steerAround(c, to, size, dt) : to;
    const ax = aim.x - c.x;
    const ay = aim.y - c.y;
    const ad = Math.hypot(ax, ay) || 1;
    const v = Math.min(d * 5, (c.carry ? CLONE_CARRY_SPEED : CLONE_SPEED) * R);
    c.vx = damp(c.vx, (ax / ad) * v, 6, dt);
    c.vy = damp(c.vy, (ay / ad) * v, 6, dt);
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (g.region.top) blocks.pushOut(c, size);
    if (c.carry && playing && d < p.r + size) {
      g.deliver(c.carry);
      c.carry = null;
    } else if (best && d < size + best.r * 0.9) {
      best.gone = true;
      c.carry = { type: best.type, def: best.def, tier: best.tier, r: best.r };
      g.fx.burst(best.x, best.y, best.r * 0.5, best.def.hue, 6);
    }
  });
  g.clones = g.clones.filter((c) => !c.dead);
}
