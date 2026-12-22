import { angleDiff, clamp, damp } from '../util.js';
import { CELL, STREET, laneOffset, lineClear, nearestLane } from './blocks.js';

/**
 * 위에서 내려다본 뒷골목의 움직임. 차는 경찰차까지 모두 큰길 차선에서만 달린다.
 * 경찰은 차는 차선 방향 그대로 두고 창문 밖 시선(look)으로 둘러보다가, 나를 보면 멈춰서 시선을 고정하고 쏜다.
 * 놓치면 마지막으로 본 자리에서 가장 가까운 큰길까지 교차로마다 그쪽으로 꺾어 찾아온다.
 */
const TURN_CHANCE = 0.35;
/** 경찰이 보는 거리(내 몸 기준)와 시야 반각 */
const COP_VIEW = 17;
const COP_CONE = 1.1;
/** 이 안이면 등 뒤라도 알아챈다 */
const COP_FEEL = 3.2;
/** 이보다 멀리 보이면 차선을 따라 다가가고, 안이면 멈춰서 쏜다 */
const COP_STOP = 10;
const COP_SEARCH_SEC = 4;
/** 놓친 뒤 이만큼 지나도 못 찾으면 순찰로 돌아간다 */
const COP_GIVE_UP_SEC = 12;
/** 둘러보는 시선의 폭(라디안)과 빠르기, 나를 볼 때 시선이 따라오는 빠르기 */
const LOOK_SWEEP = 1;
const LOOK_SWEEP_RATE = 1.3;
const LOOK_TURN = 3;
const LOOK_LOCK = 6;
/** 차가 꺾을 때 차체가 돌아가는 빠르기 */
const CAR_TURN = 6;

const toward = (e, vx, vy, rate, dt) => { e.vx = damp(e.vx, vx, rate, dt); e.vy = damp(e.vy, vy, rate, dt); };
const turn = (from, to, rate, dt) => from + clamp(angleDiff(from, to), -rate * dt, rate * dt);
const laneAngle = ({ axis, dir }) => (axis === 'x' ? (dir > 0 ? 0 : Math.PI) : dir * Math.PI / 2);
const along = (axis, x, y) => (axis === 'x' ? x : y);

/** 교차로에서 고를 수 있는 차선: 곧장, 좌우로 꺾기, 되돌기 */
function laneChoices(lane, cross) {
  const other = lane.axis === 'x' ? 'y' : 'x';
  return [
    lane,
    { axis: other, line: cross * CELL, dir: 1 },
    { axis: other, line: cross * CELL, dir: -1 },
    { ...lane, dir: -lane.dir },
  ];
}

/** 목표 쪽(sign 1) 또는 반대쪽(sign -1)으로 가장 곧게 가는 차선 */
function laneToward(e, cross, tx, ty, sign) {
  let best = null;
  let bestScore = -Infinity;
  for (const c of laneChoices(e.lane, cross)) {
    const d = c.axis === 'x' ? tx - e.x : ty - e.y;
    // 되도는 것은 다른 길이 없을 때만
    const score = sign * d * c.dir - (c.dir === -e.lane.dir && c.axis === e.lane.axis ? CELL * 0.3 : 0);
    if (score > bestScore) { bestScore = score; best = c; }
  }
  return best;
}

const randomTurn = (e, cross) => (Math.random() < TURN_CHANCE ? laneChoices(e.lane, cross)[Math.random() < 0.5 ? 1 : 2] : null);

/** 차선을 따라 달린다. 교차로를 지날 때 pickTurn 이 새 차선을 주면 꺾는다 */
function laneDrive(e, dt, speed, pickTurn) {
  if (!e.lane) {
    const { axis, line } = nearestLane(e.x, e.y);
    e.lane = { axis, line, dir: e.dir || 1 };
  }
  const pos = along(e.lane.axis, e.x, e.y);
  const cross = Math.round(pos / CELL);
  if (Math.abs(pos - cross * CELL) < STREET * 0.1 && e.lastCross !== cross) {
    e.lastCross = cross;
    const next = pickTurn?.(e, cross);
    if (next && next !== e.lane) {
      e.lane = next;
      e.lastCross = Math.round(along(next.axis, e.x, e.y) / CELL);
    }
  }
  const L = e.lane;
  const want = L.line + laneOffset(L.axis, L.dir);
  if (L.axis === 'x') toward(e, L.dir * speed, (want - e.y) * 2, 3, dt);
  else toward(e, (want - e.x) * 2, L.dir * speed, 3, dt);
  e.ang = turn(e.ang, laneAngle(L), CAR_TURN, dt);
}

