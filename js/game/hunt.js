import { CLONE_SIZE as CLONE_R } from '../data/species.js';

/**
 * 지역의 포식자(def.hunts)가 자기보다 작은 먹이와 분체를 사냥한다.
 * 플레이어를 쫓다가도 더 가까운 먹이가 있으면 그쪽으로 바꾼다. 먹고 나면 잠깐 소화하며 느려진다.
 */
const SIGHT = 10;
const RETHINK_SEC = 0.25;
const DIGEST_SEC = 2.5;
/** 자기 몸의 이만큼보다 작은 것만 노린다 */
const PREY_SIZE = 0.8;
/** 나를 쫓을 때와 먹이를 쫓을 때의 빠르기. 먹이를 쫓을 때가 더 빨라야 따라잡는다 */
const CHASE_PLAYER_SPEED = 5.1;
const CHASE_PREY_SPEED = 6.2;

const isPrey = (hunter, e) => !e.gone && !e.owner && !e.hazard && e !== hunter && e.r < hunter.r * PREY_SIZE;

function choose(g, e, R, playerOk) {
  const reach = SIGHT * R + e.r;
  let best = null;
  let bestD = reach;
  const consider = (kind, obj) => {
    const d = Math.hypot(obj.x - e.x, obj.y - e.y);
    if (d < bestD) { bestD = d; best = { kind, obj }; }
  };
  if (playerOk) consider('player', g.player);
  for (const o of g.ents) if (isPrey(e, o)) consider('ent', o);
  for (const c of g.clones) if (!c.dead) consider('clone', c);
  return best;
}

function bite(g, e, target) {
  const { obj } = target;
  if (target.kind === 'ent') obj.gone = true;
  else obj.dead = true;
  g.fx.burst(obj.x, obj.y, (obj.r ?? g.refR() * CLONE_R) * 0.6, target.kind === 'ent' ? obj.def.hue : g.spec.hue, 10);
  if (target.kind === 'clone') g.sound.pop();
  e.digest = DIGEST_SEC;
  e.prey = null;
}

const stillThere = (t) => t && (t.kind === 'player' || (t.kind === 'ent' ? !t.obj.gone : !t.obj.dead));

/**
 * 사냥하는 포식자의 다음 목표 방향과 빠르기. 사냥할 것이 없으면 null.
 * @param {boolean} playerOk 지금 플레이어를 쫓아도 되는지(쉬는 중이면 false)
 */
export function hunt(g, e, dt, R, playerOk) {
  e.digest = Math.max(0, (e.digest ?? 0) - dt);
  if (e.digest > 0 || g.phase !== 'play') return null;
  e.rethink = (e.rethink ?? 0) - dt;
  if (e.rethink <= 0 || !stillThere(e.prey)) {
    e.rethink = RETHINK_SEC;
    e.prey = choose(g, e, R, playerOk);
  }
  const t = e.prey;
  if (!t) return null;
  const dx = t.obj.x - e.x;
  const dy = t.obj.y - e.y;
  if (t.kind !== 'player' && Math.hypot(dx, dy) < e.r * 0.7 + (t.obj.r ?? R * CLONE_R) * 0.5) bite(g, e, t);
  const isPlayer = t.kind === 'player';
  return { goal: Math.atan2(dy, dx), speed: (isPlayer ? CHASE_PLAYER_SPEED : CHASE_PREY_SPEED) * R, player: isPlayer };
}

/** 소화 중이면 느리게 움직인다 */
export const digesting = (e) => (e.digest ?? 0) > 0;
