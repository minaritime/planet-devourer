/**
 * 나라: 연합군의 배치와 움직임.
 * 전투기는 하늘을 가로지르며 미사일, 공격 헬기는 떠서 로켓, 구축함은 바다에서 포탄, 전차는 해안에서 직사,
 * 해안포와 미사일 발사대는 처음부터 자리를 지킨다. 대장(연합 기함)은 마지막 나라에 처음부터 있다.
 */
import { ARENA, KAIJU, UNITS, SKYLINE, BUILDING, WATERLINE } from '../data/war.js';
import { CREATURES } from '../data/creatures.js';
import { rand, damp } from '../util.js';
import { fire, groundAt } from './warShots.js';

/** 하늘에서 나는 높이 */
const JET_Y = [-1380, -900];
const HELI_Y = [-1050, -620];
/** 군대가 괴수와 떨어지는 거리(몸 반지름 배) */
const HELI_GAP = 3.6;
const SHIP_GAP = 3.8;
/** 쏘기 시작하는 거리 */
const JET_RANGE = 1500;

const pick = (mix) => {
  const all = Object.entries(mix);
  let roll = Math.random() * all.reduce((s, [, w]) => s + w, 0);
  for (const [type, w] of all) { roll -= w; if (roll <= 0) return type; }
  return all[0][0];
};

const restY = (def, x) => {
  if (def.where === 'sea') return -WATERLINE * def.r;
  if (def.where === 'land') return groundAt(x) - (CREATURES[def.art].sit ?? 0.8) * def.r;
  return rand(...(def.art === 'gunship' ? HELI_Y : JET_Y));
};

function unit(g, type, x, dir) {
  const def = UNITS[type];
  return { id: g.nextId++, type, def, x, y: restY(def, x), tx: x, dir, hp: def.hp, gunT: rand(0.8, 1.6) * def.gun.every, gun2T: def.gun2 ? def.gun2.every : 0, phase: Math.random(), hitT: 0 };
}

/** 나라 하나의 처음 모습: 해안 건물, 해안포, 발사대, 대장 */
export function setupNation(g, nation) {
  g.units = [];
  g.towers = [];
  const span = ARENA.x1 - 150 - (ARENA.coast + 260);
  for (let i = 0; i < nation.towers; i++) {
    const x = ARENA.coast + 260 + (span * (i + rand(0.15, 0.85))) / nation.towers;
    const type = SKYLINE[(i * 3 + g.nationIndex) % SKYLINE.length];
    const d = CREATURES[type];
    const s = rand(0.85, 1.15);
    const base = groundAt(x);
    g.towers.push({ type, x, base, s, top: base - (d.sit + d.ext * 0.9) * BUILDING.r * s, hp: BUILDING.hp, fall: 0 });
  }
  for (let i = 0; i < nation.batteries; i++) g.units.push(unit(g, 'battery', ARENA.coast + 90 + i * 190, -1));
  for (let i = 0; i < nation.launchers; i++) g.units.push(unit(g, 'launcher', ARENA.x1 - 260 - i * 330, -1));
  if (nation.boss) {
    const boss = unit(g, nation.boss, ARENA.x0 - 500, 1);
    boss.tx = ARENA.x0 + 200;
    g.units.push(boss);
  }
  g.spawnT = 1.2;
}

/** 새 군대: 오는 쪽에서 들어와 자리를 잡는다 */
function arrive(g, type) {
  const k = g.k;
  const def = UNITS[type];
  if (def.where === 'air' && type === 'jet') {
    const fromLeft = Math.random() < 0.5;
    const u = unit(g, type, fromLeft ? ARENA.x0 - 250 : ARENA.x1 + 250, fromLeft ? 1 : -1);
    g.units.push(u);
    return;
  }
  if (def.where === 'air') {
    const right = k.x < ARENA.x1 - 900 || Math.random() < 0.3;
    const u = unit(g, type, right ? ARENA.x1 + 200 : ARENA.x0 - 200, right ? -1 : 1);
    u.tx = right ? rand(k.x + HELI_GAP * KAIJU.r, ARENA.x1 - 150) : rand(ARENA.x0 + 150, k.x - HELI_GAP * KAIJU.r);
    g.units.push(u);
    return;
  }
  if (def.where === 'sea') {
    const u = unit(g, type, ARENA.x0 - 350, 1);
    u.tx = Math.max(ARENA.x0 + 200, Math.min(rand(ARENA.x0 + 200, ARENA.x0 + 900), k.x - SHIP_GAP * KAIJU.r));
    g.units.push(u);
    return;
  }
  const u = unit(g, type, ARENA.x1 + 150, -1);
  u.tx = rand(ARENA.coast + 120, ARENA.coast + 760);
  g.units.push(u);
}

