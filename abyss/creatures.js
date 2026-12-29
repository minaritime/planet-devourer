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
    id: nextId++, type, base: speed, mode: 'roam', modeLeft: rand(1, 4), goal: null, stun: 0, freeze: 0,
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

/** 이번 걸음의 마음가짐: roam 돌아다님, hunt 쫓음, rest 포기하고 쉼, flee 달아남, lured 빛 미끼에 끌림 */
function nextMode(c, player, dist, ctx) {
  const left = c.modeLeft - ctx.dt;
  const threat = isThreat(c, player) && !ctx.hidden;
  const sense = c.size * SENSE * player.ab.stealth * ctx.sight;
  if (c.mode === 'hunt') return threat && left > 0 && dist < sense * 1.6 ? { mode: 'hunt', modeLeft: left } : { mode: 'rest', modeLeft: REST };
  if (c.mode === 'rest' && left > 0) return { mode: 'rest', modeLeft: left };
  if (threat && dist < (c.type.ambush ? c.size * 3 : sense)) return { mode: 'hunt', modeLeft: rand(...CHASE) };
  if (!c.type.drift && player.size > c.size * 1.3 && dist < player.size * 4 + c.size * 3) return { mode: 'flee', modeLeft: 1.5 };
  if (player.ab.lure && c.size < player.size * 0.7 && dist < player.size * (2.5 + 2 * player.ab.lure)) return { mode: 'lured', modeLeft: 1 };
  if (c.mode === 'flee' && left > 0) return { mode: 'flee', modeLeft: left };
  return { mode: 'roam', modeLeft: c.mode === 'roam' && left > 0 ? left : rand(3, 6) };
}

function plan(c, player, dist, ctx) {
  const pace = player.speed;
  if (c.mode === 'hunt') {
    const target = { x: player.x + player.vx * 0.3, y: player.y + player.vy * 0.3 };
    return { target, speed: Math.min(c.base, pace * HUNT_PACE), eager: clamp(1.5 - dist / (c.size * 1.2), 0, 1) };
  }
  if (c.mode === 'flee') {
    const away = { x: (c.x - player.x) / (dist || 1), y: (c.y - player.y) / (dist || 1) };
    return { target: { x: c.x + away.x * c.size * 8, y: c.y + away.y * c.size * 8 }, speed: Math.min(c.base * 1.7, pace * FLEE_PACE), eager: 0 };
  }
  if (c.mode === 'lured') return { target: ctx.lure, speed: c.base * 0.5, eager: 0 };
  if (c.type.ambush) return { target: c, speed: c.base, eager: 0 };
  return { target: c.goal ?? c, speed: c.base * (c.type.drift ? 1 : 0.55), eager: 0 };
}

/** 생물 하나를 한 걸음. ctx = { dt, time, hidden(먹물 속), sight(어둠에 따른 눈), lure(빛 미끼 자리) } */
function stepCreature(c, player, ctx) {
  if (isPasser(c)) {
    const moved = swimToward(c, c.goal, 1, ctx.time, ctx.dt);
    return { ...moved, ...keepInSea(moved.x, moved.y, c.size), speed: c.base };
  }
  const dist = Math.hypot(player.x - c.x, player.y - c.y);
  const held = c.freeze > 0 || c.stun > 0;
  const mind = held ? { mode: 'rest', modeLeft: REST } : nextMode(c, player, dist, ctx);
  const ready = { ...c, ...mind, goal: mind.mode === 'roam' ? roamGoal({ ...c, ...mind }) : c.goal, freeze: Math.max(0, c.freeze - ctx.dt), stun: Math.max(0, c.stun - ctx.dt) };
  const { target, speed, eager } = held ? { target: c, speed: c.base, eager: 0 } : plan(ready, player, dist, ctx);
  const facing = (player.x - c.x) * c.side > 0;
  const lunging = ready.mode === 'hunt' && dist < c.size * 0.9 && facing ? startLunge(ready) : ready;
  const moved = swimToward({ ...lunging, speed }, target, eager, ctx.time, ctx.dt);
  return { ...moved, ...keepInSea(moved.x, moved.y, c.size), speed: c.base };
}

export const stepCreatures = (creatures, player, ctx) => creatures.map((c) => stepCreature(c, player, ctx));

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

/** 내 몸에 입이 닿은 포식자 */
export function findKiller(creatures, mouths, player) {
  return creatures.find((c) => {
    const tip = mouths.get(c.id);
    if (tip && isPasser(c)) return Math.hypot(tip.x - player.x, tip.y - player.y) < c.size * PASS.gulp + player.size * 0.3;
    if (!tip || c.stun > 0 || c.freeze > 0 || !isThreat(c, player)) return false;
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
