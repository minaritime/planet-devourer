import { angleDiff, clamp, damp, rand } from '../util.js';
import { pushOut } from './maze.js';
import { railHeight } from './spawner.js';
import { hunt, digesting } from './hunt.js';
import { MISSILE_DMG } from '../data/balance.js';
import { CLONE_SIZE as CLONE_R } from '../data/species.js';

const SIGHT = 10;
const CHASE_SPEED = 5.1;
const CHASE_TIME = 7;
const REST_TIME = 3.5;
const HELD_SLOW = 0.35;

const steer = (e, angle, rate, dt) => { e.ang += clamp(angleDiff(e.ang, angle), -rate * dt, rate * dt); };
const toward = (e, vx, vy, rate, dt) => { e.vx = damp(e.vx, vx, rate, dt); e.vy = damp(e.vy, vy, rate, dt); };

function swim(g, e, dt, R) {
  const { player } = g;
  const dx = player.x - e.x;
  const dy = player.y - e.y;
  const d = Math.hypot(dx, dy);
  const edible = g.canEat(e);
  const near = d < SIGHT * R + e.r;
  let speed = e.def.sp * R;
  let goal = null;
  if (e.scare > 0) {
    goal = Math.atan2(-dy, -dx);
    speed = 7.5 * R;
  } else if (e.def.hunts && !e.owner) {
    const h = hunt(g, e, dt, R, e.lock >= 0);
    if (h) {
      goal = h.goal;
      speed = Math.max(speed, h.speed);
      // 나를 끝없이 따라오면 피할 재미가 없다. 쫓은 시간이 길면 잠깐 쉰다
      if (h.player) { e.lock += dt; if (e.lock > CHASE_TIME) e.lock = -REST_TIME; }
    } else if (digesting(e)) speed *= 0.5;
  } else if (!edible && e.def.bite && near && g.phase === 'play' && e.lock >= 0) {
    // 쫓다가 지치면 쉰다. 끝없이 따라오면 피할 재미가 없다
    e.lock += dt;
    if (e.lock > CHASE_TIME) e.lock = -REST_TIME;
    if (!e.owner || g.tier > 0) goal = Math.atan2(dy, dx);
    speed = Math.max(speed, (e.owner ? 3.4 : CHASE_SPEED) * R);
  } else if (edible && (e.def.flee || e.owner || e.tier === g.tier) && d < 4.6 * R + e.r) {
    goal = Math.atan2(-dy, -dx);
    speed = Math.max(speed * 1.25, (e.owner ? 4.4 : 3.6) * R);
  }
  if (e.lock < 0) e.lock = Math.min(0, e.lock + dt);
  if (goal === null) {
    e.wander -= dt;
    if (e.wander <= 0) { e.wander = rand(1.2, 3.5); e.turn = rand(-1, 1); }
    const drift = e.def.move === 'school' ? Math.sin(g.time * 0.5 + (e.school ?? 0)) * 1.2 : e.ang + e.turn;
    // 위아래로만 헤매지 않게 옆으로 누운 방향을 좋아한다
    goal = Math.atan2(Math.sin(drift) * 0.55, Math.cos(drift));
    if (e.def.move === 'school' && (e.school ?? 0) % 2 > 1) goal = Math.PI - goal;
  }
  steer(e, goal, e.scare > 0 ? 9 : 2.6, dt);
  toward(e, Math.cos(e.ang) * speed, Math.sin(e.ang) * speed, 3, dt);
}

function shoot(g, e, dt, R) {
  const { gun } = e.def;
  if (!gun || g.phase !== 'play') return;
  e.reload -= dt;
  const dx = g.player.x - e.x;
  const dy = g.player.y - e.y;
  const d = Math.hypot(dx, dy);
  if (e.reload > 0 || d > gun.range * R || e.scare > 0) return;
  e.reload = gun.every * rand(0.85, 1.35);
  const a = Math.atan2(dy, dx) + rand(-0.12, 0.12);
  g.shots.push({ x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r, vx: Math.cos(a) * gun.speed * R, vy: Math.sin(a) * gun.speed * R, homing: !!gun.homing, laser: e.type === 'warship', life: gun.homing ? 3.6 : 2.6, r: R * (gun.homing ? 0.24 : 0.16) });
  g.sound.shot();
}

