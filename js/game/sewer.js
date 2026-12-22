import { hash, clamp, damp, rand } from '../util.js';

/**
 * 하수구: 장애물 없는 물길(헤엄)과 물 위의 턱(걷기). 바닥은 y = 0, 물 표면은 y = -DEPTH * S.
 * S 는 지형의 크기 단위로, 내가 자라면 함께 커진다(game.js 의 geoR). 그래서 어느 단계에서나 같은 비율로 보인다.
 */
export const DEPTH = 12;
/** 턱이 놓이는 구간의 길이 */
const SEG = 30;
export const LEDGE_THICK = 0.7;
/** 걷는 동물이 턱 끝에서 돌아서는 여유 */
const EDGE_ROOM = 0.6;
/** 왜가리 */
const HERON_REACH = 2.4;
const HERON_WINDUP = 0.45;
const HERON_STAB = 0.32;
const HERON_BACK = 0.9;
const HERON_REST = 1.6;
/** 장어 */
const EEL_SENSE = 9;
const EEL_LUNGE = 11;
const EEL_LUNGE_SEC = 1.2;
const EEL_BACK = 6;
const EEL_REST = 2.4;
const EEL_TETHER = 13;

export const surfaceY = (S) => -DEPTH * S;

/** 구간 i 의 턱들. kind 0 은 물 바로 위의 낮은 턱, 1 은 높은 턱(있을 때만) */
function segmentLedges(i, S) {
  const L = SEG * S;
  const surf = surfaceY(S);
  const lowStart = (i + hash(i, 1, 91) * 0.3) * L;
  const lowLen = (10 + hash(i, 2, 91) * 8) * S;
  const out = [{ id: `${i}:0`, x0: lowStart, x1: lowStart + lowLen, top: surf - (0.9 + hash(i, 3, 91) * 0.9) * S }];
  if (hash(i, 4, 91) < 0.6) {
    const start = lowStart + lowLen * (0.35 + hash(i, 5, 91) * 0.4);
    out.push({ id: `${i}:1`, x0: start, x1: start + (6 + hash(i, 6, 91) * 4) * S, top: surf - (4.2 + hash(i, 7, 91) * 0.8) * S });
  }
  return out;
}

export function ledgesIn(x0, x1, S) {
  const out = [];
  const L = SEG * S;
  for (let i = Math.floor(x0 / L) - 1; i <= Math.floor(x1 / L); i++) out.push(...segmentLedges(i, S));
  return out.filter((l) => l.x1 > x0 && l.x0 < x1);
}

export function ledgeById(id, S) {
  const [i, k] = id.split(':').map(Number);
  return segmentLedges(i, S)[k] ?? null;
}

/** 배수관 입구: 물속 뒷벽. 장어가 숨는다 */
export function pipesIn(x0, x1, S) {
  const out = [];
  const L = SEG * S;
  for (let i = Math.floor(x0 / L) - 1; i <= Math.floor(x1 / L) + 1; i++) {
    const x = (i + 0.55 + hash(i, 8, 91) * 0.3) * L;
    if (x > x0 && x < x1) out.push({ i, x, y: -(1.8 + hash(i, 9, 91) * 4.2) * S, r: 1.6 * S });
  }
  return out;
}
export const pipeAt = (i, S) => ({ x: (i + 0.55 + hash(i, 8, 91) * 0.3) * SEG * S, y: -(1.8 + hash(i, 9, 91) * 4.2) * S });

/** 떨어지는 발(footPrev → foot)이 x 에서 걸리는 턱 윗면. 없으면 null */
/** tol: 몸이 자라 발이 조금 내려가도 턱에 그대로 서 있게 하는 여유 */
export function landingTop(x, footPrev, foot, S, tol = 0.01) {
  let best = null;
  for (const l of ledgesIn(x - 1, x + 1, S)) {
    if (x < l.x0 || x > l.x1) continue;
    if (footPrev <= l.top + tol && foot >= l.top && (best === null || l.top < best)) best = l.top;
  }
  return best;
}

/** 가장 가까운 턱(동물을 놓을 때) */
export function nearestLedge(x, S) {
  const list = ledgesIn(x - SEG * S, x + SEG * S, S);
  let best = null;
  let bestD = Infinity;
  for (const l of list) {
    const d = x < l.x0 ? l.x0 - x : x > l.x1 ? x - l.x1 : 0;
    if (d < bestD) { bestD = d; best = l; }
  }
  return best;
}

