/**
 * 나라: 연합군의 탄(미사일, 로켓, 포탄, 탄도 미사일)과 괴수가 뱉은 탄, 폭발과 해일.
 * 연합군 탄은 괴수의 몸(타원)에 닿으면 체력을 깎고, 흡입에 걸리면 입으로 끌려가 응축탄이 된다.
 */
import { ARENA, KAIJU, SHOTS, GRAVITY, SPIT, WAVE, BUILDING, SHORE } from '../data/war.js';
import { rand, clamp, lerp, smooth } from '../util.js';
import { raidStep } from './warRaids.js';
import { TITAN, headPoint } from '../data/titanShape.js';

/** 탄도 미사일이 화면 위로 사라지는 높이 */
const OFF_TOP = -ARENA.sky - 400;
// 괴수 탄에 걸리는 중력(군대 포탄과 같다)
const SPIT_GRAVITY = GRAVITY;

/** 괴수 몸의 맞는 타원(가운데, 반지름) */
export function kaijuBody(k) {
  const R = KAIJU.r;
  return { x: k.x + k.face * KAIJU.hit.cx * R, y: k.y + KAIJU.hit.cy * R, rx: KAIJU.hit.rx * R, ry: KAIJU.hit.ry * R };
}

/** 점(반지름 r)이 괴수 몸에 닿았는지 */
export function touchesKaiju(k, x, y, r = 0) {
  const b = kaijuBody(k);
  const dx = (x - b.x) / (b.rx + r);
  const dy = (y - b.y) / (b.ry + r);
  return dx * dx + dy * dy < 1;
}

/** 입 자리: 고개를 든 만큼 따라간다(data/titanShape.js) */
export function mouthOf(k) {
  const [x, y] = headPoint(TITAN.mouth, k.headA ?? 0, k.tilt ?? 0);
  return { x: k.x + k.face * x * KAIJU.r, y: k.y + y * KAIJU.r };
}

/** 그 자리 땅(또는 수면)의 높이 */
export const groundAt = (x) => (x < ARENA.coast - 60 ? 0 : x > ARENA.coast + 60 ? -ARENA.land : -ARENA.land * ((x - ARENA.coast + 60) / 120));

/** 해안 비탈을 얼마나 올라왔는지(0 깊은 바다, 1 뭍) */
export const shoreAt = (x) => smooth((x - (ARENA.coast - SHORE.from)) / (SHORE.from + SHORE.to));

/** 괴수 몸 가운데의 높이: 바다에서는 배가 잠기고, 비탈을 오르면 뭍에서 발이 땅을 딛는다 */
export const standY = (x) => lerp(KAIJU.stand * KAIJU.r, -ARENA.land - KAIJU.feet * KAIJU.r, shoreAt(x));

/** 화면 가운데에서 가장자리까지(세계 단위) */
export const viewHalf = (g) => ({ w: g.view.w / 2 / g.cam.zoom, h: g.view.h / 2 / g.cam.zoom });

/** 연합군이 괴수를 향해 쏜다. 겨누는 자리는 몸 안에서 조금씩 흩어진다 */
export function fire(g, u, kind) {
  const def = SHOTS[kind];
  const k = g.k;
  const b = kaijuBody(k);
  const tx = b.x + rand(-0.7, 0.7) * b.rx;
  const ty = b.y + rand(-0.6, 0.5) * b.ry;
  const x = u.x + u.dir * u.def.r * 0.7;
  const y = u.y - u.def.r * 0.25;
  const s = { kind, def, x, y, vx: 0, vy: 0, age: 0, id: g.nextId++ };
  if (def.arc) {
    const T = def.flight * rand(0.9, 1.1);
    s.vx = (tx - x) / T;
    s.vy = (ty - y - 0.5 * GRAVITY * T * T) / T;
    s.mark = { x: tx, y: ty };
  } else if (def.fall) {
    s.phase = 'rise';
    s.x = u.x;
    s.y = u.y - u.def.r;
    s.vx = 0;
    s.vy = -1100;
  } else {
    const a = Math.atan2(ty - y, tx - x) + (def.homing ? rand(-0.5, 0.5) : rand(-0.04, 0.04));
    s.vx = Math.cos(a) * def.speed;
    s.vy = Math.sin(a) * def.speed;
  }
  g.shots.push(s);
  g.sound.shot?.();
}

