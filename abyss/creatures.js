/** 바다 생물: 내 둘레에 생겨나고, 돌아다니고, 나를 노리거나 피한다 */
import { isBiting, startLunge } from '../deep-art/fish.js';
import { CREATURES, HUNTS, SPEED_BL } from './data.js';
import { clamp, habitat, keepInSea } from './world.js';
import { buildOf, calmBuild, newSwimmer, swimToward } from './motion.js';

const POPULATION = 34;
const ZONE = 2.0;              // 생물을 두는 범위: 화면 크기의 이만큼(배)
const LEAVE = 3.4;             // 이보다 멀어지면 치운다
const RANGE = [-7, 5];         // 내 단계 앞뒤로 이 사이의 생물만 새로 나온다
const SPAWN_PER_FRAME = 2;
const SENSE = 5;              // 포식자가 나를 알아채는 거리(제 몸길이)
const CHASE = [5, 8];          // 쫓다가 포기하기까지(초)
const REST = 4;
const HUNT_PACE = 0.92;        // 포식자는 내 기본 빠르기보다 조금 느리게 쫓는다(돌진으로 떼어 낼 수 있게)
const FLEE_PACE = 0.85;
const DRIFT_SPEED = 0.3;       // 떠다니는 것들의 빠르기(초당 몸길이)
const WEIGHT = { prey: 3, near: 1.3, far: 0.7 };
// 지나가는 거인: 나보다 6~8단계 위(15~40배) 생물이 가끔 화면을 가로지른다. 나를 노리지 않지만 입 앞에 있으면 삼킨다
const PASS = { stages: [6, 8], first: [5, 10], every: [14, 28], pace: 0.45, spread: 0.4, gulp: 0.06 };   // pace: 내 빠르기의 이만큼(커서 느릿하게 지나간다)
const rand = (a, b) => a + Math.random() * (b - a);
let nextId = 1;

export const isPasser = (c) => c.mode === 'pass';
export const isThreat = (c, player) => {
  if (isPasser(c)) return false;
  const ratio = c.size / player.size;
  return !c.type.drift && !c.type.gentle && ratio >= HUNTS[0] && ratio <= HUNTS[1] && !(player.ab.scare && ratio < 3);
};
export const canEat = (c, player) => c.size <= player.size * player.ab.eat;

function pickType(stage, y) {
  const pool = CREATURES.filter((t) => {
    const [top, bottom] = habitat(t);
    return t.stage >= stage + RANGE[0] && t.stage <= stage + RANGE[1] && y >= top && y <= bottom;
  });
  const weight = (t) => (t.stage <= stage ? WEIGHT.prey : t.stage <= stage + 2 ? WEIGHT.near : WEIGHT.far);
  const total = pool.reduce((sum, t) => sum + weight(t), 0);
  let roll = Math.random() * total;
  return pool.find((t) => (roll -= weight(t)) <= 0) ?? null;
}

export function createCreature(type, x, y) {
  const size = type.size * rand(0.9, 1.08);
  const speed = size * (type.drift ? DRIFT_SPEED : SPEED_BL * rand(0.75, 1));
  return {
    ...newSwimmer({ x, y, size, speed, build: buildOf(type.stage) }),
    id: nextId++, type, base: speed, mode: 'roam', modeLeft: rand(1, 4), goal: null, stun: 0, freeze: 0, full: 0, prey: null,
  };
}