const MOVES = {
  swim,
  school: swim,
  float(g, e, dt, R) {
    swim(g, e, dt, R);
    e.vx *= 0.985;
    e.vy += Math.sin(g.time * 2 + e.wander) * R * dt * 2;
  },
  drift(g, e, dt, R) {
    e.wander += dt * 0.4;
    const s = e.def.sp * R;
    toward(e, Math.cos(e.wander + e.id) * s, Math.sin(e.wander * 0.8 + e.id * 2) * s * 0.6, 1, dt);
  },
  static(g, e) { e.vx = 0; e.vy = 0; },
  ground(g, e, dt, R) {
    const dx = g.player.x - e.x;
    const d = Math.hypot(dx, g.player.y - e.y);
    let v = e.def.sp * R * 0.5;
    if ((e.def.flee || g.canEat(e) || e.scare > 0) && d < 8 * R) { e.dir = dx > 0 ? -1 : 1; v = e.def.sp * R * 1.25; } else if (e.def.bite && !g.canEat(e) && d < SIGHT * R) { e.dir = dx > 0 ? 1 : -1; v = 4.2 * R; }
    e.vx = damp(e.vx, e.dir * v, 5, dt);
    e.vy = 0;
  },
  traffic(g, e, dt, R) {
    e.vx = damp(e.vx, e.dir * e.def.sp * R * (e.scare > 0 ? 1.8 : 1), 3, dt);
    e.vy = 0;
  },
  patrol(g, e, dt, R) {
    const dx = g.player.x - e.x;
    const edible = g.canEat(e);
    if (Math.abs(dx) < 12 * R + e.r) e.dir = (edible || e.scare > 0 ? -1 : 1) * Math.sign(dx || 1);
    e.vx = damp(e.vx, e.dir * R * (edible ? 3.8 : 2.8), 1.6, dt);
    e.vy = 0;
  },
  gunner(g, e, dt, R) {
    const dx = g.player.x - e.x;
    const gap = Math.abs(dx);
    e.dir = dx > 0 ? 1 : -1;
    const want = e.scare > 0 ? -7 : gap > 9 * R ? e.def.sp : gap < 5.5 * R ? -e.def.sp * 0.7 : 0;
    e.vx = damp(e.vx, e.dir * want * R, 2.4, dt);
    e.vy = 0;
    shoot(g, e, dt, R);
  },
  rail(g, e, dt, R) {
    const dx = g.player.x - e.x;
    const edible = g.canEat(e);
    // 멀리 지나가면 되돌아온다. 다 자란 뒤에는 느려져서 따라잡을 수 있다
    if (Math.abs(dx) > 26 * R + e.r * 2) e.dir = Math.sign(dx);
    e.vx = damp(e.vx, e.dir * R * (edible ? 3.4 : e.def.sp), 1.2, dt);
    e.y = damp(e.y, -railHeight(), 6, dt);
    e.vy = 0;
  },
  fly(g, e, dt, R) {
    const away = e.scare > 0 ? 2 : 1;
    toward(e, e.dir * e.def.sp * R * away, Math.sin(g.time * 1.3 + e.id) * R * 0.5, 2, dt);
    if (e.y > -e.r * 3) e.vy -= R * dt * 4;
  },
  hover(g, e, dt, R) {
    const dx = g.player.x - e.x;
    const dy = g.player.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const want = e.scare > 0 ? -7 : d > 11 * R ? e.def.sp : d < 8 * R ? -e.def.sp : 0;
    toward(e, (dx / d) * want * R + Math.cos(g.time + e.id) * R, (dy / d) * want * R + Math.sin(g.time * 1.2 + e.id) * R, 2, dt);
    e.dir = dx > 0 ? 1 : -1;
    shoot(g, e, dt, R);
  },
  strafe(g, e, dt, R) {
    const dx = g.player.x - e.x;
    if (Math.abs(dx) > 24 * R) e.dir = Math.sign(dx);
    const lift = clamp(g.player.y - 6 * R - e.y, -R * 2, R * 2);
    toward(e, e.dir * e.def.sp * R, lift, 1.8, dt);
    if (Math.sign(dx) === e.dir) shoot(g, e, dt, R);
  },
  pass(g, e, dt, R) {
    e.ang = e.dir > 0 ? 0 : Math.PI;
    toward(e, e.dir * e.def.sp * R * (e.scare > 0 ? 2 : 1), Math.sin(g.time * 0.4) * R * 0.4, 2, dt);
  },
  fixed(g, e) { e.vx = 0; e.vy = 0; },
};