/** 탄도 미사일: 위로 사라졌다가 괴수가 있던 자리에 예고 뒤 수직으로 떨어진다 */
function ballistic(g, s, dt) {
  if (s.phase === 'rise') {
    if (s.y > OFF_TOP) return;
    s.phase = 'warn';
    s.age = 0;
    s.mark = { x: clamp(g.k.x + rand(-0.4, 0.4) * KAIJU.r, ARENA.x0, ARENA.x1), y: 0, blast: s.def.blast };
    s.vy = 0;
    g.sound.siren?.();
    return;
  }
  if (s.phase === 'warn') {
    s.y = OFF_TOP;
    s.x = s.mark.x;
    if (s.age < s.def.warn) return;
    s.phase = 'fall';
    s.y = -ARENA.sky;
    s.vy = ARENA.sky / 0.55;
  }
}

/** 연합군 탄 움직이기. 맞으면 hurt, 떨어지면 물보라 */
export function updateShots(g, dt) {
  const k = g.k;
  const born = [];
  for (const s of g.shots) {
    s.age += dt;
    if (s.pullT > 0) { s.pullT -= dt; continue; }
    if (s.def.fall) ballistic(g, s, dt);
    if (s.def.raid && raidStep(g, s, born)) continue;
    if (s.def.arc) s.vy += GRAVITY * dt;
    if (s.def.homing) {
      const b = kaijuBody(k);
      const want = Math.atan2(b.y - s.y, b.x - s.x);
      const now = Math.atan2(s.vy, s.vx);
      const turn = clamp(Math.atan2(Math.sin(want - now), Math.cos(want - now)), -s.def.homing * dt, s.def.homing * dt);
      s.vx = Math.cos(now + turn) * s.def.speed;
      s.vy = Math.sin(now + turn) * s.def.speed;
    }
    if (s.phase === 'warn') continue;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.phase === 'rise') continue;
    if (s.def.fall && s.y >= groundAt(s.x)) {
      s.gone = true;
      blast(g, s.x, groundAt(s.x), s.def.blast, s.def.hue);
      const b = kaijuBody(k);
      if (Math.abs(b.x - s.x) < s.def.blast + b.rx * 0.6) g.hurt(s.def.dmg);
      continue;
    }
    if (touchesKaiju(k, s.x, s.y, s.def.r) && !k.under) {
      s.gone = true;
      g.fx.burst(s.x, s.y, s.def.r * 4, s.def.hue, 10, 4);
      g.hurt(s.def.dmg);
      continue;
    }
    if (s.y >= groundAt(s.x) || s.x < ARENA.x0 - 600 || s.x > ARENA.x1 + 600 || s.age > 9) {
      s.gone = true;
      splash(g, s.x, s.def.r * 3);
    }
  }
  g.shots = [...g.shots.filter((s) => !s.gone), ...born];
}

/** 물보라(바다) 또는 흙먼지(육지) */
export function splash(g, x, r) {
  const y = groundAt(x);
  const hue = y < 0 ? 30 : 195;
  for (let i = 0; i < 8; i++) g.fx.mote(x + rand(-r, r) * 0.4, y, rand(-0.6, 0.6) * r * 3, -rand(2, 6) * r, r * rand(0.15, 0.3), hue, 1.2);
}

/** 큰 폭발의 빛과 불꽃만(피해는 따로) */
export function blast(g, x, y, r, hue = 24) {
  g.fx.burst(x, y, r * 0.6, hue, 22, 5);
  g.fx.ring(x, y, r * 0.3, hue, 4);
  g.shake = Math.min(1, g.shake + 0.35);
}

/** 괴수가 뱉는다. 응축탄(삼킨 것이 있을 때)은 크게 터지고, 물줄기는 작게 터진다 */
export function spit(g, from, aim) {
  const ball = g.k.stock > 0;
  const def = ball ? SPIT.ball : SPIT.water;
  if (ball) g.k.stock -= 1;
  const v = spitVelocity(from, aim);
  g.spits.push({ x: from.x, y: from.y, vx: v.x, vy: v.y, ball, def, age: 0 });
  return def.cool;
}

