/**
 * 하수구 사냥꾼마다의 고유 움직임: 왜가리(목 찌르기), 너구리(엎드려 앞발), 악어(눈만 내밀고 떠 있다 덮쳐 몸 뒤집기),
 * 늑대거북(숨어 있다 목 내밀어 물기), 메기(빨아들이기), 가물치(멈춰 있다 순간 돌진), 들개(웅크렸다 덮치기).
 * e.pose(0~1)는 그림의 자세, e.head/e.paw/e.tongue 는 몸 기준 좌표(1 = 몸 반지름, 앞이 +x)로 draw/poses.js 가 그린다.
 */
import { clamp, damp, lerp, rand, angleDiff } from '../util.js';
import { surfaceY, walkTop } from './sewer.js';
import { HERON_HEAD_REST, HERON_BEAK, HERON_NECK_BASE, RACCOON_G, raccoonShoulder } from '../draw/sewer3.js';

// ---------- 함께 쓰는 도구 ----------

/** 몸 기준 좌표 → 세상 좌표. 통로 동물은 dir 로 좌우만 뒤집고, 물속 생물은 몸 방향(ang)으로 돈다(render.js 와 같은 규칙) */
export function toWorld(e, lx, ly) {
  if (e.def.move === 'ledge' || e.def.move === 'heron') return [e.x + lx * e.r * (e.dir < 0 ? -1 : 1), e.y + ly * e.r];
  const flip = Math.cos(e.ang) < 0 ? -1 : 1;
  const c = Math.cos(e.ang);
  const s = Math.sin(e.ang);
  const y = ly * flip;
  return [e.x + (lx * c - y * s) * e.r, e.y + (lx * s + y * c) * e.r];
}
export function toLocal(e, wx, wy) {
  const dx = (wx - e.x) / e.r;
  const dy = (wy - e.y) / e.r;
  if (e.def.move === 'ledge' || e.def.move === 'heron') return [dx * (e.dir < 0 ? -1 : 1), dy];
  const flip = Math.cos(e.ang) < 0 ? -1 : 1;
  const c = Math.cos(e.ang);
  const s = Math.sin(e.ang);
  return [dx * c + dy * s, (-dx * s + dy * c) * flip];
}

/** 이 생물이 지금 나를 다치게 할 수 있는지 */
export const threatens = (g, e) => g.phase === 'play' && e.def.bite && !g.canEat(e) && e.scare <= 0;
export const inWater = (o, S) => o.y > surfaceY(S);

/**
 * 가장 가까운 먹잇감: 나(위협이 될 때) 또는 자기보다 훨씬 작은 먹이. ok(o) 를 만족하는 것만.
 * @returns {{kind: 'player'|'ent', obj: object} | null}
 */
export function findPrey(g, e, ok, withPlayer = true) {
  let best = null;
  let bestD = Infinity;
  const consider = (kind, o) => {
    const d = Math.hypot(o.x - e.x, o.y - e.y);
    if (d < bestD) { bestD = d; best = { kind, obj: o }; }
  };
  if (withPlayer && threatens(g, e) && ok(g.player)) consider('player', g.player);
  for (const o of g.ents) {
    if (o === e || o.gone || o.hazard || o.owner || o.r > e.r * 0.6 || !ok(o)) continue;
    consider('ent', o);
  }
  return best;
}
const alive = (g, t) => t && (t.kind === 'player' ? g.phase === 'play' : !t.obj.gone);

/** 작은 먹이를 잡아먹는다. carry 를 주면 입이나 앞발에 물고 있다가 삼킨다 */
export function devour(g, e, o, carry = false) {
  o.gone = true;
  g.fx.burst(o.x, o.y, o.r * 0.6, o.def.hue, 10);
  if (carry) e.carry = { type: o.type, r: o.r };
}

/** (x, y) 에서 문다: 나에게 닿으면 다치고 true */
export function strikeAt(g, e, x, y, reach) {
  const p = g.player;
  if (!threatens(g, e) || Math.hypot(p.x - x, p.y - y) > p.r * 0.75 + reach) return false;
  g.hurt(x, y, g.harmOf(e));
  return true;
}
/** (x, y) 근처의 작은 먹이를 문다 */
export function biteAround(g, e, x, y, reach, carry = false) {
  for (const o of g.ents) {
    if (o === e || o.gone || o.hazard || o.owner || o.r > e.r * 0.6) continue;
    if (Math.hypot(o.x - x, o.y - y) < o.r + reach) { devour(g, e, o, carry); return true; }
  }
  return false;
}

