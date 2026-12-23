/**
 * 심해와 바다 생물의 고유 움직임(12/23, 사용자 요청). (g, e, dt, R, S, base) 로 부르고, base() 는 원래 헤엄이다.
 * 아귀는 숨어서 빛나는 미끼로 작은 먹이를 꾀다가 가까이 오면 입을 벌려 한입에 삼킨다(쫓아오지 않는다).
 * 해파리는 갓을 오므려 위로 솟았다 천천히 가라앉고, 동물 플랑크톤은 톡톡 튀듯 움직인다.
 * 심해 새우는 겁나면 꼬리를 쳐서 뒤로 튀어 달아나고, 오징어는 물을 뿜듯 끊어 나가며 쫓기면 먹물을 뿜는다.
 * 문어는 바닥을 기다가 가까이 오면 덮치고, 쫓기면 먹물을 뿜고 솟구쳐 달아난다.
 */
import { clamp, damp, angleDiff } from '../util.js';
import { toWorld, findPrey, threatens, strikeAt, biteAround, setMode, tick, turnTo, calm } from './sewerHunt.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** 나에게 쫓겨 달아날 때인지: 먹을 수 있고 가까울 때, 또는 겁먹었을 때 */
const chased = (g, e, near) => e.scare > 0 || (g.canEat(e) && dist(e, g.player) < near);

// ---------- 아귀 ----------
/** lure: 미끼가 먹이를 꾀는 거리(내 몸 기준), reach: 입을 벌려 삼키는 거리(아귀 몸 기준), gulp: 삼키는 시간 */
const ANGLER = { lure: 7, pull: 1.4, reach: 1.9, gulp: 0.3, gulpSp: 5, rest: 1.8, creep: 0.5, sight: 12 };
const LURE = [1.32, -1.08];
const MOUTH = [1.25, 0.35];

export function angler(g, e, dt, R, S, base) {
  if (e.scare > 0) { calm(e); e.mode = undefined; base(); return; }
  const done = tick(e, dt);
  if (e.mode === 'gulp') {
    e.pose = 1;
    e.vx = Math.cos(e.ang) * ANGLER.gulpSp * e.r;
    e.vy = Math.sin(e.ang) * ANGLER.gulpSp * e.r;
    const [mx, my] = toWorld(e, MOUTH[0], MOUTH[1]);
    if (!e.ate) e.ate = strikeAt(g, e, mx, my, e.r * 0.55) || biteAround(g, e, mx, my, e.r * 0.55);
    if (done) setMode(e, 'rest', ANGLER.rest);
    return;
  }
  e.pose = e.mode === 'rest' ? clamp(e.modeT / ANGLER.rest * 2 - 1, 0, 1) : undefined;
  // 거의 제자리에 떠 있다. 살짝 오르내릴 뿐 쫓아가지 않는다
  e.vx = damp(e.vx, 0, 3, dt);
  e.vy = damp(e.vy, Math.sin(g.time * 0.8 + e.id) * R * 0.25, 3, dt);
  lurePrey(g, e, R);
  if (e.mode === 'rest' && !done) return;
  e.mode = undefined;
  e.ate = false;
  const t = findPrey(g, e, (o) => dist(o, e) < e.r * ANGLER.reach + o.r);
  const target = t ? t.obj : threatens(g, e) && dist(g.player, e) < ANGLER.sight * R + e.r ? g.player : null;
  if (!target) return;
  const a = Math.atan2(target.y - e.y, target.x - e.x);
  turnTo(e, a, 1.4, dt);
  if (t && Math.abs(angleDiff(e.ang, a)) < 0.45) { setMode(e, 'gulp', ANGLER.gulp); return; }
  // 멀리 있는 나에게는 아주 천천히 다가서기만 한다
  if (!t) { e.vx += Math.cos(a) * ANGLER.creep * R * dt * 3; e.vy += Math.sin(a) * ANGLER.creep * R * dt * 3; }
}

/** 빛나는 미끼 쪽으로 작은 먹이가 끌려온다 */
function lurePrey(g, e, R) {
  const [lx, ly] = toWorld(e, LURE[0], LURE[1]);
  for (const o of g.ents) {
    if (o === e || o.gone || o.hazard || o.owner || o.r > e.r * 0.6) continue;
    const d = Math.hypot(lx - o.x, ly - o.y);
    if (d > ANGLER.lure * R + e.r || d < 1) continue;
    o.pushX = (o.pushX ?? 0) + ((lx - o.x) / d) * ANGLER.pull * R;
    o.pushY = (o.pushY ?? 0) + ((ly - o.y) / d) * ANGLER.pull * R;
  }
}

// ---------- 작은 해파리: 갓을 오므려 위로 솟고 천천히 가라앉는다 ----------
const JELLY = { every: 1.7, kick: 2.6, sink: 0.7, scared: 0.7 };

export function jelly(g, e, dt, R) {
  const fleeing = chased(g, e, 5 * R + e.r);
  e.pulseT = (e.pulseT ?? Math.random() * JELLY.every) - dt;
  if (e.pulseT <= 0) {
    e.pulseT = fleeing ? JELLY.scared : JELLY.every;
    const side = fleeing ? Math.sign(e.x - g.player.x) || 1 : Math.sin(g.time * 0.3 + e.id);
    e.vy = -JELLY.kick * R;
    e.vx += side * R * 0.8;
  }
  e.vy = Math.min(e.vy + JELLY.sink * R * dt * 3, JELLY.sink * R);
  e.vx = damp(e.vx, 0, 1.2, dt);
}