/** 겨눈 곳에 떨어지는 낮은 포물선. 해안 절벽 뒤의 전차도 넘겨 맞힌다. 닿지 않는 곳이면 똑바로 */
function spitVelocity(from, aim) {
  const v = SPIT.speed;
  const dx = aim.x - from.x;
  const up = from.y - aim.y;
  const reach = v ** 4 - SPIT_GRAVITY * (SPIT_GRAVITY * dx * dx + 2 * up * v * v);
  if (Math.abs(dx) < 1 || reach < 0) {
    const a = Math.atan2(aim.y - from.y, aim.x - from.x);
    return { x: Math.cos(a) * v, y: Math.sin(a) * v };
  }
  const lift = Math.atan((v * v - Math.sqrt(reach)) / (SPIT_GRAVITY * Math.abs(dx)));
  return { x: Math.sign(dx) * Math.cos(lift) * v, y: -Math.sin(lift) * v };
}

const towerBox = (t) => ({ x0: t.x - BUILDING.r * 0.7, x1: t.x + BUILDING.r * 0.7, y0: t.top, y1: t.base });

/** 괴수 탄 움직이기: 군대나 건물에 닿거나 땅, 물에 떨어지면 터진다 */
export function updateSpits(g, dt, damageAt) {
  for (const s of g.spits) {
    s.age += dt;
    s.vy += SPIT_GRAVITY * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const hitUnit = g.units.some((u) => !u.dead && Math.hypot(u.x - s.x, u.y - s.y) < u.def.r * 0.9 + s.def.r);
    const hitTower = g.towers.some((t) => {
      if (t.dead) return false;
      const b = towerBox(t);
      return s.x > b.x0 && s.x < b.x1 && s.y > b.y0 && s.y < b.y1;
    });
    const out = s.y >= groundAt(s.x) || s.x < ARENA.x0 - 300 || s.x > ARENA.x1 + 300 || s.y < -ARENA.sky - 300 || s.age > 3;
    if (!hitUnit && !hitTower && !out) continue;
    s.gone = true;
    const hue = s.ball ? g.spec.hue : 190;
    if (s.ball) blast(g, s.x, s.y, s.def.radius, hue);
    else g.fx.burst(s.x, s.y, s.def.radius * 0.5, hue, 10, 4);
    if (s.y >= groundAt(s.x) - 5) splash(g, s.x, s.def.r * 2);
    damageAt(s.x, s.y, s.def.radius, s.def.dmg);
  }
  g.spits = g.spits.filter((s) => !s.gone);
}

/** 해일: 얼굴 쪽으로 밀려가며 바다와 육지의 군대, 낮게 나는 헬기, 해안 건물을 한 번씩 친다 */
export function updateWaves(g, dt, damage) {
  for (const w of g.waves) {
    const step = WAVE.speed * dt * w.dir;
    w.x += step;
    w.went += Math.abs(step);
    w.k = Math.min(1, w.went / 500) * (1 - Math.max(0, (w.went - WAVE.reach * 0.75) / (WAVE.reach * 0.25)));
    // 해일이 시작한 자리(괴수 몸 가운데)와 지금 앞머리 사이만 친다. 등 뒤는 치지 않는다
    const front = (x) => (w.dir > 0 ? x >= w.from && x <= w.x : x <= w.from && x >= w.x);
    for (const u of g.units) {
      if (u.dead || w.hit.has(u) || !front(u.x)) continue;
      if (u.def.where === 'air' && u.y < -WAVE.height * KAIJU.r * 2.2) continue;
      w.hit.add(u);
      damage(u, WAVE.dmg);
    }
    for (const t of g.towers) {
      if (t.dead || w.hit.has(t) || !front(t.x)) continue;
      w.hit.add(t);
      damage(t, WAVE.dmg);
    }
    if (Math.random() < 0.8) g.fx.mote(w.x, -WAVE.height * KAIJU.r * w.k * rand(0.3, 1), -w.dir * rand(100, 400), -rand(100, 300), 26, 190, 1);
    if (w.went > WAVE.reach) w.gone = true;
  }
  g.waves = g.waves.filter((w) => !w.gone);
}

