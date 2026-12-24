import { CLONE_SIZE as CLONE_R } from '../data/species.js';
import { distanceTo } from './entities.js';

/**
 * 먹이사슬. 지역의 포식자(def.hunts)와, 먹이사슬이 있는 지역(region.chain)의 무는 먹이가
 * 자기보다 작은 먹이와 분체를 사냥한다. 나를 쫓다가도 더 가까운 먹이가 있으면 그쪽으로 바꾸고,
 * 먹고 나면 잠깐 소화하며 느려진다. 노려지는 먹이는 도망간다.
 */
const SIGHT = 10;
const FOOD_SIGHT = 6;
const RETHINK_SEC = 0.25;
const DIGEST_SEC = 2.5;
/** 자기 몸의 이만큼보다 작은 것만 노린다 */
const PREY_SIZE = 0.8;
const CHASE_PLAYER_SPEED = 5.1;
const CHASE_PREY_SPEED = 6.2;
/** 노려진 먹이가 도망가는 시간. 사냥꾼이 계속 노리면 계속 늘어난다 */
const FLEE_HOLD = 0.4;

// 상어: 덮치기 전에 웅크리고, 한 번 덮친 뒤에는 거리를 벌린다
const LUNGE_RANGE = 6;
const WINDUP_SEC = 0.5;
const LUNGE_SEC = 0.8;
const LUNGE_SPEED = 9.5;
const RETREAT_SEC = 2.5;
const MISS_RETREAT_SEC = 1.2;
const RETREAT_SPEED = 5;

// 고래: 입 앞의 작은 먹이를 무리째 삼킨다. 내가 작을 때(단계 0~1)는 나도 다친다
const GULP_SIZE = 0.3;
const GULP_MOUTH = 0.55;
const GULP_PLAYER_MAX_TIER = 1;

/** 사냥을 하는 객체인가 */
export const isHunter = (g, e) => !e.owner && (e.def.hunts || (g.region.chain && e.def.bite && !e.hazard));

const minPrey = (e) => e.def.preyMin ?? 0;
/** preys 를 적은 사냥꾼은 그 먹이만 노린다(건달은 사람만). 쓰러진 먹이는 다시 노리지 않는다 */
const isPrey = (hunter, o) => !o.gone && !o.owner && !o.hazard && o !== hunter && !(o.down > 0)
  && (!hunter.def.preys || hunter.def.preys.includes(o.type))
  && o.r < hunter.r * PREY_SIZE && o.r >= hunter.r * minPrey(hunter);

function choose(g, e, R, playerOk) {
  let best = null;
  let bestD = (e.def.hunts ? SIGHT : FOOD_SIGHT) * R + e.r;
  const consider = (kind, obj) => {
    const d = Math.hypot(obj.x - e.x, obj.y - e.y);
    if (d < bestD) { bestD = d; best = { kind, obj }; }
  };
  if (playerOk && g.player.r >= e.r * minPrey(e)) consider('player', g.player);
  for (const o of g.ents) if (isPrey(e, o)) consider('ent', o);
  // 분체는 본체가 못 먹는(더 큰) 사냥꾼만 노린다. 본체의 먹이가 분체를 먹으면 안 된다(사용자 결정 12/24)
  if (!g.canEat(e) && R * CLONE_R >= e.r * minPrey(e)) for (const c of g.clones) if (!c.dead) consider('clone', c);
  return best;
}

const MUG_DOWN_SEC = 5;

function bite(g, e, target) {
  const { obj } = target;
  // 건달은 사람을 잡아먹지 않고 쓰러뜨린다. 쓰러진 사람은 한동안 움직이지 못한다
  if (target.kind === 'ent' && e.def.mugs) { obj.down = MUG_DOWN_SEC; obj.fleeT = 0; } else if (target.kind === 'ent') obj.gone = true;
  else obj.dead = true;
  g.fx.burst(obj.x, obj.y, (obj.r ?? g.refR() * CLONE_R) * 0.6, target.kind === 'ent' ? obj.def.hue : g.spec.hue, 10);
  if (target.kind === 'clone') g.sound.pop();
  e.digest = DIGEST_SEC;
  e.prey = null;
}

const stillThere = (t) => t && (t.kind === 'player' || (t.kind === 'ent' ? !t.obj.gone : !t.obj.dead));
const reach = (e, t, R) => e.r * 0.7 + (t.obj.r ?? R * CLONE_R) * 0.5;

function retarget(g, e, dt, R, playerOk) {
  e.rethink = (e.rethink ?? 0) - dt;
  if (e.rethink <= 0 || !stillThere(e.prey)) {
    e.rethink = RETHINK_SEC;
    e.prey = choose(g, e, R, playerOk);
  }
  const t = e.prey;
  // 노려진 먹이는 도망간다
  if (t?.kind === 'ent') { t.obj.fleeFrom = e; t.obj.fleeT = FLEE_HOLD; }
  return t;
}