/** 화면 밖(처음에는 화면 안도) 아무 곳에 내 단계에 맞는 생물 하나 */
function spawnOne(cam, player, anywhere) {
  const x = cam.x + rand(-1, 1) * cam.w * ZONE * 0.5;
  const y = cam.y + rand(-1, 1) * cam.h * ZONE * 0.5;
  const onScreen = Math.abs(x - cam.x) < cam.w * 0.55 && Math.abs(y - cam.y) < cam.h * 0.55;
  if ((onScreen && !anywhere) || Math.hypot(x - player.x, y - player.y) < player.size * 3) return null;
  const type = pickType(Math.min(player.stage, 31), y);
  if (!type) return null;
  const at = keepInSea(x, y, type.size);
  if (Math.abs(at.y - y) > type.size) return null;
  const c = createCreature(type, at.x, at.y);
  // 처음 채울 때 포식자가 바로 옆에 생겨 시작하자마자 먹히지 않게
  const close = Math.abs(c.x - player.x) < cam.w * 0.6 && Math.abs(c.y - player.y) < cam.h * 0.6;
  return anywhere && close && isThreat(c, player) ? null : c;
}

export const nextPassAt = (time, first = false) => time + rand(...(first ? PASS.first : PASS.every));

/** 화면 한쪽 밖에서 거인 하나를 들여보낸다. 내 단계보다 큰 생물이 없으면 null */
export function sendPasser(player, cam) {
  const pool = CREATURES.filter((t) => t.stage >= player.stage + PASS.stages[0] && t.stage <= player.stage + PASS.stages[1]);
  if (!pool.length) return null;
  const type = pool[Math.floor(Math.random() * pool.length)];
  const dir = Math.random() < 0.5 ? 1 : -1;
  const c = createCreature(type, cam.x, player.y);
  const at = keepInSea(cam.x - dir * (cam.w / 2 + c.size * 0.55), player.y + rand(-1, 1) * cam.h * PASS.spread, c.size);
  const base = player.speed * PASS.pace;
  return {
    ...c, ...at, side: dir, face: dir, vx: dir * base, base, speed: base, build: calmBuild(c.build, base / c.size, type.whale),
    mode: 'pass', passing: dir, goal: { x: at.x + dir * (cam.w + c.size * 4), y: at.y },
  };
}

/** 지나가는 거인이 화면 반대쪽으로 다 빠져나갔나 */
const passed = (c, cam) => (c.x - cam.x) * c.passing > cam.w / 2 + c.size * 0.7;

/** 멀어진 생물을 치우고 모자란 만큼 새로 둔다 */
export function tendPopulation(creatures, player, cam, anywhere = false) {
  const stage = Math.min(player.stage, 31);
  const kept = creatures.filter((c) => (isPasser(c) ? !passed(c, cam) : Math.abs(c.x - cam.x) < cam.w * LEAVE * 0.5 && Math.abs(c.y - cam.y) < cam.h * LEAVE * 0.5
    && c.type.stage >= stage + RANGE[0] - 2));
  const want = POPULATION - kept.length;
  const tries = anywhere ? want * 8 : Math.min(want, SPAWN_PER_FRAME) * 3;
  const added = [];
  for (let i = 0; i < tries && added.length < (anywhere ? want : SPAWN_PER_FRAME) && kept.length + added.length < POPULATION; i++) {
    const c = spawnOne(cam, player, anywhere);
    if (c) added.push(c);
  }
  return [...kept, ...added];
}

function roamGoal(c) {
  if (c.goal && c.modeLeft > 0 && Math.hypot(c.goal.x - c.x, c.goal.y - c.y) > c.size * 0.6) return c.goal;
  const [top, bottom] = habitat(c.type);
  return keepInSea(c.x + rand(-6, 6) * c.size, clamp(c.y + rand(-2, 2) * c.size, top, bottom), c.size);
}

/** 포식자는 나만 노리지 않는다: 감각 안에서 가장 가까운 먹이(나 또는 자기보다 작은 생물)를 쫓는다.
 *  먹이를 삼키면 배불러 한동안 아무것도 노리지 않고, 나를 문 뒤에는 물러났다가 쉰다 */