export const setMode = (e, mode, sec) => { e.mode = mode; e.modeT = sec; };
export const tick = (e, dt) => { e.modeT = (e.modeT ?? 0) - dt; return e.modeT <= 0; };
export const turnTo = (e, a, rate, dt) => { e.ang += clamp(angleDiff(e.ang, a), -rate * dt, rate * dt); };
/** 쉬는 동안에는 평소처럼 움직이고 자세를 푼다 */
export function calm(e) {
  e.pose = undefined;
  e.head = null;
  e.paw = null;
  e.roll = 0;
}

// ---------- 왜가리: 몸은 통로에 그대로, 목만 S자로 접었다 쏘듯 뻗어 부리 끝으로 찌른다 ----------

const HERON = { depth: 1.4, side: 2.3, windup: 0.5, stab: 0.16, hold: 0.22, back: 0.7, rest: 1.4 };
const HERON_COCKED = [0.2, -1.55];

export function heron(g, e, dt, R, S) {
  const home = { x: e.homeX ?? e.x, y: walkTop(S) - (e.def.sit ?? 1) * e.r };
  e.vx = 0;
  e.vy = 0;
  e.x = damp(e.x, home.x, 4, dt);
  e.y = home.y;
  const done = tick(e, dt);
  const surf = surfaceY(S);
  if (e.mode === 'windup') {
    const k = 1 - Math.max(0, e.modeT) / HERON.windup;
    e.head = [lerp(HERON_HEAD_REST[0], HERON_COCKED[0], k), lerp(HERON_HEAD_REST[1], HERON_COCKED[1], k)];
    e.headA = lerp(0, e.aimA, k);
    if (done) setMode(e, 'stab', HERON.stab);
    return;
  }
  if (e.mode === 'stab') {
    const k = 1 - Math.max(0, e.modeT) / HERON.stab;
    const ease = 1 - (1 - k) ** 2;
    e.head = [lerp(HERON_COCKED[0], e.strikeHead[0], ease), lerp(HERON_COCKED[1], e.strikeHead[1], ease)];
    e.headA = e.aimA;
    const [tx, ty] = toWorld(e, e.head[0] + Math.cos(e.aimA) * HERON_BEAK, e.head[1] + Math.sin(e.aimA) * HERON_BEAK);
    if (!e.carry && !e.struck) {
      if (strikeAt(g, e, tx, ty, e.r * 0.12)) e.struck = true;
      else if (biteAround(g, e, tx, ty, e.r * 0.25, true)) e.struck = true;
    }
    if (done) setMode(e, 'hold', HERON.hold);
    return;
  }
  if (e.mode === 'hold') {
    if (done) { setMode(e, 'back', HERON.back); e.from = e.head; }
    return;
  }
  if (e.mode === 'back') {
    const k = 1 - Math.max(0, e.modeT) / HERON.back;
    e.head = [lerp(e.from[0], HERON_HEAD_REST[0], k), lerp(e.from[1], HERON_HEAD_REST[1], k)];
    e.headA = lerp(e.aimA, e.carry ? -0.5 : 0, k);
    if (done) {
      // 물고 온 먹이는 고개를 젖혀 삼킨다
      e.carry = null;
      setMode(e, 'rest', HERON.rest);
      calm(e);
    }
    return;
  }
  if (e.mode === 'rest' && !done) return;
  e.mode = 'wait';
  calm(e);
  const reach = (o) => inWater(o, S) && Math.abs(o.x - e.x) < e.r * HERON.side && o.y - surf < e.r * HERON.depth;
  const t = findPrey(g, e, reach);
  if (!t) return;
  e.dir = t.obj.x >= e.x ? 1 : -1;
  // 부리 끝이 먹잇감에 닿도록 머리 자리를 정한다
  const [lx, ly] = toLocal(e, t.obj.x, t.obj.y);
  const [bx, by] = HERON_NECK_BASE;
  e.aimA = Math.atan2(ly - HERON_COCKED[1], lx - HERON_COCKED[0]);
  e.strikeHead = [lx - Math.cos(e.aimA) * HERON_BEAK, ly - Math.sin(e.aimA) * HERON_BEAK];
  if (Math.hypot(e.strikeHead[0] - bx, e.strikeHead[1] - by) > 4.6) return;
  e.struck = false;
  e.pose = 1;
  setMode(e, 'windup', HERON.windup);
}

// ---------- 너구리: 통로 끝에 엎드려 앞발로 물속을 더듬어 잡는다 ----------

const RACCOON = { lie: 0.35, reach: 0.3, grab: 0.15, lift: 0.4, rest: 1.6, side: 1.9, depth: 1.0, arm: 1.75 };

