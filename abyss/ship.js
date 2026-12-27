/** 해구 바닥의 침몰선: 30단계가 벽을 부수면 그 속의 생명체가 나온다. 그것을 먹으면 최종 진화 */
import { startLunge } from '../deep-art/fish.js';
import { SHIP, SPEED_BL } from './data.js';
import { clamp, floorAt, keepInSea } from './world.js';
import { buildOf, newSwimmer, swimToward } from './motion.js';

const WALL_HP = 3;
const BITE_COOL = 0.6;
const BOSS = { pace: 0.9, strikeCool: 1.3, hurtCool: 0.6 };
const TILT = -0.09;

/** 배의 자리와 기운 각도, 부술 벽의 자리 */
export function shipPose() {
  const bottom = floorAt(SHIP.x);
  const y = bottom - SHIP.height * 0.42;
  const [wx, wy] = [SHIP.length * SHIP.wall[0], SHIP.height * SHIP.wall[1]];
  const wall = { x: SHIP.x + wx * Math.cos(TILT) - wy * Math.sin(TILT), y: y + wx * Math.sin(TILT) + wy * Math.cos(TILT) };
  return { x: SHIP.x, y, tilt: TILT, wall };
}

export const createShip = (done = false) => ({ wall: done ? 0 : WALL_HP, boss: null, bossHp: SHIP.boss.bites, done, cool: 0, shake: 0, strike: 0 });

function wakeBoss(wall) {
  const { size } = SHIP.boss;
  return { ...newSwimmer({ x: wall.x, y: wall.y, size, speed: SPEED_BL * size, build: buildOf(27), side: -1 }), id: 'boss', base: SPEED_BL * size, flash: 0 };
}

/** 벽을 물기. 부술 수 없는 단계면 쿵 하고 흔들리기만 한다 */
function biteWall(ship, mouth, player, biting) {
  const { wall } = shipPose();
  if (ship.wall <= 0 || !biting || ship.cool > 0 || Math.hypot(mouth.x - wall.x, mouth.y - wall.y) > player.size * 0.5 + 16) return ship;
  if (!player.ab.breaker) return { ...ship, cool: BITE_COOL, shake: 0.25 };
  const left = ship.wall - 1;
  return { ...ship, wall: left, cool: BITE_COOL, shake: 0.6, boss: left <= 0 ? wakeBoss(wall) : null };
}

function moveBoss(boss, player, time, dt) {
  const dist = Math.hypot(player.x - boss.x, player.y - boss.y);
  const ready = dist < boss.size * 0.9 && (player.x - boss.x) * boss.side > 0 ? startLunge(boss) : boss;
  const moved = swimToward({ ...ready, speed: Math.min(boss.base, player.speed * BOSS.pace) }, player, clamp(2 - dist / boss.size, 0, 1), time, dt);
  return { ...moved, ...keepInSea(moved.x, moved.y, boss.size), speed: boss.base, flash: Math.max(0, boss.flash - dt) };
}

/**
 * 한 걸음. bossMouth 는 그린 자리에서 얻은 생명체의 입 끝.
 * 돌려주는 hit 는 생명체에게 물렸는지, devoured 는 그것을 다 먹었는지
 */
export function stepShip(ship, player, mouth, bossMouth, biting, time, dt) {
  const bitten = biteWall({ ...ship, cool: Math.max(0, ship.cool - dt), shake: Math.max(0, ship.shake - dt), strike: Math.max(0, ship.strike - dt) }, mouth, player, biting);
  if (!bitten.boss) return { ship: bitten, hit: false, devoured: false };
  const boss = moveBoss(bitten.boss, player, time, dt);
  const struck = bossMouth && bitten.strike <= 0 && Math.hypot(bossMouth.x - player.x, bossMouth.y - player.y) < player.size * 0.35;
  const bite = biting && bitten.cool <= 0 && Math.hypot(mouth.x - boss.x, mouth.y - boss.y) < boss.size * 0.45 + player.size * 0.15;
  const bossHp = bite ? bitten.bossHp - 1 : bitten.bossHp;
  const devoured = bossHp <= 0;
  return {
    ship: {
      ...bitten, bossHp, boss: devoured ? null : { ...boss, flash: bite ? 0.3 : boss.flash, gulp: bite ? 0 : boss.gulp },
      cool: bite ? BITE_COOL : bitten.cool, strike: struck ? BOSS.strikeCool : bitten.strike, done: devoured || bitten.done,
    },
    hit: struck, devoured,
  };
}
