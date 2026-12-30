/** 나: 진화, 영양분, 인간 무기에 맞은 횟수와 상처, 먹물과 울음 */
import { BASE_HITS, FINAL_STAGE, HEAL_AFTER, NEED, SPEED_BL, STAGE_COUNT, abilitiesAt, sizeOf } from './data.js';
import { floorAt, homeDepth, keepInSea } from './world.js';
import { buildOf, newSwimmer, swimToward } from './motion.js';

const SAFE_AFTER_HIT = 0.7;    // 맞은 뒤 이만큼(초)은 또 맞지 않는다
const WOUND_KINDS = 3;         // 긁힘, 금, 깨진 판
export const INK = { cool: 9, life: 4.5, radius: 2.6, hide: 3, darkHide: 5 };
export const ROAR = { cool: 11, reach: 10, freeze: 3 };
// 포식자에게 물림: 바로 먹히지 않고 칸이 깎이며 튕겨 나간다. 나보다 harder 배 이상 크면 한 칸씩 더 깎인다
export const BITE = { safe: 1.5, knock: 2.5, harder: [4, 10] };

export const maxHits = (ab) => BASE_HITS + ab.armor;

export function createPlayer({ stage, x, y = homeDepth(stage), food = 0 }) {
  const size = sizeOf(stage);
  const ab = abilitiesAt(stage);
  const at = keepInSea(x, y, size);
  return {
    ...newSwimmer({ ...at, size, speed: SPEED_BL * size * ab.speed, build: buildOf(stage), side: 1 }),
    stage, art: Math.min(stage, FINAL_STAGE), food, ab, hits: maxHits(ab), lastHit: -99, healAt: 0, safe: 0, wounds: [], inkCool: 0, roarCool: 0,
  };
}

/** 몸이 바뀌어도 헤엄 박자와 방향은 이어 간다 */
export function becomeStage(player, stage) {
  const next = createPlayer({ stage, x: player.x, y: player.y });
  return { ...next, phase: player.phase, face: player.face, side: player.side, pitch: player.pitch, trail: player.trail };
}

export const canEvolve = (player) => player.stage < STAGE_COUNT && player.food >= NEED;
export const isFinal = (player) => player.stage >= FINAL_STAGE;

/** 먹은 크기만큼 영양분(내 몸 크기에 견준 넓이) */
export const fed = (player, size) => ({ ...player, food: Math.min(NEED, player.food + (size / player.size) ** 2), gulp: 0.28 });

export function stepPlayer(player, target, eager, time, dt) {
  const swum = swimToward(player, target, eager, time, dt);
  // 해구 벽처럼 바닥이 솟은 쪽으로는 밀려 올라가지 않고 막힌다
  const blocked = floorAt(swum.x) < floorAt(player.x) && swum.y > floorAt(swum.x) - player.size * 0.2;
  const moved = blocked ? { ...swum, x: player.x, vx: 0 } : swum;
  const healing = player.hits < maxHits(player.ab) && time - Math.max(player.lastHit, player.healAt) >= HEAL_AFTER;
  return {
    ...moved, ...keepInSea(moved.x, moved.y, player.size),
    safe: Math.max(0, player.safe - dt), inkCool: Math.max(0, player.inkCool - dt), roarCool: Math.max(0, player.roarCool - dt),
    hits: healing ? player.hits + 1 : player.hits,
    wounds: healing ? player.wounds.slice(1) : player.wounds,
    healAt: healing ? time : player.healAt,
  };
}

const newWound = () => ({ u: Math.random(), kind: Math.floor(Math.random() * WOUND_KINDS), turn: Math.random() * Math.PI });

/** 포식자에게 물림: 크기에 따라 1~3칸 깎이고, 문 쪽에서 멀어지게 튕겨 나가며 잠깐 다시 물리지 않는다. dead 면 먹힘 */
export function bitten(player, time, from) {
  if (player.safe > 0) return { player, dead: false };
  const damage = 1 + BITE.harder.filter((r) => from.size / player.size >= r).length;
  const gap = Math.hypot(player.x - from.x, player.y - from.y) || 1;
  const push = player.speed * BITE.knock;
  const hits = player.hits - damage;
  return {
    player: {
      ...player, hits, lastHit: time, safe: BITE.safe, wounds: [...player.wounds, ...Array.from({ length: damage }, newWound)],
      vx: ((player.x - from.x) / gap) * push, vy: ((player.y - from.y) / gap) * push,
    },
    dead: hits <= 0,
  };
}

/** 인간 무기나 침몰선의 주인에게 맞음. dead 면 게임 오버 */
export function hurt(player, time) {
  if (player.safe > 0) return { player, dead: false };
  const wound = newWound();
  const hits = player.hits - 1;
  return { player: { ...player, hits, lastHit: time, safe: SAFE_AFTER_HIT, wounds: [...player.wounds, wound] }, dead: hits <= 0 };
}