export function raccoon(g, e, dt, R, S, base) {
  if (!e.ledge || e.scare > 0 || g.canEat(e)) { calm(e); e.mode = undefined; base(); return; }
  const done = tick(e, dt);
  if (!e.mode || e.mode === 'rest') {
    calm(e);
    base();
    if (e.mode === 'rest' && !done) return;
    e.mode = undefined;
    const surf = surfaceY(S);
    const ok = (o) => inWater(o, S) && Math.abs(o.x - e.x) < e.r * RACCOON.side && o.y - surf < e.r * RACCOON.depth;
    const t = findPrey(g, e, ok);
    if (!t) return;
    e.prey = t;
    e.dir = t.obj.x >= e.x ? 1 : -1;
    setMode(e, 'lie', RACCOON.lie);
    return;
  }
  // 엎드린 동안에는 제자리
  e.vx = 0;
  e.y = walkTop(S) - RACCOON_G * e.r;
  const rest = [1.0, RACCOON_G - 0.05];
  const sh = raccoonShoulder(1);
  const aim = () => {
    const [lx, ly] = alive(g, e.prey) ? toLocal(e, e.prey.obj.x, e.prey.obj.y) : rest;
    const d = Math.hypot(lx - sh[0], ly - sh[1]) || 1;
    const k = Math.min(1, RACCOON.arm / d);
    return [sh[0] + (lx - sh[0]) * k, sh[1] + (ly - sh[1]) * k];
  };
  if (e.mode === 'lie') {
    e.pose = 1 - Math.max(0, e.modeT) / RACCOON.lie;
    e.paw = rest;
    if (done) { setMode(e, 'reach', RACCOON.reach); e.pawTo = aim(); }
    return;
  }
  if (e.mode === 'reach') {
    const k = 1 - Math.max(0, e.modeT) / RACCOON.reach;
    e.pawTo = aim();
    e.paw = [lerp(rest[0], e.pawTo[0], k), lerp(rest[1], e.pawTo[1], k)];
    if (done) {
      const [wx, wy] = toWorld(e, e.paw[0], e.paw[1]);
      if (!strikeAt(g, e, wx, wy, e.r * 0.25)) biteAround(g, e, wx, wy, e.r * 0.35, true);
      setMode(e, 'grab', RACCOON.grab);
    }
    return;
  }
  if (e.mode === 'grab') {
    if (done) setMode(e, 'lift', RACCOON.lift);
    return;
  }
  // 앞발을 들어 올리며 먹는다
  const k = 1 - Math.max(0, e.modeT) / RACCOON.lift;
  e.paw = [lerp(e.pawTo[0], 0.95, k), lerp(e.pawTo[1], 0.05, k)];
  e.pose = 1 - k * 0.5;
  if (done) { e.carry = null; setMode(e, 'rest', RACCOON.rest); calm(e); }
}

// ---------- 악어(주인): 물 위에 눈만 내밀고 떠 있다가 덮치고, 물면 몸을 뒤집는다 ----------

const CROC = { sense: 7, windup: 0.4, lunge: 0.65, lungeSp: 11, roll: 0.9, rest: 2 };

export function croc(g, e, dt, R, S, base) {
  if (e.scare > 0 || g.canEat(e) || g.tier === 0) { calm(e); e.mode = undefined; base(); return; }
  const done = tick(e, dt);
  const p = g.player;
  if (e.mode === 'windup') {
    turnTo(e, Math.atan2(p.y - e.y, p.x - e.x), 6, dt);
    e.vx = damp(e.vx, 0, 6, dt); e.vy = damp(e.vy, 0, 6, dt);
    if (done) { setMode(e, 'lunge', CROC.lunge); e.pose = 1; }
    return;
  }
  if (e.mode === 'lunge') {
    turnTo(e, Math.atan2(p.y - e.y, p.x - e.x), 3, dt);
    e.vx = Math.cos(e.ang) * CROC.lungeSp * R;
    e.vy = Math.sin(e.ang) * CROC.lungeSp * R;
    const [hx, hy] = toWorld(e, 2.2, 0);
    biteAround(g, e, hx, hy, e.r * 0.5);
    if (Math.hypot(p.x - hx, p.y - hy) < p.r + e.r * 0.5) { setMode(e, 'roll', CROC.roll); e.pose = 0.25; }
    else if (done) { setMode(e, 'rest', CROC.rest); calm(e); }
    return;
  }
  if (e.mode === 'roll') {
    e.roll = (e.roll ?? 0) + dt * 16;
    e.vx = damp(e.vx, 0, 5, dt); e.vy = damp(e.vy, 0, 5, dt);
    if (done) { setMode(e, 'rest', CROC.rest); calm(e); }
    return;
  }
  // 떠다니기: 물 표면 바로 아래에서 천천히. 쉬는 중이면 덮치지 않는다
  const surf = surfaceY(S);
  e.vy = damp(e.vy, (surf + e.r * 0.5 - e.y) * 1.5, 2, dt);
  e.vx = damp(e.vx, e.dir * R * 0.7, 1, dt);
  turnTo(e, e.dir > 0 ? 0 : Math.PI, 2, dt);
  if (Math.random() < dt * 0.15) e.dir = -e.dir;
  if (e.mode === 'rest' && !done) return;
  e.mode = undefined;
  if (inWater(p, S) && Math.hypot(p.x - e.x, p.y - e.y) < CROC.sense * R + e.r && threatens(g, e)) setMode(e, 'windup', CROC.windup);
}

