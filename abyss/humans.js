/** 인간: 경계도(본 몫 + 해친 몫), 배와 잠수부, 해경과 군대의 무기 */
import { ALERT, COAST, FORCES, HUMANS, NAVY_HUES, NOTICE_FROM } from './data.js';
import { shownDepth } from './world.js';

const CIVIL = ['diver', 'diver', 'boat', 'fishing', 'rsub'];
const CIVIL_FROM = 20;             // 이 단계부터 배와 잠수부가 보인다
const CIVIL_COUNT = 5;
const AREA = 3;                    // 인간은 내 둘레 화면 너비의 이만큼 안에 둔다
const SEEN = { gain: 5, hold: 3, fall: 5, max: 60 };
const BRIGHT = 220;                // 이보다 얕으면(화면 수심) 멀리서도 보인다
const GUN = { from: 3, speed: 110, life: 1.6, range: 120 };
const CHARGE = { cutter: 3, destroyer: 4, sink: 14, blast: 10 };
const TORPEDO = { from: 4, turn: 1.3, life: 11, range: 400 };
const SINK = { speed: 0.06, life: 9 };
const BITE_COOL = 0.5;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
let nextId = 1;

export const createHumans = (harm = 0) => ({ seen: 0, harm, lastSeen: -99, units: [], shots: [], blasts: [] });
export const alertOf = (h) => Math.min(100, h.seen + h.harm);
export const levelOf = (h) => ALERT.reduce((level, a, i) => (alertOf(h) >= a.at ? i : level), 0);

function newUnit(kind, x, force, navy) {
  const def = HUMANS[kind];
  const y = def.surface ? def.size * 0.012 : rand(...def.depth);
  return {
    id: nextId++, kind, def, x, y, dir: Math.random() < 0.5 ? 1 : -1, hp: Math.max(1, Math.round(def.size / 6)),
    cool: rand(0.5, 2), cool2: rand(1, 3), bite: 0, sink: -1, force, color: navy ? pick(NAVY_HUES) : null, slot: rand(-1, 1),
  };
}

const edgeX = (player, cam) => player.x + (Math.random() < 0.5 ? -1 : 1) * (0.55 + rand(0.05, 0.4)) * cam.w;
/** 부대는 내 몸이 커져도 따라올 수 있게 내 빠르기의 절반까지 빨라진다 */
const paceOf = (u, player) => (u.force ? Math.max(u.def.speed, player.speed * 0.5) : u.def.speed);

/** 경계도 단계에 맞게 배와 부대를 둔다. 더 필요 없는 부대는 떠난다 */
function tendUnits(units, player, cam, level) {
  const near = units.filter((u) => Math.abs(u.x - player.x) < cam.w * AREA * 1.5 && (u.sink < 0 || u.sink < SINK.life));
  const civil = player.stage >= CIVIL_FROM && level < 2 ? CIVIL_COUNT - near.filter((u) => !u.force).length : 0;
  const wanted = FORCES[level].reduce((need, kind) => ({ ...need, [kind]: (need[kind] ?? 0) + 1 }), {});
  const forces = Object.entries(wanted).flatMap(([kind, n]) => {
    const have = near.filter((u) => u.force && u.kind === kind && u.sink < 0).length;
    return Array.from({ length: Math.max(0, n - have) }, () => newUnit(kind, edgeX(player, cam), true, level >= 5));
  });
  const civilians = Array.from({ length: Math.max(0, civil) }, () => newUnit(pick(CIVIL), player.x + rand(-AREA, AREA) * cam.w * 0.5, false, false));
  return [...near, ...forces.slice(0, 2), ...civilians.slice(0, 1)];
}

function seesPlayer(u, player) {
  const bright = shownDepth(player.y) < BRIGHT;
  const range = (u.def.size * 3 + player.size * 8) * (bright ? 1.4 : 0.6) * (u.def.light ? 1.3 : 1) * player.ab.stealth;
  return Math.hypot(u.x - player.x, u.y - player.y) < range;
}

/** 쏘기, 떨어뜨리기, 어뢰 */
function fire(u, player, level) {
  const dx = player.x - u.x;
  const dy = player.y - u.y;
  const dist = Math.hypot(dx, dy) || 1;
  const shots = [];
  let { cool, cool2 } = u;
  if (u.def.gun && level >= GUN.from && cool <= 0 && dist < GUN.range + player.size * 3) {
    const speed = Math.max(GUN.speed, player.speed * 1.5);
    shots.push({ kind: 'bullet', x: u.x, y: u.y, vx: (dx / dist) * speed, vy: (dy / dist) * speed, life: GUN.life });
    cool = u.def.gun * rand(0.8, 1.2);
  }
  const charging = u.def.charge && level >= (CHARGE[u.kind] ?? 9) && Math.abs(dx) < 30 + player.size * 1.5;
  if (charging && cool2 <= 0) {
    shots.push({ kind: 'charge', x: u.x + rand(-1, 1) * u.def.size * 0.3, y: u.y + 2, vx: 0, vy: Math.max(CHARGE.sink, player.speed * 0.4), fuse: player.y + rand(-0.5, 0.5) * player.size, life: 60 });
    cool2 = u.def.charge * rand(0.8, 1.2);
  }
  if (u.def.torpedo && level >= TORPEDO.from && cool2 <= 0 && dist < TORPEDO.range + player.size * 6) {
    shots.push({ kind: 'torpedo', x: u.x, y: u.y, angle: Math.atan2(dy, dx), speed: Math.max(30, player.speed * 1.2), life: TORPEDO.life });
    cool2 = u.def.torpedo * rand(0.8, 1.2);
  }
  return { unit: { ...u, cool, cool2 }, shots };
}