const FACES_DIR = new Set(['ground', 'traffic', 'patrol', 'gunner', 'rail', 'fly', 'hover', 'strafe']);
export const facesDir = (e) => FACES_DIR.has(e.def.move);

/** @param {number} R 지금 단계의 내 몸 크기. 속도가 언제나 화면에서 비슷하게 보이도록 기준으로 쓴다 */
export function updateEntities(g, dt, R) {
  const mazy = g.region.maze;
  for (const e of g.ents) {
    e.age += dt;
    e.phase += dt * (e.scare > 0 ? 2.4 : 1.1);
    if (e.scare > 0) e.scare -= dt;
    MOVES[e.def.move](g, e, dt, R);
    // 아메바의 흡입에 붙잡히면 느려진다
    const held = e.held > 0 ? HELD_SLOW : 1;
    if (e.held > 0) e.held -= dt;
    e.x += (e.vx * held + (e.pushX ?? 0)) * dt;
    e.y += (e.vy * held + (e.pushY ?? 0)) * dt;
    e.pushX = 0;
    e.pushY = 0;
    if (mazy) {
      if (pushOut(e, Math.min(e.r, 400)) && e.scare <= 0 && e.lock <= 0) e.ang += Math.PI * 0.5 * dt * 6;
    } else if (g.region.ground) {
      const floor = -(e.def.sit ?? 0.9) * e.r;
      if (e.y > floor) { e.y = floor; if (e.vy > 0) e.vy = 0; }
      const top = g.region.sky ? -Infinity : g.ceiling() + e.r;
      if (e.y < top) e.y = top;
    }
  }
}

export function updateShots(g, dt, R) {
  const p = g.player;
  for (const s of g.shots) {
    s.life -= dt;
    if (s.homing) {
      const v = Math.hypot(s.vx, s.vy);
      let a = Math.atan2(s.vy, s.vx);
      a += clamp(angleDiff(a, Math.atan2(p.y - s.y, p.x - s.x)), -1.7 * dt, 1.7 * dt);
      s.vx = Math.cos(a) * v;
      s.vy = Math.sin(a) * v;
      if (Math.random() < 0.5) g.fx.mote(s.x, s.y, 0, 0, s.r * 0.8, 30, 2.4);
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (g.region.ground && s.y > 0) s.life = 0;
    if (Math.hypot(s.x - p.x, s.y - p.y) < p.r * 0.8 + s.r) {
      s.life = 0;
      g.fx.burst(s.x, s.y, R * 0.5, 30, 8);
      g.hurt(s.x, s.y, s.homing ? MISSILE_DMG : 1);
      continue;
    }
    const clone = g.clones.find((c) => !c.dead && Math.hypot(s.x - c.x, s.y - c.y) < R * CLONE_R + s.r);
    if (clone) {
      s.life = 0;
      clone.dead = true;
      g.fx.burst(clone.x, clone.y, R * 0.6, g.spec.hue, 14);
      g.sound.pop();
    }
  }
  g.shots = g.shots.filter((s) => s.life > 0);
}

/** 길쭉한 몸까지 고려해 가장 가까운 점까지의 거리 */
export function distanceTo(e, x, y) {
  const { ax = 0, ay = 0 } = e.def;
  let nx = e.x;
  let ny = e.y;
  if (ax) {
    const a = facesDir(e) || e.def.move === 'static' ? 0 : e.ang;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const k = clamp((x - e.x) * ux + (y - e.y) * uy, -ax * e.r, ax * e.r);
    nx += ux * k;
    ny += uy * k;
  }
  if (ay) ny += clamp(y - e.y, -ay * e.r, ay * e.r);
  return Math.hypot(x - nx, y - ny);
}