const FULL = [6, 10];          // 배부른 시간(초)
const FULL_PACE = 0.35;        // 배부를 때 헤엄 빠르기(제 빠르기의 배)
const RETREAT = 2.5;           // 나를 문 뒤 물러나는 시간(초)
const STICK = 0.8;             // 쫓던 먹이는 이만큼 가깝게 쳐서 자꾸 바꾸지 않는다
const FAVOR_ME = 0.6;          // 나는 이만큼 가깝게 친다(움직이는 큰 먹이라 더 눈에 띈다)
const PREY_FLEE = 1.4;         // 쫓기는 생물이 달아나는 빠르기(제 빠르기의 배)
const SWALLOW = { reach: 0.45, mouth: 0.04, biting: 0.1, tip: 0.45 };   // 먹이 삼키는 거리(먹이·포식자 몸길이의 배), tip: 입 자리를 모를 때 어림

const isHunter = (c) => !isPasser(c) && !c.type.drift && !c.type.gentle;
const canHunt = (c, o) => o !== c && !isPasser(o) && c.size / o.size >= HUNTS[0] && c.size / o.size <= HUNTS[1];
const isCalm = (c) => c.full > 0 || c.stun > 0 || c.freeze > 0 || c.mode === 'rest' || c.mode === 'retreat';
const ME = 'me';

/** 쫓을 먹이: ME, 생물 id, 없으면 null */
function preyOf(c, creatures, player, ctx) {
  if (!isHunter(c) || isCalm(c)) return null;
  const sense = (c.type.ambush ? c.size * 3 : c.size * SENSE * ctx.sight) * (c.mode === 'hunt' ? 1.6 : 1);
  const stick = (id) => (c.prey === id ? STICK : 1);
  let best = null;
  let bestGap = sense;
  if (isThreat(c, player) && !ctx.hidden) {
    const gap = (Math.hypot(player.x - c.x, player.y - c.y) / player.ab.stealth) * stick(ME) * FAVOR_ME;
    if (gap < bestGap) { best = ME; bestGap = gap; }
  }
  for (const o of creatures) {
    if (!canHunt(c, o)) continue;
    const gap = Math.hypot(o.x - c.x, o.y - c.y) * stick(o.id);
    if (gap < bestGap) { best = o.id; bestGap = gap; }
  }
  return best;
}

/** 이번 걸음의 마음가짐: roam 돌아다님, hunt 쫓음, full 배부름, retreat 나를 물고 물러남, rest 쉼, flee 달아남, lured 빛 미끼에 끌림 */
function nextMode(c, player, dist, ctx, aim) {
  const left = c.modeLeft - ctx.dt;
  if (c.full > 0) return { mode: 'full', modeLeft: c.full };
  if ((c.mode === 'retreat' || c.mode === 'rest') && left > 0) return { mode: c.mode, modeLeft: left };
  if (c.mode === 'retreat') return { mode: 'rest', modeLeft: REST };
  if (aim.prey !== null) {
    if (c.mode !== 'hunt' || c.prey !== aim.prey) return { mode: 'hunt', modeLeft: c.mode === 'hunt' ? left : rand(...CHASE) };
    return left > 0 ? { mode: 'hunt', modeLeft: left } : { mode: 'rest', modeLeft: REST };
  }
  if (aim.chaser) return { mode: 'flee', modeLeft: 0.6, from: { x: aim.chaser.x, y: aim.chaser.y }, fast: true };
  if (!c.type.drift && player.size > c.size * 1.3 && dist < player.size * 4 + c.size * 3) return { mode: 'flee', modeLeft: 1.5, from: null, fast: false };
  if (player.ab.lure && c.size < player.size * 0.7 && dist < player.size * (2.5 + 2 * player.ab.lure)) return { mode: 'lured', modeLeft: 1 };
  if (c.mode === 'flee' && left > 0) return { mode: 'flee', modeLeft: left };
  return { mode: 'roam', modeLeft: c.mode === 'roam' && left > 0 ? left : rand(3, 6) };
}

/** 쫓는 것의 자리(조금 앞을 내다본다) */
function aimAt(prey, player, byId) {
  const t = prey === ME ? player : byId.get(prey);
  return t ? { x: t.x + t.vx * 0.3, y: t.y + t.vy * 0.3 } : null;
}

