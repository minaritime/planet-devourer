import { PLAYER_SPEED } from '../data/balance.js';
import { CLONE_COUNT, CLONE_LIFE } from '../data/species.js';
import { angleDiff, clamp, damp, rand, TAU } from '../util.js';
import { pushOut } from './maze.js';
import { distanceTo } from './entities.js';

const DASH_SPEED = 30;
const SCARE_RANGE = 7;
/** 같은 상대를 연달아 겁주면 점점 덜 도망간다 */
const SCARE_SEC = [3, 1.7, 0.8];
const SCARE_FORGET = 10;
const SUCK_RANGE = 9;
const SUCK_HALF_ANGLE = 0.75;

export function movePlayer(g, dt, input, R) {
  const p = g.player;
  const active = g.phase === 'play' || g.phase === 'reveal';
  let speed = PLAYER_SPEED * g.spec.speed;
  if (g.spec.id === 'flagellate') speed *= 1 + Math.min(0.45, p.combo * 0.045);
  const dir = active ? input.direction(g) : { x: 0, y: 0 };
  if (g.spec.id === 'flagellate' && p.act > 0) {
    p.vx = Math.cos(p.dashAng) * DASH_SPEED * R;
    p.vy = Math.sin(p.dashAng) * DASH_SPEED * R;
  } else {
    p.vx = damp(p.vx, dir.x * speed * R, 5.5, dt);
    p.vy = damp(p.vy, dir.y * speed * R, 5.5, dt);
  }
  p.x += (p.vx + p.pushX) * dt;
  p.y += (p.vy + p.pushY) * dt;
  if (dir.x || dir.y) p.ang += clamp(angleDiff(p.ang, Math.atan2(dir.y, dir.x)), -11 * dt, 11 * dt);
  if (g.region.maze) pushOut(p, Math.min(p.r, 400));
  else if (g.region.ground) {
    p.y = clamp(p.y, g.ceiling() + p.r, -p.r * 0.9);
  }
}

export function useAbility(g, env) {
  const p = g.player;
  if (p.cool > 0) return;
  const { ability } = g.spec;
  p.cool = ability.cooldown;
  p.act = ability.duration;
  g.sound.ability(g.spec.id);
  env.on('ability');
  if (g.spec.id === 'flagellate') {
    p.dashAng = p.ang;
    p.scaredNow = new Set();
  }
  if (g.spec.id === 'colony') {
    const born = Array.from({ length: CLONE_COUNT }, (_, i) => {
      const a = (i / CLONE_COUNT) * TAU;
      return { x: p.x + Math.cos(a) * p.r, y: p.y + Math.sin(a) * p.r, vx: Math.cos(a) * p.r * 9, vy: Math.sin(a) * p.r * 9, life: CLONE_LIFE + rand(-0.6, 0.6), seed: i, full: 0 };
    });
    g.clones = [...g.clones, ...born].slice(-CLONE_COUNT);
  }
}

function suck(g, dt, R) {
  const p = g.player;
  const range = SUCK_RANGE * R;
  for (const e of g.ents) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > range + e.r) continue;
    if (Math.abs(angleDiff(p.ang, Math.atan2(-dy, -dx))) > SUCK_HALF_ANGLE) continue;
    const edible = g.canEat(e);
    const k = (edible ? 13 : 0) * R * (1.25 - d / (range + e.r));
    e.x += (dx / d) * k * dt;
    e.y += (dy / d) * k * dt;
  }
  for (let i = 0; i < 2; i++) {
    const a = p.ang + rand(-SUCK_HALF_ANGLE, SUCK_HALF_ANGLE);
    const d = range * rand(0.5, 1);
    g.fx.suck(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, p.x, p.y, R * rand(0.05, 0.12), g.spec.hue);
  }
}

function frighten(g, R) {
  const p = g.player;
  for (const e of g.ents) {
    if (g.canEat(e) || p.scaredNow.has(e.id)) continue;
    if (distanceTo(e, p.x, p.y) > SCARE_RANGE * R + e.r * 0.5) continue;
    p.scaredNow.add(e.id);
    if (g.time - e.scaredAt > SCARE_FORGET) e.scared = 0;
    e.scare = SCARE_SEC[Math.min(e.scared, SCARE_SEC.length - 1)];
    e.scared += 1;
    e.scaredAt = g.time;
    e.reload = Math.max(e.reload, e.scare);
    g.fx.ring(e.x, e.y, e.r * 0.8, g.spec.hue, 3);
  }
  g.fx.mote(p.x + rand(-1, 1) * p.r * 0.5, p.y + rand(-1, 1) * p.r * 0.5, 0, 0, p.r * 0.3, g.spec.hue, 1.6);
}

export function updateAbility(g, dt, R) {
  const p = g.player;
  if (p.act <= 0) return;
  p.act -= dt;
  if (g.phase !== 'play') { p.act = 0; return; }
  if (g.spec.id === 'amoeba') suck(g, dt, R);
  if (g.spec.id === 'flagellate') frighten(g, R);
}

export function updateClones(g, dt, R) {
  const p = g.player;
  const size = R * 0.42;
  g.clones.forEach((c, i) => {
    c.life -= dt;
    c.full -= dt;
    let best = null;
    let bestD = 11 * R;
    if (c.full <= 0 && g.phase === 'play') {
      for (const e of g.ents) {
        if (e.gone || e.owner || !g.canEat(e)) continue;
        if (g.clones.some((o) => o !== c && o.target === e.id)) continue;
        const d = Math.hypot(e.x - c.x, e.y - c.y);
        if (d < bestD) { bestD = d; best = e; }
      }
    }
    c.target = best?.id ?? null;
    const home = { x: p.x + Math.cos(g.time * 1.4 + i * 1.26) * p.r * 2.1, y: p.y + Math.sin(g.time * 1.4 + i * 1.26) * p.r * 2.1 };
    const to = best ?? home;
    const dx = to.x - c.x;
    const dy = to.y - c.y;
    const d = Math.hypot(dx, dy) || 1;
    const v = Math.min(d * 5, 10.5 * R);
    c.vx = damp(c.vx, (dx / d) * v, 6, dt);
    c.vy = damp(c.vy, (dy / d) * v, 6, dt);
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (g.region.maze) pushOut(c, size);
    if (best && d < size + best.r * 0.9) { g.eat(best, c); c.full = 0.55; }
  });
  g.clones = g.clones.filter((c) => c.life > 0);
}