/** 물속 생물은 물 밖으로 나가지 않고 바닥을 뚫지 않는다 */
export function keepInWater(e, S) {
  let top = surfaceY(S) + e.r * 0.45;
  let bottom = -e.r * 0.6;
  // 물보다 큰 것(어릴 때의 주인 악어)은 물 한가운데에 둔다
  if (top > bottom) { top = (top + bottom) / 2; bottom = top; }
  if (e.y < top) { e.y = top; if (e.vy < 0) e.vy = 0; }
  if (e.y > bottom) { e.y = bottom; if (e.vy > 0) e.vy = 0; }
}

/**
 * 턱 위를 걷는 동물(바퀴벌레, 쥐, 들개, 작업자). 끝에서 돌아서고, 흡입에 끌려 턱 밖으로 나가면 물에 빠진다.
 * @returns {boolean} 아직 턱 위에 있으면 true(물에 빠졌으면 false)
 */
export function walkLedge(g, e, dt, R, S) {
  const l = e.ledge ? ledgeById(e.ledge, S) : null;
  if (!l || e.x < l.x0 - e.r * 0.3 || e.x > l.x1 + e.r * 0.3) {
    e.ledge = null;
    return false;
  }
  const p = g.player;
  const dx = p.x - e.x;
  const near = Math.abs(dx) < 8 * R && Math.abs(p.y - e.y) < 5 * R;
  let v = e.def.sp * R * 0.45;
  if (near && (g.canEat(e) || e.scare > 0)) { e.dir = dx > 0 ? -1 : 1; v = e.def.sp * R * 1.2; } else if (near && e.def.bite && !g.canEat(e) && g.phase === 'play') { e.dir = dx > 0 ? 1 : -1; v = e.def.sp * R; }
  const room = e.r * EDGE_ROOM;
  if (e.x < l.x0 + room) e.dir = 1;
  if (e.x > l.x1 - room) e.dir = -1;
  e.vx = damp(e.vx, e.dir * v, 5, dt);
  e.vy = 0;
  e.y = l.top - (e.def.sit ?? 1) * e.r;
  return true;
}

/** 물에 빠진 땅 동물은 가라앉다가 수면 가까이에서 허우적댄다 */
export function fallen(g, e, dt, R, S) {
  const surf = surfaceY(S);
  if (e.y < surf) {
    e.vy += 60 * R * dt;
    return;
  }
  e.vy = damp(e.vy, (surf + e.r * 0.6 - e.y) * 2, 3, dt);
  e.vx = damp(e.vx, Math.sin(g.time * 2 + e.id) * R, 2, dt);
}

const inWater = (o, S) => o.y > surfaceY(S);

/** 왜가리의 먹잇감: 물속의 나, 또는 물속의 작은 먹이 */
function heronTarget(g, e, S) {
  const reach = e.r * HERON_REACH;
  let best = null;
  let bestD = reach;
  const p = g.player;
  if (g.phase === 'play' && inWater(p, S)) {
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (d < bestD) { bestD = d; best = { kind: 'player', obj: p }; }
  }
  for (const o of g.ents) {
    if (o === e || o.gone || o.hazard || o.owner || !inWater(o, S) || o.r > e.r * 0.6) continue;
    const d = Math.hypot(o.x - e.x, o.y - e.y);
    if (d < bestD) { bestD = d; best = { kind: 'ent', obj: o }; }
  }
  return best;
}

/**
 * 왜가리: 턱 위에 서 있다가 물속을 내리찍는다. 웅크림(예고) → 찌르기 → 제자리로.
 */