function plan(c, player, dist, ctx, target) {
  const pace = player.speed;
  if (c.mode === 'hunt' && target) {
    const gap = Math.hypot(target.x - c.x, target.y - c.y);
    const speed = c.prey === ME ? Math.min(c.base, pace * HUNT_PACE) : c.base;
    return { target, speed, eager: clamp(1.5 - gap / (c.size * 1.2), 0, 1) };
  }
  if (c.mode === 'flee' || c.mode === 'retreat') {
    const from = c.mode === 'flee' && c.from ? c.from : player;
    const gap = Math.hypot(c.x - from.x, c.y - from.y) || 1;
    const away = { x: (c.x - from.x) / gap, y: (c.y - from.y) / gap };
    const speed = c.mode === 'retreat' ? c.base * 0.8 : c.fast ? c.base * PREY_FLEE : Math.min(c.base * 1.7, pace * FLEE_PACE);
    return { target: { x: c.x + away.x * c.size * 8, y: c.y + away.y * c.size * 8 }, speed, eager: 0 };
  }
  if (c.mode === 'lured') return { target: ctx.lure, speed: c.base * 0.5, eager: 0 };
  if (c.type.ambush && c.mode !== 'full') return { target: c, speed: c.base, eager: 0 };
  return { target: c.goal ?? c, speed: c.base * (c.mode === 'full' ? FULL_PACE : c.type.drift ? 1 : 0.55), eager: 0 };
}

/** 생물 하나를 한 걸음. aim = { prey(쫓을 것), target(그 자리), chaser(나를 쫓는 포식자) } */
function stepCreature(c, player, ctx, aim) {
  if (isPasser(c)) {
    const moved = swimToward(c, c.goal, 1, ctx.time, ctx.dt);
    return { ...moved, ...keepInSea(moved.x, moved.y, c.size), speed: c.base };
  }
  const dist = Math.hypot(player.x - c.x, player.y - c.y);
  const held = c.freeze > 0 || c.stun > 0;
  const mind = held ? { mode: 'rest', modeLeft: REST } : nextMode(c, player, dist, ctx, aim);
  const wanders = mind.mode === 'roam' || mind.mode === 'full';
  const ready = {
    ...c, ...mind, prey: mind.mode === 'hunt' ? aim.prey : null, goal: wanders ? roamGoal({ ...c, ...mind }) : c.goal,
    freeze: Math.max(0, c.freeze - ctx.dt), stun: Math.max(0, c.stun - ctx.dt), full: Math.max(0, (c.full ?? 0) - ctx.dt),
  };
  const { target, speed, eager } = held ? { target: c, speed: c.base, eager: 0 } : plan(ready, player, dist, ctx, aim.target);
  const near = ready.mode === 'hunt' && target && Math.hypot(target.x - c.x, target.y - c.y) < c.size * 0.9 && (target.x - c.x) * c.side > 0;
  const moved = swimToward({ ...(near ? startLunge(ready) : ready), speed }, target, eager, ctx.time, ctx.dt);
  return { ...moved, ...keepInSea(moved.x, moved.y, c.size), speed: c.base };
}