const preySpeed = (e) => (e.def.hunts ? CHASE_PREY_SPEED : Math.max(e.def.sp * 1.4, 4.2));

/**
 * 사냥하는 객체의 다음 목표 방향과 빠르기. 사냥할 것이 없으면 null.
 * @param {boolean} playerOk 지금 플레이어를 쫓아도 되는지(쉬는 중이면 false)
 * @returns {{ goal: number, speed: number, player: boolean, snap?: boolean } | null}
 */
export function hunt(g, e, dt, R, playerOk) {
  e.digest = Math.max(0, (e.digest ?? 0) - dt);
  if (e.digest > 0 || g.phase !== 'play') return null;
  if (e.def.striker) return strike(g, e, dt, R, playerOk);
  const t = retarget(g, e, dt, R, playerOk);
  if (!t) return null;
  const dx = t.obj.x - e.x;
  const dy = t.obj.y - e.y;
  if (t.kind !== 'player' && Math.hypot(dx, dy) < reach(e, t, R)) bite(g, e, t);
  const isPlayer = t.kind === 'player';
  return { goal: Math.atan2(dy, dx), speed: (isPlayer ? CHASE_PLAYER_SPEED : preySpeed(e)) * R, player: isPlayer };
}

/** 상어처럼 웅크렸다 덮치고, 문 뒤에는 물러나는 사냥 */
function strike(g, e, dt, R, playerOk) {
  const p = g.player;
  e.modeT = (e.modeT ?? 0) - dt;
  if (e.mode === 'retreat') {
    if (e.modeT <= 0) e.mode = 'cruise';
    return { goal: Math.atan2(e.y - p.y, e.x - p.x), speed: RETREAT_SPEED * R, player: false };
  }
  if (e.mode === 'lunge') {
    const t = e.prey;
    if (stillThere(t) && t.kind !== 'player' && Math.hypot(t.obj.x - e.x, t.obj.y - e.y) < reach(e, t, R)) bite(g, e, t);
    const hitPlayer = distanceTo(e, p.x, p.y) < e.r * 0.8 + p.r;
    if (hitPlayer || e.modeT <= 0 || e.digest > 0) {
      e.mode = 'retreat';
      e.modeT = hitPlayer ? RETREAT_SEC : MISS_RETREAT_SEC;
    }
    return { goal: e.lungeAng, speed: LUNGE_SPEED * R, player: false, snap: true };
  }
  const t = e.mode === 'windup' ? e.prey : retarget(g, e, dt, R, playerOk);
  if (!stillThere(t)) { e.mode = 'cruise'; return null; }
  const goal = Math.atan2(t.obj.y - e.y, t.obj.x - e.x);
  if (e.mode === 'windup') {
    if (e.modeT <= 0) { e.mode = 'lunge'; e.modeT = LUNGE_SEC; e.lungeAng = goal; }
    return { goal, speed: 0.6 * R, player: false };
  }
  e.mode = 'cruise';
  if (Math.hypot(t.obj.x - e.x, t.obj.y - e.y) < e.r * 1.2 + LUNGE_RANGE * R) { e.mode = 'windup'; e.modeT = WINDUP_SEC; }
  return { goal, speed: (t.kind === 'player' ? CHASE_PLAYER_SPEED : CHASE_PREY_SPEED) * R, player: t.kind === 'player' };
}

/** 고래: 지나가며 입 앞의 작은 먹이를 삼키고, 몸에 닿은 나는 밀어낸다 */
export function gulp(g, e) {
  if (g.phase !== 'play') return;
  const mx = e.x + e.dir * e.r * (1 + (e.def.ax ?? 0)) * 0.9;
  const my = e.y + e.r * 0.2;
  const mouth = e.r * GULP_MOUTH;
  for (const o of g.ents) {
    if (o === e || o.gone || o.owner || o.hazard || o.r >= e.r * GULP_SIZE) continue;
    if (Math.hypot(o.x - mx, o.y - my) < mouth + o.r * 0.5) { o.gone = true; g.fx.burst(o.x, o.y, o.r * 0.5, o.def.hue, 5); }
  }
  for (const c of g.clones) if (!c.dead && Math.hypot(c.x - mx, c.y - my) < mouth) c.dead = true;
  const p = g.player;
  if (g.tier <= GULP_PLAYER_MAX_TIER && Math.hypot(p.x - mx, p.y - my) < mouth + p.r * 0.5) g.hurt(mx, my, g.harmOf(e));
  const d = distanceTo(e, p.x, p.y);
  const solid = e.r * 0.95 + p.r * 0.6;
  if (d < solid) {
    const a = Math.atan2(p.y - e.y, p.x - e.x);
    p.x += Math.cos(a) * (solid - d);
    p.y += Math.sin(a) * (solid - d);
  }
}

/** 소화 중이면 느리게 움직인다 */
export const digesting = (e) => (e.digest ?? 0) > 0;
