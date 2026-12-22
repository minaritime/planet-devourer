import { angleDiff, clamp, damp, rand } from '../util.js';
import { CELL, STREET, findPath, laneOffset, lineClear, nearestLane } from './blocks.js';

/**
 * 위에서 내려다본 뒷골목의 움직임. 차는 큰길 차선을 따라 달리고, 경찰은 보이는 곳에서만 쏘며
 * 나를 놓치면 마지막으로 본 자리까지 벽을 돌아서(A*) 찾아온다.
 */
const TURN_CHANCE = 0.35;
/** 경찰이 보는 거리(내 몸 기준)와 시야 반각 */
const COP_VIEW = 17;
const COP_CONE = 1.1;
/** 이 안이면 등 뒤라도 알아챈다 */
const COP_FEEL = 3.2;
const COP_KEEP = [6, 10];
const COP_SEARCH_SEC = 4;
const REPATH_SEC = 1.1;
const WAYPOINT_NEAR = 70;
/** 놓친 뒤 이만큼 지나도 못 찾으면 순찰로 돌아간다 */
const COP_GIVE_UP_SEC = 12;

const toward = (e, vx, vy, rate, dt) => { e.vx = damp(e.vx, vx, rate, dt); e.vy = damp(e.vy, vy, rate, dt); };
const steer = (e, angle, rate, dt) => { e.ang += clamp(angleDiff(e.ang, angle), -rate * dt, rate * dt); };

/** 큰길 차선을 따라 달린다. 교차로에서 가끔 꺾는다 */
export function drive(g, e, dt, R) {
  if (!e.lane) {
    const { axis, line } = nearestLane(e.x, e.y);
    e.lane = { axis, line, dir: e.dir || 1 };
  }
  const { axis, line, dir } = e.lane;
  const along = axis === 'x' ? e.x : e.y;
  const cross = Math.round(along / CELL);
  const atCross = Math.abs(along - cross * CELL) < STREET * 0.1;
  if (atCross && e.lastCross !== cross) {
    e.lastCross = cross;
    if (Math.random() < TURN_CHANCE) {
      e.lane = { axis: axis === 'x' ? 'y' : 'x', line: cross * CELL, dir: Math.random() < 0.5 ? -1 : 1 };
      e.lastCross = Math.round((axis === 'x' ? e.y : e.x) / CELL);
    }
  }
  const edible = g.canEat(e);
  const fast = e.scare > 0 ? 1.8 : 1;
  const sp = (e.owner && edible ? 3.8 : e.def.sp) * R * fast;
  const L = e.lane;
  const want = L.line + laneOffset(L.axis, L.dir);
  if (L.axis === 'x') toward(e, L.dir * sp, (want - e.y) * 2, 3, dt);
  else toward(e, (want - e.x) * 2, L.dir * sp, 3, dt);
  e.ang = Math.atan2(e.vy, e.vx);
}

/** 경찰이 나를 보는지: 거리, 시야각, 벽 */
function copSees(g, e, R) {
  const p = g.player;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const d = Math.hypot(dx, dy);
  if (d > COP_VIEW * R + p.r) return false;
  const inCone = Math.abs(angleDiff(e.ang, Math.atan2(dy, dx))) < COP_CONE || d < COP_FEEL * R + p.r;
  return inCone && lineClear(e.x, e.y, p.x, p.y);
}

function followPath(g, e, dt, R, tx, ty, speed) {
  e.repath = (e.repath ?? 0) - dt;
  if (e.repath <= 0 || !e.path) {
    e.repath = REPATH_SEC * rand(0.8, 1.2);
    e.path = findPath(e.x, e.y, tx, ty, e.r) ?? [{ x: tx, y: ty }];
  }
  while (e.path.length > 1 && Math.hypot(e.path[0].x - e.x, e.path[0].y - e.y) < WAYPOINT_NEAR + e.r * 0.3) e.path.shift();
  const w = e.path[0];
  const a = Math.atan2(w.y - e.y, w.x - e.x);
  steer(e, a, 5, dt);
  toward(e, Math.cos(a) * speed, Math.sin(a) * speed, 3, dt);
  return Math.hypot(tx - e.x, ty - e.y);
}

/**
 * 경찰. 보이면 거리를 두고 쏘고, 안 보이면 마지막으로 본 곳으로 가서 둘러본다.
 * 먹을 수 있게 되면 달아난다.
 */
export function cop(g, e, dt, R, shoot) {
  const p = g.player;
  e.sees = g.phase === 'play' && copSees(g, e, R);
  e.blind ??= () => !e.sees;
  if (e.sees) {
    g.spotted = true;
    e.lastSeen = { x: p.x, y: p.y };
    e.searchT = COP_SEARCH_SEC;
    e.lostT = 0;
  }
  const sp = e.def.sp * R;
  if (g.canEat(e) || e.scare > 0) {
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    steer(e, a, 6, dt);
    toward(e, Math.cos(a) * sp * 1.3, Math.sin(a) * sp * 1.3, 3, dt);
    return;
  }
  if (e.sees) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy);
    // 차 길이만큼 더 떨어져서 쏜다
    const [near, far] = COP_KEEP.map((k) => k * R + e.r * 2 + p.r);
    const want = d > far ? sp : d < near ? -sp * 0.6 : 0;
    steer(e, Math.atan2(dy, dx), 7, dt);
    toward(e, (dx / d) * want, (dy / d) * want, 2.5, dt);
    e.path = null;
  } else if (e.lastSeen) {
    e.lostT = (e.lostT ?? 0) + dt;
    if (e.lostT > COP_GIVE_UP_SEC) e.lastSeen = null;
    const left = followPath(g, e, dt, R, e.lastSeen.x, e.lastSeen.y, sp * 1.1);
    if (left < R * 2) {
      // 도착했는데 없으면 둘러보다가 포기한다
      e.searchT -= dt;
      e.ang += dt * 1.6;
      toward(e, 0, 0, 3, dt);
      if (e.searchT <= 0) e.lastSeen = null;
    }
  } else {
    // 순찰: 근처 큰길 교차로를 차례로 돈다
    if (!e.beat || Math.hypot(e.beat.x - e.x, e.beat.y - e.y) < R * 2) {
      e.beat = { x: (Math.round(e.x / CELL) + (Math.random() < 0.5 ? -1 : 1)) * CELL, y: (Math.round(e.y / CELL) + (Math.random() < 0.5 ? -1 : 1)) * CELL };
      e.path = null;
    }
    followPath(g, e, dt, R, e.beat.x, e.beat.y, sp * 0.6);
  }
  spreadCops(g, e, dt);
  shoot(g, e, dt, R);
}

/** 경찰차끼리 한 자리에 겹치지 않게 서로 민다 */
function spreadCops(g, e, dt) {
  for (const o of g.ents) {
    if (o === e || !o.def.gunByAlert) continue;
    const dx = e.x - o.x;
    const dy = e.y - o.y;
    const d = Math.hypot(dx, dy) || 1;
    const room = (e.r + o.r) * 1.3;
    if (d < room) { e.x += (dx / d) * (room - d) * Math.min(1, dt * 4); e.y += (dy / d) * (room - d) * Math.min(1, dt * 4); }
  }
}

/** 쓰러진 사람은 잠깐 움직이지 못한다 */
export function knockedDown(e, dt) {
  if (!(e.down > 0)) return false;
  e.down -= dt;
  e.vx = 0;
  e.vy = 0;
  return true;
}