// ---------- 동물 플랑크톤: 톡톡 튀듯 끊어 움직인다 ----------
const HOP = { every: 0.75, burst: 0.14, fast: 2.6, slow: 0.2 };

export function copepod(g, e, dt, R, S, base) {
  base();
  e.hopT = ((e.hopT ?? Math.random() * HOP.every) + dt) % HOP.every;
  const k = e.hopT < HOP.burst ? HOP.fast : HOP.slow;
  e.x += e.vx * dt * (k - 1);
  e.y += e.vy * dt * (k - 1);
}

// ---------- 심해 새우: 쫓기면 머리는 나를 본 채 꼬리를 쳐서 뒤로 튄다 ----------
const FLIP = { near: 5, kick: 0.16, speed: 11, glide: 0.5 };

export function shrimp(g, e, dt, R, S, base) {
  const done = tick(e, dt);
  if (e.mode === 'flip') {
    e.vx = -Math.cos(e.ang) * FLIP.speed * R;
    e.vy = -Math.sin(e.ang) * FLIP.speed * R;
    if (done) setMode(e, 'glide', FLIP.glide);
    return;
  }
  if (e.mode === 'glide' && !done) { e.vx = damp(e.vx, 0, 3, dt); e.vy = damp(e.vy, 0, 3, dt); return; }
  e.mode = undefined;
  if (!chased(g, e, FLIP.near * R + e.r)) { base(); return; }
  turnTo(e, Math.atan2(g.player.y - e.y, g.player.x - e.x), 8, dt);
  setMode(e, 'flip', FLIP.kick);
}

// ---------- 오징어: 물을 뿜듯 끊어 나가고, 쫓기면 먹물을 뿜는다 ----------
const JET = { every: 1.1, burst: 0.3, fast: 2.2, slow: 0.45, inkEvery: 2.5 };

export function squid(g, e, dt, R, S, base) {
  base();
  e.hopT = ((e.hopT ?? Math.random() * JET.every) + dt) % JET.every;
  const k = e.hopT < JET.burst ? JET.fast : JET.slow;
  e.x += e.vx * dt * (k - 1);
  e.y += e.vy * dt * (k - 1);
  squirtInk(g, e, dt, R);
}

function squirtInk(g, e, dt, R) {
  e.inkT = Math.max(0, (e.inkT ?? 0) - dt);
  if (e.inkT > 0 || !chased(g, e, 4.5 * R + e.r)) return;
  e.inkT = JET.inkEvery;
  g.fx.ink(e.x, e.y, e.r * 1.4, 9);
}

// ---------- 문어: 바닥을 기다가 덮치고, 쫓기면 먹물을 뿜고 솟구친다 ----------
const OCTO = { crawl: 1.1, near: 6.5, crouch: 0.45, pounce: 0.55, pounceSp: 9, rest: 1.6, flee: 8 };

export function octopus(g, e, dt, R) {
  const floor = -(e.def.sit ?? 0.9) * e.r;
  const p = g.player;
  const dx = p.x - e.x;
  const done = tick(e, dt);
  if (chased(g, e, OCTO.near * R + e.r)) {
    squirtInk(g, e, dt, R);
    const away = Math.atan2(e.y - p.y - e.r, e.x - p.x);
    e.vx = damp(e.vx, Math.cos(away) * OCTO.flee * R, 4, dt);
    e.vy = damp(e.vy, Math.sin(away) * OCTO.flee * R, 4, dt);
    e.ang = e.vx < 0 ? Math.PI : 0;
    return;
  }
  if (e.mode === 'crouch') {
    e.vx = damp(e.vx, 0, 8, dt);
    if (done) {
      const a = Math.atan2(p.y - e.y, dx);
      e.vx = Math.cos(a) * OCTO.pounceSp * R;
      e.vy = Math.sin(a) * OCTO.pounceSp * R;
      setMode(e, 'pounce', OCTO.pounce);
    }
    return;
  }
  if (e.mode === 'pounce') {
    if (done) setMode(e, 'rest', OCTO.rest);
    return;
  }
  // 바닥으로 내려앉아 다리로 천천히 긴다
  e.vy = damp(e.vy, (floor - e.y) * 2, 3, dt);
  const near = threatens(g, e) && Math.abs(dx) < OCTO.near * R + e.r && p.y > floor - e.r * 5;
  if (e.mode === 'rest' && !done) { e.vx = damp(e.vx, 0, 2, dt); return; }
  e.mode = undefined;
  if (near) { e.ang = dx < 0 ? Math.PI : 0; setMode(e, 'crouch', OCTO.crouch); return; }
  e.wanderT = (e.wanderT ?? 0) - dt;
  if (e.wanderT <= 0) { e.wanderT = 2 + Math.random() * 3; e.ang = Math.random() < 0.5 ? Math.PI : 0; }
  e.vx = damp(e.vx, Math.cos(e.ang) * OCTO.crawl * R, 2, dt);
}

export const WILD_STYLES = { angler, jelly, copepod, shrimp, squid, octopus };