// ---------- 늑대거북: 바닥에 숨어 기다리다 목을 쭉 내밀어 문다 ----------

const SNAPPER = { sense: 7, snapReach: 2.4, snap: 0.22, rest: 1.2 };

export function snapper(g, e, dt, R, S, base) {
  if (e.scare > 0 || g.canEat(e)) { calm(e); e.mode = undefined; base(); return; }
  const done = tick(e, dt);
  if (e.mode === 'snap') {
    e.pose = 1;
    e.vx = Math.cos(e.ang) * 9 * R;
    e.vy = Math.sin(e.ang) * 9 * R;
    const [hx, hy] = toWorld(e, 1.9, 0.2);
    if (!e.struck && (strikeAt(g, e, hx, hy, e.r * 0.3) || biteAround(g, e, hx, hy, e.r * 0.4))) e.struck = true;
    if (done) { setMode(e, 'rest', SNAPPER.rest); e.pose = 0.4; }
    return;
  }
  e.vx = damp(e.vx, 0, 4, dt);
  e.vy = damp(e.vy, 0, 4, dt);
  if (e.mode === 'rest') { if (!done) return; calm(e); e.mode = undefined; }
  const t = findPrey(g, e, (o) => Math.hypot(o.x - e.x, o.y - e.y) < SNAPPER.sense * R + e.r);
  if (!t) {
    // 바닥 가까이 가라앉아 천천히 기어 다닌다
    base();
    e.vx *= 0.35;
    e.vy = damp(e.vy, R * 1.2, 1, dt);
    return;
  }
  const a = Math.atan2(t.obj.y - e.y, t.obj.x - e.x);
  turnTo(e, a, 1.6, dt);
  e.vx = damp(e.vx, Math.cos(a) * R * 0.5, 2, dt);
  const [hx, hy] = toWorld(e, 1.6, 0.2);
  const close = Math.hypot(t.obj.x - hx, t.obj.y - hy) < SNAPPER.snapReach * e.r * 0.5 + t.obj.r;
  if (close && Math.abs(angleDiff(e.ang, a)) < 0.5) { e.struck = false; setMode(e, 'snap', SNAPPER.snap); }
}

// ---------- 메기: 천천히 다니다 앞의 작은 것을 입으로 빨아들인다 ----------

const CATFISH = { reach: 3.2, cone: 0.7, pull: 5, playerPull: 7 };

export function catfish(g, e, dt, R, S, base) {
  if (e.scare > 0 || g.canEat(e)) { calm(e); base(); return; }
  base();
  const [mx, my] = toWorld(e, 2.5, 0.1);
  const inCone = (o) => {
    const [lx, ly] = toLocal(e, o.x, o.y);
    return lx > 1.4 && lx < 2.5 + CATFISH.reach + o.r / e.r && Math.abs(Math.atan2(ly, lx - 1.4)) < CATFISH.cone;
  };
  const t = findPrey(g, e, inCone);
  if (!t) {
    e.pose = (e.pose ?? 0) > 0.05 ? damp(e.pose, 0, 4, dt) : undefined;
    e.vx *= 0.6; e.vy *= 0.6;
    return;
  }
  e.pose = damp(e.pose ?? 0, 1, 6, dt);
  e.vx = damp(e.vx, 0, 3, dt);
  e.vy = damp(e.vy, 0, 3, dt);
  const o = t.obj;
  const d = Math.hypot(mx - o.x, my - o.y) || 1;
  const pull = (t.kind === 'player' ? CATFISH.playerPull : CATFISH.pull) * R * e.pose;
  if (t.kind === 'player') { o.vx += ((mx - o.x) / d) * pull * dt; o.vy += ((my - o.y) / d) * pull * dt; }
  else { o.pushX = (o.pushX ?? 0) + ((mx - o.x) / d) * pull; o.pushY = (o.pushY ?? 0) + ((my - o.y) / d) * pull; }
  if (t.kind === 'ent' && d < e.r * 0.4 + o.r) devour(g, e, o);
}