const mobile = (u) => !u.def.fixed && !u.def.boss;

/** 군대가 모자라면 보낸다(국력이 남아 있는 동안) */
export function reinforce(g, dt) {
  g.spawnT -= dt;
  if (g.spawnT > 0 || g.nation.power <= 0) return;
  const n = g.nation.def;
  g.spawnT = n.every * rand(0.7, 1.3);
  if (g.units.filter((u) => !u.dead && mobile(u)).length >= n.most) return;
  arrive(g, pick(n.mix));
}

function shootAt(g, u, dt) {
  const k = g.k;
  const gun = u.def.gun;
  if (g.phase !== 'play') return;
  u.gunT -= dt;
  const inRange = u.type !== 'jet' || Math.abs(k.x - u.x) < JET_RANGE;
  if (u.gunT <= 0 && inRange && g.phase === 'play') {
    u.gunT = gun.every * rand(0.85, 1.15);
    u.burst = gun.burst ?? 1;
  }
  if (u.burst > 0) {
    u.burstT = (u.burstT ?? 0) - dt;
    if (u.burstT <= 0) { fire(g, u, gun.shot); u.burst -= 1; u.burstT = 0.16; }
  }
  if (!u.def.gun2) return;
  u.gun2T -= dt;
  if (u.gun2T <= 0 && g.phase === 'play') {
    u.gun2T = u.def.gun2.every;
    for (let i = 0; i < u.def.gun2.burst; i++) fire(g, u, u.def.gun2.shot);
  }
}

/** 한 군대의 움직임 */
function move(g, u, dt) {
  const k = g.k;
  u.phase += dt;
  u.hitT = Math.max(0, u.hitT - dt);
  if (u.type === 'jet') {
    u.x += u.dir * u.def.speed * dt;
    u.y += Math.sin(u.phase * 1.3) * 30 * dt;
    if ((u.dir > 0 && u.x > ARENA.x1 + 400) || (u.dir < 0 && u.x < ARENA.x0 - 400)) u.left = true;
    return;
  }
  if (u.def.fixed) { u.dir = k.x < u.x ? -1 : 1; return; }
  if (u.def.where === 'air') {
    // 헬기는 괴수와 거리를 두고 떠서 천천히 오르내린다
    if (Math.abs(u.tx - k.x) < HELI_GAP * KAIJU.r) u.tx = u.tx > k.x ? Math.min(ARENA.x1 - 100, k.x + HELI_GAP * KAIJU.r) : Math.max(ARENA.x0 + 100, k.x - HELI_GAP * KAIJU.r);
    u.x = damp(u.x, u.tx, 0.9, dt);
    u.y += Math.sin(u.phase * 1.1) * 40 * dt;
  } else {
    const sp = u.def.speed;
    const d = u.tx - u.x;
    u.x += Math.sign(d) * Math.min(Math.abs(d), sp * dt);
    if (u.def.where === 'land') u.y = restY(u.def, u.x);
    else u.y = -WATERLINE * u.def.r + Math.sin(u.phase * 1.4) * u.def.r * 0.03;
  }
  u.dir = k.x < u.x ? -1 : 1;
}

export function updateUnits(g, dt) {
  for (const u of g.units) {
    if (u.dead) continue;
    if (u.held > 0) { u.held -= dt; continue; }
    move(g, u, dt);
    if (!u.left) shootAt(g, u, dt);
  }
  g.units = g.units.filter((u) => !u.left && !(u.dead && u.deadT > 1.2));
  for (const u of g.units) if (u.dead) u.deadT += dt;
  for (const t of g.towers) {
    t.hitT = Math.max(0, (t.hitT ?? 0) - dt);
    if (t.dead) t.fall = Math.min(1, t.fall + dt * 0.6);
  }
}