function moveUnit(u, player, level, dt) {
  if (u.sink >= 0) return { ...u, sink: u.sink + dt, y: u.y + u.def.size * SINK.speed * dt };
  const running = !u.force && level >= 1;
  const leaving = u.force && !FORCES[level].includes(u.kind);
  const goal = u.force && !leaving ? player.x + u.slot * u.def.size : u.x + u.dir * 100;
  const dir = running || leaving ? Math.sign(u.x - player.x) || 1 : Math.sign(goal - u.x) || u.dir;
  const speed = paceOf(u, player) * (running ? 1.6 : 1) * (u.force && Math.abs(goal - u.x) < u.def.size * 0.4 ? 0.1 : 1);
  const depthGoal = u.def.depth ? Math.min(u.def.depth[1], Math.max(u.def.depth[0], u.force ? player.y : u.y)) : u.y;
  const y = running && u.kind === 'diver' ? u.y - dt * 0.5 : u.y + Math.sign(depthGoal - u.y) * Math.min(Math.abs(depthGoal - u.y), dt * speed * 0.3);
  return { ...u, dir, x: Math.max(COAST.x + u.def.size * 0.6, u.x + dir * speed * dt), y, cool: u.cool - dt, cool2: u.cool2 - dt, bite: Math.max(0, u.bite - dt) };
}

/** 날아가는 무기를 움직이고, 터진 자리와 나를 맞힌 횟수를 돌려준다 */
function moveShots(shots, player, dt) {
  const blasts = [];
  let hits = 0;
  const hitsMe = (s, r) => Math.hypot(s.x - player.x, s.y - player.y) < r;
  const left = shots.flatMap((s) => {
    if (s.kind === 'torpedo') {
      const want = Math.atan2(player.y - s.y, player.x - s.x);
      const turn = Math.atan2(Math.sin(want - s.angle), Math.cos(want - s.angle));
      const angle = s.angle + Math.max(-TORPEDO.turn * dt, Math.min(TORPEDO.turn * dt, turn));
      const t = { ...s, angle, x: s.x + Math.cos(angle) * s.speed * dt, y: s.y + Math.sin(angle) * s.speed * dt, life: s.life - dt };
      if (hitsMe(t, player.size * 0.4)) { hits += 1; blasts.push({ x: t.x, y: t.y, r: CHARGE.blast + player.size * 0.5, life: 0.6 }); return []; }
      return t.life > 0 ? [t] : [];
    }
    const t = { ...s, x: s.x + s.vx * dt, y: s.y + s.vy * dt, life: s.life - dt };
    if (s.kind === 'charge' && (t.y >= t.fuse || hitsMe(t, player.size * 0.4))) {
      const r = CHARGE.blast + player.size * 0.7;
      if (hitsMe(t, r)) hits += 1;
      blasts.push({ x: t.x, y: t.y, r, life: 0.6 });
      return [];
    }
    if (s.kind === 'bullet' && hitsMe(t, player.size * 0.3)) { hits += 1; return []; }
    return t.life > 0 ? [t] : [];
  });
  return { shots: left, blasts, hits };
}

/** 한 걸음. 돌려주는 hits 는 이번에 나를 맞힌 횟수 */
export function stepHumans(h, player, cam, time, dt) {
  const level = levelOf(h);
  const noticed = player.stage >= NOTICE_FROM && h.units.some((u) => u.sink < 0 && seesPlayer(u, player));
  const lost = time - h.lastSeen > SEEN.hold;
  const seen = noticed ? Math.min(SEEN.max, h.seen + SEEN.gain * dt) : lost ? Math.max(0, h.seen - SEEN.fall * dt) : h.seen;
  const fired = tendUnits(h.units, player, cam, level).map((u) => moveUnit(u, player, level, dt))
    .map((u) => (u.sink < 0 && player.stage >= NOTICE_FROM ? fire(u, player, level) : { unit: u, shots: [] }));
  const flying = moveShots([...h.shots, ...fired.flatMap((f) => f.shots)], player, dt);
  const units = fired.map((f) => f.unit).filter((u) => !(u.kind === 'diver' && u.y < 0.3 && level >= 1));
  const blasts = [...h.blasts.map((b) => ({ ...b, life: b.life - dt })).filter((b) => b.life > 0), ...flying.blasts];
  return { humans: { ...h, seen, lastSeen: noticed ? time : h.lastSeen, units, shots: flying.shots, blasts }, hits: flying.hits };
}

/** 내 입이 닿은 인간. 작으면 삼키고, 크면 물어뜯어 가라앉힌다. eaten 은 삼킨 몸 크기(영양분) */
export function biteHumans(h, mouth, player, biting) {
  let eaten = 0;
  let harm = 0;
  const units = h.units.flatMap((u) => {
    if (u.sink >= 0) return [u];
    const touching = Math.abs(mouth.x - u.x) < u.def.size * 0.5 + player.size * 0.1 && Math.abs(mouth.y - u.y) < u.def.size * (u.def.surface ? 0.03 : 0.14) + player.size * 0.2;
    if (!touching) return [u];
    if (u.def.size <= player.size * player.ab.eat) {
      eaten = Math.max(eaten, u.def.size);
      harm += u.def.harm;
      return [];
    }
    if (!biting || u.bite > 0) return [u];
    const hp = u.hp - Math.max(1, Math.round(player.size / 6));
    if (hp > 0) return [{ ...u, hp, bite: BITE_COOL }];
    harm += u.def.harm;
    return [{ ...u, hp: 0, sink: 0 }];
  });
  return { humans: { ...h, units, harm: Math.min(100, h.harm + harm) }, eaten };
}