// ---------- 가물치: 가만히 떠 있다가 순간적으로 짧게 돌진한다 ----------

const SNAKEHEAD = { sense: 6, aimed: 0.35, dash: 0.32, dashSp: 14, glide: 0.7, rest: 0.9 };

export function snakehead(g, e, dt, R, S, base) {
  if (e.scare > 0 || g.canEat(e)) { calm(e); e.mode = undefined; base(); return; }
  const done = tick(e, dt);
  if (e.mode === 'dash') {
    e.pose = 1;
    e.vx = Math.cos(e.ang) * SNAKEHEAD.dashSp * R;
    e.vy = Math.sin(e.ang) * SNAKEHEAD.dashSp * R;
    const [hx, hy] = toWorld(e, 2.1, 0.05);
    biteAround(g, e, hx, hy, e.r * 0.4);
    if (done) setMode(e, 'glide', SNAKEHEAD.glide);
    return;
  }
  e.vx = damp(e.vx, 0, e.mode === 'glide' ? 2.5 : 5, dt);
  e.vy = damp(e.vy, 0, e.mode === 'glide' ? 2.5 : 5, dt);
  if (e.mode === 'glide') { e.pose = Math.max(0, e.modeT / SNAKEHEAD.glide); if (done) setMode(e, 'rest', SNAKEHEAD.rest); return; }
  e.pose = undefined;
  if (e.mode === 'rest' && !done) return;
  e.mode = undefined;
  const t = findPrey(g, e, (o) => Math.hypot(o.x - e.x, o.y - e.y) < SNAKEHEAD.sense * R + e.r);
  if (!t) { base(); e.vx *= 0.3; e.vy *= 0.3; return; }
  // 멈춘 채 몸만 천천히 돌려 겨누다가 겨눠지면 튀어 나간다
  const a = Math.atan2(t.obj.y - e.y, t.obj.x - e.x);
  turnTo(e, a, 2.2, dt);
  if (Math.abs(angleDiff(e.ang, a)) < SNAKEHEAD.aimed) setMode(e, 'dash', SNAKEHEAD.dash * rand(0.9, 1.15));
}

// ---------- 들개: 통로 위에서 웅크렸다가 덮친다 ----------

const DOG = { near: 6.5, far: 1.6, crouch: 0.5, leapSp: 10, leapUp: 7, gravity: 40, rest: 1.3 };

export function dog(g, e, dt, R, S, base) {
  if (!e.ledge || e.scare > 0 || g.canEat(e)) { calm(e); e.mode = undefined; e.hop = 0; base(); return; }
  const done = tick(e, dt);
  const ground = walkTop(S) - (e.def.sit ?? 1) * e.r;
  if (e.mode === 'windup') {
    // 웅크리기(render.js 가 떨게 한다)
    e.vx = 0;
    e.y = ground;
    e.pose = 1 - Math.max(0, e.modeT) / DOG.crouch;
    if (done) { setMode(e, 'leap', 2); e.hop = 0; e.hopV = DOG.leapUp * R; e.pose = 0; e.struck = false; }
    return;
  }
  if (e.mode === 'leap') {
    e.vx = e.dir * DOG.leapSp * R;
    e.hopV -= DOG.gravity * R * dt;
    e.hop = Math.max(0, e.hop + e.hopV * dt);
    e.y = ground - e.hop;
    const [hx, hy] = toWorld(e, 1.8, -0.8);
    if (!e.struck && (strikeAt(g, e, hx, hy, e.r * 0.4) || biteAround(g, e, hx, hy, e.r * 0.5))) e.struck = true;
    if (e.hop <= 0 && e.hopV < 0) { setMode(e, 'rest', DOG.rest); calm(e); }
    return;
  }
  base();
  e.pose = undefined;
  if (e.mode === 'rest' && !done) return;
  e.mode = undefined;
  const t = findPrey(g, e, (o) => {
    const dx = Math.abs(o.x - e.x);
    return dx > DOG.far * e.r && dx < DOG.near * R && Math.abs(o.y - e.y) < e.r * 2.2;
  });
  if (!t) return;
  e.dir = t.obj.x >= e.x ? 1 : -1;
  setMode(e, 'windup', DOG.crouch);
}