/** 큰길 차선을 따라 달린다. 교차로에서 가끔 꺾는다 */
export function drive(g, e, dt, R) {
  const edible = g.canEat(e);
  const fast = e.scare > 0 ? 1.8 : 1;
  const sp = (e.owner && edible ? 3.8 : e.def.sp) * R * fast;
  laneDrive(e, dt, sp, randomTurn);
}

/** 경찰이 나를 보는지: 시선 방향의 부채꼴, 거리, 벽 */
function copSees(g, e, R) {
  const p = g.player;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const d = Math.hypot(dx, dy);
  if (d > COP_VIEW * R + p.r) return false;
  const inCone = Math.abs(angleDiff(e.look, Math.atan2(dy, dx))) < COP_CONE || d < COP_FEEL * R + p.r;
  return inCone && lineClear(e.x, e.y, p.x, p.y);
}

/** 목표에서 가장 가까운 큰길 위의 점. 좁은 골목 안이면 그 골목 입구 쪽 큰길이 된다 */
function streetPoint(x, y) {
  const { axis, line } = nearestLane(x, y);
  return axis === 'x' ? { x, y: line } : { x: line, y };
}

/** 목표가 지금 달리는 큰길 위의 뒤쪽이면 바로 돌아선다 */
function uTurnIfBehind(e, t) {
  const L = e.lane;
  const onStreet = Math.abs((L.axis === 'x' ? t.y : t.x) - L.line) < STREET;
  const ahead = (along(L.axis, t.x, t.y) - along(L.axis, e.x, e.y)) * L.dir;
  if (onStreet && ahead < -STREET * 0.5) e.lane = { ...L, dir: -L.dir };
}

function chase(e, dt, speed, t) {
  if (!e.lane) laneDrive(e, 0, 0, null);
  uTurnIfBehind(e, t);
  laneDrive(e, dt, speed, (car, cross) => laneToward(car, cross, t.x, t.y, 1));
}

/** 둘러본다: 시선이 차 앞쪽 좌우를 천천히 훑는다 */
function sweep(e, dt) {
  const aim = e.ang + Math.sin(e.age * LOOK_SWEEP_RATE + (e.sweepAt ??= Math.random() * 6)) * LOOK_SWEEP;
  e.look = turn(e.look, aim, LOOK_TURN, dt);
}

/**
 * 경찰차. 보이면 멈춰서(멀면 차선을 따라 다가가서) 창문으로 쏘고, 안 보이면 마지막으로 본 곳 근처 큰길로 간다.
 * 먹을 수 있게 되면 교차로마다 나와 먼 쪽으로 꺾어 달아난다.
 */
export function cop(g, e, dt, R, shoot) {
  const p = g.player;
  e.look ??= e.ang;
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
    laneDrive(e, dt, sp * 1.3, (car, cross) => laneToward(car, cross, p.x, p.y, -1));
    e.look = turn(e.look, e.ang, LOOK_TURN, dt);
    return;
  }
  if (e.sees) {
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (d > COP_STOP * R + e.r * 2 + p.r) chase(e, dt, sp, streetPoint(p.x, p.y));
    else laneDrive(e, dt, 0, null);
    e.look = turn(e.look, Math.atan2(p.y - e.y, p.x - e.x), LOOK_LOCK, dt);
  } else if (e.lastSeen) {
    e.lostT = (e.lostT ?? 0) + dt;
    if (e.lostT > COP_GIVE_UP_SEC) e.lastSeen = null;
    const t = streetPoint(e.lastSeen.x, e.lastSeen.y);
    if (Math.hypot(t.x - e.x, t.y - e.y) > STREET * 0.8) chase(e, dt, sp * 1.1, t);
    else {
      // 도착했는데 없으면 멈춰서 둘러보다가 포기한다
      laneDrive(e, dt, 0, null);
      e.searchT -= dt;
      if (e.searchT <= 0) e.lastSeen = null;
    }
    sweep(e, dt);
  } else {
    laneDrive(e, dt, sp * 0.6, randomTurn);
    sweep(e, dt);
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