export function heron(g, e, dt, R, S) {
  const l = e.ledge ? ledgeById(e.ledge, S) : null;
  if (!l) { e.gone = true; return; }
  const home = { x: clamp(e.homeX ?? (l.x0 + l.x1) / 2, l.x0, l.x1), y: l.top - (e.def.sit ?? 1) * e.r };
  e.modeT = (e.modeT ?? 0) - dt;
  e.vx = 0;
  e.vy = 0;
  if (e.mode === 'windup') {
    if (e.modeT <= 0) { e.mode = 'stab'; e.modeT = HERON_STAB; }
    return;
  }
  if (e.mode === 'stab') {
    const k = 1 - e.modeT / HERON_STAB;
    e.x = home.x + (e.aimX - home.x) * Math.sin(k * Math.PI * 0.5);
    e.y = home.y + (e.aimY - home.y) * Math.sin(k * Math.PI * 0.5);
    if (e.prey?.kind === 'ent' && !e.prey.obj.gone && Math.hypot(e.prey.obj.x - e.x, e.prey.obj.y - e.y) < e.r * 0.7 + e.prey.obj.r) {
      e.prey.obj.gone = true;
      g.fx.burst(e.prey.obj.x, e.prey.obj.y, e.prey.obj.r * 0.6, e.prey.obj.def.hue, 10);
    }
    if (e.modeT <= 0) { e.mode = 'back'; e.modeT = HERON_BACK; }
    return;
  }
  if (e.mode === 'back') {
    e.x = damp(e.x, home.x, 6, dt);
    e.y = damp(e.y, home.y, 6, dt);
    if (e.modeT <= 0) { e.mode = 'rest'; e.modeT = HERON_REST; }
    return;
  }
  e.x = damp(e.x, home.x, 4, dt);
  e.y = home.y;
  if (e.mode === 'rest' && e.modeT > 0) return;
  e.mode = 'wait';
  const t = heronTarget(g, e, S);
  if (!t) return;
  e.prey = t;
  e.dir = t.obj.x > e.x ? 1 : -1;
  e.aimX = t.obj.x;
  e.aimY = t.obj.y;
  e.mode = 'windup';
  e.modeT = HERON_WINDUP;
}

/**
 * 장어: 배수관 속에 숨어 있다가 가까이 온 것을 향해 튀어나와 물고, 다시 관으로 돌아간다.
 */
export function eel(g, e, dt, R, S) {
  const home = pipeAt(e.pipe, S);
  e.modeT = (e.modeT ?? 0) - dt;
  const p = g.player;
  const toward = (x, y, sp, rate) => {
    const a = Math.atan2(y - e.y, x - e.x);
    e.ang += clamp(Math.atan2(Math.sin(a - e.ang), Math.cos(a - e.ang)), -rate * dt, rate * dt);
    e.vx = damp(e.vx, Math.cos(e.ang) * sp, 4, dt);
    e.vy = damp(e.vy, Math.sin(e.ang) * sp, 4, dt);
  };
  if (e.mode === 'lunge') {
    const t = e.prey;
    const alive = t && (t.kind === 'player' ? g.phase === 'play' : !t.obj.gone);
    const far = Math.hypot(e.x - home.x, e.y - home.y) > EEL_TETHER * R;
    if (!alive || far || e.modeT <= 0) { e.mode = 'back'; return; }
    toward(t.obj.x, t.obj.y, EEL_LUNGE * R, 7);
    if (t.kind === 'ent' && Math.hypot(t.obj.x - e.x, t.obj.y - e.y) < e.r * 0.8 + t.obj.r) {
      t.obj.gone = true;
      g.fx.burst(t.obj.x, t.obj.y, t.obj.r * 0.6, t.obj.def.hue, 10);
      e.mode = 'back';
    }
    if (t.kind === 'player' && Math.hypot(p.x - e.x, p.y - e.y) < e.r + p.r) e.mode = 'back';
    return;
  }
  if (e.mode === 'back') {
    toward(home.x, home.y, EEL_BACK * R, 5);
    if (Math.hypot(e.x - home.x, e.y - home.y) < e.r) { e.mode = 'hide'; e.modeT = EEL_REST; }
    return;
  }
  // 관 속에서 머리만 내밀고 기다린다
  e.mode = 'hide';
  e.vx = damp(e.vx, (home.x - e.x) * 3, 4, dt);
  e.vy = damp(e.vy, (home.y - e.y) * 3, 4, dt);
  e.ang = damp(e.ang, Math.sin(g.time * 0.8 + e.id) * 0.5 + (e.dir > 0 ? 0 : Math.PI), 2, dt);
  if (e.modeT > 0 || g.phase !== 'play') return;
  const sense = EEL_SENSE * R + e.r;
  let best = null;
  let bestD = sense;
  if (inWater(p, S)) {
    const d = Math.hypot(p.x - home.x, p.y - home.y);
    if (d < bestD) { bestD = d; best = { kind: 'player', obj: p }; }
  }
  for (const o of g.ents) {
    if (o === e || o.gone || o.hazard || o.owner || o.r > e.r * 0.6 || !inWater(o, S)) continue;
    const d = Math.hypot(o.x - home.x, o.y - home.y);
    if (d < bestD) { bestD = d; best = { kind: 'ent', obj: o }; }
  }
  if (!best) return;
  e.prey = best;
  e.mode = 'lunge';
  e.modeT = EEL_LUNGE_SEC * rand(0.9, 1.1);
}

/** 땅 동물(턱 위)인지 */
export const LAND = new Set(['ledge']);