/** 입에 닿은 먹이를 삼킨다. 삼킨 포식자는 배부르다. 돌려주는 eaten 은 부스러기를 뿌릴 자리 */
function swallow(creatures, mouths) {
  const byId = new Map(creatures.map((c) => [c.id, c]));
  const gone = new Set();
  const fed = new Map();
  for (const c of creatures) {
    if (c.mode !== 'hunt' || c.prey === ME || c.prey === null || gone.has(c.id)) continue;
    const o = byId.get(c.prey);
    if (!o || gone.has(o.id)) continue;
    const tip = mouths?.get(c.id) ?? { x: c.x + c.side * c.size * SWALLOW.tip, y: c.y };
    const reach = o.size * SWALLOW.reach + c.size * (isBiting(c) ? SWALLOW.biting : SWALLOW.mouth);
    if (Math.hypot(tip.x - o.x, tip.y - o.y) > reach) continue;
    gone.add(o.id);
    fed.set(c.id, rand(...FULL));
  }
  return {
    creatures: creatures.filter((c) => !gone.has(c.id)).map((c) => (fed.has(c.id) ? { ...c, full: fed.get(c.id), mode: 'full', modeLeft: fed.get(c.id), prey: null, gulp: 0.28 } : c)),
    eaten: creatures.filter((c) => gone.has(c.id)).map((c) => ({ x: c.x, y: c.y, size: c.size })),
  };
}

/** 모든 생물 한 걸음. ctx = { dt, time, hidden(먹물 속), sight(어둠에 따른 눈), lure(빛 미끼 자리), mouths(생물 입 자리) } */
export function stepCreatures(creatures, player, ctx) {
  const byId = new Map(creatures.map((c) => [c.id, c]));
  const preys = new Map(creatures.map((c) => [c.id, preyOf(c, creatures, player, ctx)]));
  const chasers = new Map();
  for (const [id, prey] of preys) if (prey !== null && prey !== ME) chasers.set(prey, byId.get(id));
  const moved = creatures.map((c) => stepCreature(c, player, ctx, {
    prey: preys.get(c.id) ?? null, target: aimAt(preys.get(c.id), player, byId), chaser: chasers.get(c.id) ?? null,
  }));
  return swallow(moved, ctx.mouths);
}

/** 나를 문 포식자는 물러났다가 쉰다 */
export const backOff = (c) => ({ ...c, mode: 'retreat', modeLeft: RETREAT, prey: null });

/** 내 입에 닿은 먹을 수 있는 생물 중 가장 가까운 것 */
export function findMeal(creatures, mouth, player, biting) {
  let best = null;
  let bestGap = Infinity;
  for (const c of creatures) {
    if (!canEat(c, player)) continue;
    const pull = player.ab.suction && c.size < player.size * 0.5 ? 2 : 1;
    const reach = c.size * 0.42 + player.size * (biting ? 0.2 : 0.08) * pull;
    const gap = Math.hypot(mouth.x - c.x, mouth.y - c.y) - reach;
    if (gap < 0 && gap < bestGap) { best = c; bestGap = gap; }
  }
  return best;
}

/** 내 몸에 입이 닿은 생물: 지나가는 거인(삼킴) 또는 나를 쫓던 포식자(물기) */
export function findKiller(creatures, mouths, player) {
  return creatures.find((c) => {
    const tip = mouths.get(c.id);
    if (tip && isPasser(c)) return Math.hypot(tip.x - player.x, tip.y - player.y) < c.size * PASS.gulp + player.size * 0.3;
    if (!tip || isCalm(c) || c.mode !== 'hunt' || c.prey !== ME || !isThreat(c, player)) return false;
    const reach = player.size * 0.32 + (isBiting(c) ? c.size * 0.06 : 0);
    return Math.hypot(tip.x - player.x, tip.y - player.y) < reach;
  }) ?? null;
}

/** 울음: 가까운 작은 것들이 얼어붙는다 */
export const freezeNear = (creatures, player, reach, time) => creatures.map((c) => (
  c.size <= player.size && Math.hypot(c.x - player.x, c.y - player.y) < reach ? { ...c, freeze: time } : c));

/** 강한 돌진: 돌진하는 내 머리에 부딪힌 포식자가 잠깐 멈춘다 */
export const stunHit = (creatures, mouth, player, time) => creatures.map((c) => (
  isThreat(c, player) && c.stun <= 0 && Math.hypot(c.x - mouth.x, c.y - mouth.y) < c.size * 0.3 + player.size * 0.3 ? { ...c, stun: time, mode: 'rest', modeLeft: REST } : c));
