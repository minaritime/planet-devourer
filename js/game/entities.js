import { angleDiff, clamp, damp, rand } from '../util.js';
import * as blocks from './blocks.js';
import { drive, cop, knockedDown } from './topdown.js';
import * as sewer from './sewer.js';
import { clampSky, walksHere } from './walk.js';
import { railHeight } from './spawner.js';
import { hunt, digesting, isHunter, gulp } from './hunt.js';
import { heron } from './sewerHunt.js';
import { SEWER_STYLES } from './sewerStyles.js';
import { WILD_STYLES } from './wildStyles.js';
import { MISSILE_DMG, SHELL_DMG } from '../data/balance.js';
import { CLONE_SIZE as CLONE_R } from '../data/species.js';

const SIGHT = 10;
const CHASE_SPEED = 5.1;
const CHASE_TIME = 7;
const REST_TIME = 3.5;
const HELD_SLOW = 0.35;
const FLEE_SIGHT = 14;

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
  } else if (e.fleeT > 0 && e.fleeFrom) {
    // 나를 노리는 사냥꾼에게서 도망간다
    goal = Math.atan2(e.y - e.fleeFrom.y, e.x - e.fleeFrom.x);
    speed = Math.max(speed * 1.3, 4 * R);
  } else if (edible && (e.def.flee || e.owner || e.tier === g.tier) && d < 4.6 * R + e.r) {
    goal = Math.atan2(-dy, -dx);
    speed = Math.max(speed * 1.25, (e.owner ? 4.4 : 3.6) * R);
  } else if (isHunter(g, e)) {
    const h = hunt(g, e, dt, R, !edible && e.lock >= 0);
    if (h) {
      goal = h.goal;
      speed = Math.max(speed, h.speed);
      if (h.snap) e.ang = h.goal;
      // 나를 끝없이 따라오면 피할 재미가 없다. 쫓은 시간이 길면 잠깐 쉰다
      if (h.player) { e.lock += dt; if (e.lock > CHASE_TIME) e.lock = -REST_TIME; }
    } else if (digesting(e)) speed *= 0.5;
  } else if (!edible && e.def.bite && near && g.phase === 'play' && e.lock >= 0) {
    // 쫓다가 지치면 쉰다. 끝없이 따라오면 피할 재미가 없다
    e.lock += dt;
    if (e.lock > CHASE_TIME) e.lock = -REST_TIME;
    if (!e.owner || g.tier > 0) goal = Math.atan2(dy, dx);
    speed = Math.max(speed, (e.owner ? 3.4 : CHASE_SPEED) * R);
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

/** 쏘는 무기. 뒷골목 경찰처럼 경보 단계에 따라 무기가 바뀌는 것은 gunByAlert 로 고른다 */
const gunOf = (g, e) => (e.def.gunByAlert ? e.def.gunByAlert[Math.min(Math.floor(g.alert), e.def.gunByAlert.length - 1)] : e.def.gun);

function fire(g, e, gun, a, R) {
  const n = gun.burst ?? 1;
  const d = Math.hypot((e.aimX ?? g.player.x) - e.x, (e.aimY ?? g.player.y) - e.y);
  for (let i = 0; i < n; i++) {
    const b = a + (n > 1 ? (i - (n - 1) / 2) * 0.12 + rand(-0.04, 0.04) : 0);
    const sp = gun.speed * R;
    g.shots.push({
      x: e.x + Math.cos(b) * e.r, y: e.y + Math.sin(b) * e.r, vx: Math.cos(b) * sp, vy: Math.sin(b) * sp,
      homing: !!gun.homing, missile: !!gun.missile, shell: gun.shell ?? 0, laser: false,
      life: gun.shell ? Math.max(0.2, (d - e.r) / sp) : gun.homing ? 3.6 : 2.6,
      r: R * (gun.shell ? 0.34 : gun.missile ? 0.26 : 0.16),
      dmg: gun.missile ? MISSILE_DMG : gun.shell ? SHELL_DMG : 1,
    });
  }
  g.sound.shot();
}

function shoot(g, e, dt, R) {
  const gun = gunOf(g, e);
  if (!gun || g.phase !== 'play') return;
  e.reload -= dt;
  if (e.aimT > 0) {
    // 조준 중에는 선을 보여 주고, 끝나면 조준한 자리로 쏜다
    e.aimT -= dt;
    if (e.scare > 0) e.aimT = 0;
    else if (e.aimT <= 0) fire(g, e, gun, Math.atan2(e.aimY - e.y, e.aimX - e.x), R);
    return;
  }
  const dx = g.player.x - e.x;
  const dy = g.player.y - e.y;
  if (e.reload > 0 || Math.hypot(dx, dy) > gun.range * R || e.scare > 0) return;
  if (e.blind?.(g)) return;
  e.reload = gun.every * rand(0.85, 1.35);
  if (gun.aim) {
    Object.assign(e, { aimT: gun.aim, aimFor: gun.aim, aimX: g.player.x, aimY: g.player.y });
    return;
  }
  e.aimX = undefined;
  e.aimY = undefined;
  fire(g, e, gun, Math.atan2(dy, dx) + rand(-0.12, 0.12), R);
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
  /** 도로 경찰차: 나를 보면 반대쪽으로 달아난다 */
  flee(g, e, dt, R) {
    const dx = g.player.x - e.x;
    if (g.phase === 'play' && Math.abs(dx) < FLEE_SIGHT * R + e.r) { e.dir = dx > 0 ? -1 : 1; e.fled = true; }
    e.vx = damp(e.vx, e.dir * e.def.sp * R * (e.fled ? 1 : 0.6), 3, dt);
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
    // 한 번 지나가고 화면 밖으로 사라진다. 돌아오지 않고 다시 생겨난다
    const dx = g.player.x - e.x;
    const lift = clamp(g.player.y - 6 * R - e.y, -R * 2, R * 2);
    toward(e, e.dir * e.def.sp * R, lift, 1.8, dt);
    if (Math.sign(dx) === e.dir) shoot(g, e, dt, R);
  },
  pass(g, e, dt, R) {
    e.ang = e.dir > 0 ? 0 : Math.PI;
    toward(e, e.dir * e.def.sp * R * (e.scare > 0 ? 2 : 1), Math.sin(g.time * 0.4) * R * 0.4, 2, dt);
    if (e.def.gulps) gulp(g, e);
  },
  fixed(g, e) { e.vx = 0; e.vy = 0; },
  /** 하수구 턱을 걷는 동물. 턱에서 떨어지면 물에 빠져 허우적댄다 */
  ledge(g, e, dt, R) {
    if (e.ledge && sewer.walkLedge(g, e, dt, R, g.geoR)) return;
    sewer.fallen(g, e, dt, R, g.geoR);
  },
  heron(g, e, dt, R) { heron(g, e, dt, R, g.geoR); },
  eel(g, e, dt, R) { sewer.eel(g, e, dt, R, g.geoR); },
};
const ON_LAND = new Set(['ledge', 'heron']);
/** 걷는 지역에서 두 번 뛰어 닿는 높이까지만 나는 것 */
const FLIERS = new Set(['fly', 'hover']);

const FACES_DIR = new Set(['ground', 'traffic', 'patrol', 'gunner', 'rail', 'fly', 'hover', 'strafe', 'flee', 'ledge', 'heron']);
export const facesDir = (e) => !e.top && FACES_DIR.has(e.def.move);

/** 탑뷰 뒷골목에서의 움직임: 차는 차선, 경찰은 시야와 길찾기, 나머지 생물은 사방으로 걷는다 */
const TOP_DRIVES = new Set(['traffic', 'patrol', 'flee']);
function topMove(g, e, dt, R) {
  if (e.def.move === 'static') { MOVES.static(g, e); return; }
  if (knockedDown(e, dt)) return;
  if (e.def.gunByAlert) cop(g, e, dt, R, shoot);
  else if (TOP_DRIVES.has(e.def.move)) drive(g, e, dt, R);
  else swim(g, e, dt, R);
}
/** 경찰 누구에게도 보이지 않은 시간이 이만큼 지나면 경보가 빨리 내려간다 */
export const HIDDEN_SEC = 3;

/** @param {number} R 지금 단계의 내 몸 크기. 속도가 언제나 화면에서 비슷하게 보이도록 기준으로 쓴다 */
export function updateEntities(g, dt, R) {
  const top = g.region.top;
  const isSewer = g.region.mech === 'sewer';
  const lowSky = walksHere(g) && !isSewer;
  g.spotted = false;
  for (const e of g.ents) {
    e.top = top;
    e.age += dt;
    e.phase += dt * (e.scare > 0 ? 2.4 : 1.1);
    if (e.scare > 0) e.scare -= dt;
    if (e.fleeT > 0) e.fleeT -= dt;
    const style = (isSewer ? SEWER_STYLES : WILD_STYLES)[e.type];
    if (top) topMove(g, e, dt, R);
    else if (style) style(g, e, dt, R, g.geoR, () => MOVES[e.def.move](g, e, dt, R));
    else MOVES[e.def.move](g, e, dt, R);
    // 아메바의 흡입에 붙잡히면 느려진다
    const held = e.held > 0 ? HELD_SLOW : 1;
    if (e.held > 0) e.held -= dt;
    e.x += (e.vx * held + (e.pushX ?? 0)) * dt;
    e.y += (e.vy * held + (e.pushY ?? 0)) * dt;
    e.pushX = 0;
    e.pushY = 0;
    if (isSewer) {
      if (!ON_LAND.has(e.def.move) && e.def.move !== 'eel') sewer.keepInWater(e, g.geoR);
      if (e.def.move === 'eel' && e.mode !== 'hide') sewer.keepInWater(e, g.geoR);
      if (e.def.move === 'ledge' && !e.ledge) e.y = Math.min(e.y, -e.r * 0.6);
    } else if (lowSky && !e.owner && FLIERS.has(e.def.move)) clampSky(e, R);
    if (top) {
      if (!e.lane && e.def.move !== 'static' && blocks.pushOut(e, e.r * 0.8) && e.scare <= 0) e.ang += Math.PI * 0.5 * dt * 6;
    } else if (g.region.ground) {
      const floor = -(e.def.sit ?? 0.9) * e.r;
      if (e.y > floor) { e.y = floor; if (e.vy > 0) e.vy = 0; }
      const top = g.region.sky ? -Infinity : g.ceiling() + e.r;
      if (e.y < top) e.y = top;
    }
  }
  g.hiddenT = g.spotted ? 0 : (g.hiddenT ?? 0) + dt;
}

function explode(g, s, R) {
  s.life = 0;
  const blast = s.shell * R;
  g.fx.burst(s.x, s.y, blast * 0.6, 24, 22, 7);
  g.fx.ring(s.x, s.y, blast, 24, 4);
  g.shake = Math.max(g.shake, 0.6);
  const p = g.player;
  if (Math.hypot(p.x - s.x, p.y - s.y) < blast + p.r * 0.6) g.hurt(s.x, s.y, s.dmg);
  for (const c of g.clones) if (!c.dead && Math.hypot(c.x - s.x, c.y - s.y) < blast) c.dead = true;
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
    // 탑뷰에서는 건물이 총알을 막는다
    if (g.region.top && !s.shell && blocks.insideBuilding(s.x, s.y)) { s.life = 0; g.fx.burst(s.x, s.y, R * 0.3, 40, 5); continue; }
    const hit = Math.hypot(s.x - p.x, s.y - p.y) < p.r * 0.8 + s.r;
    // 포탄은 맞거나 조준한 자리에 닿으면 터지고, 터진 범위 안이면 다친다
    if (s.shell && (hit || s.life <= 0)) { explode(g, s, R); continue; }
    if (hit) {
      s.life = 0;
      g.fx.burst(s.x, s.y, R * 0.5, 30, 8);
      g.hurt(s.x, s.y, s.dmg ?? 1);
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
    const a = e.def.move === 'static' || (!e.top && facesDir(e)) ? 0 : e.ang;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const k = clamp((x - e.x) * ux + (y - e.y) * uy, -ax * e.r, ax * e.r);
    nx += ux * k;
    ny += uy * k;
  }
  if (ay) ny += clamp(y - e.y, -ay * e.r, ay * e.r);
  return Math.hypot(x - nx, y - ny);
}

