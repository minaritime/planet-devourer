import { hash, clamp, damp, rand } from '../util.js';

/**
 * 하수구: 깊은 물길(헤엄)과 물 위에 끝없이 이어지는 철망 점검 통로 한 줄(걷기).
 * 바닥은 y = 0, 물 표면은 y = -DEPTH * S. 지형은 고정이고(S = SEWER_UNIT) 내가 자라도 커지지 않는다.
 * 통로는 아래에서는 뚫고 올라가고 위에서는 밟는다.
 */
export const SEWER_UNIT = 100;
export const DEPTH = 30;
/** 통로가 물 위로 떠 있는 높이 */
const WALK_H = 0.6;
export const WALK_THICK = 0.3;
const PIPE_GAP = 25;
/** 배수관 구멍 반지름(S 배) */
const PIPE_R = 2.2;
/** 걷는 동물이 턱 끝에서 돌아서는 여유 */
const EDGE_ROOM = 0.6;
/** 장어 */
const EEL_SENSE = 9;
const EEL_LUNGE = 11;
const EEL_LUNGE_SEC = 1.2;
const EEL_BACK = 6;
const EEL_REST = 2.4;
const EEL_TETHER = 13;
/** 머리를 내밀고 지켜보기 시작하는 거리(EEL_SENSE 의 배), 아무도 없으면 들어가기까지 */
const EEL_PEEK_SENSE = 1.6;
const EEL_PEEK_LEAVE = 1.4;
/** 장어 머리 끝이 몸 가운데에서 떨어진 거리(그림 기준, 몸 반지름 배) */
export const EEL_HEAD = 2.8;
/** 머리를 내밀었을 때 관 밖으로 나온 길이(몸 반지름 배) */
const EEL_PEEK_OUT = 1.7;

export const surfaceY = (S) => -DEPTH * S;
export const walkTop = (S) => surfaceY(S) - WALK_H * S;

/** 통로(끝없이 이어진 한 줄) */
const catwalk = (S) => ({ id: 'walk', x0: -Infinity, x1: Infinity, top: walkTop(S) });
export const ledgesIn = (x0, x1, S) => [{ ...catwalk(S), x0, x1 }];
export const ledgeById = (id, S) => catwalk(S);
export const nearestLedge = (x, S) => catwalk(S);

/** 배수관 입구: 물속 뒷벽에 일정한 간격. 장어가 숨는다 */
const pipeY = (i, S) => surfaceY(S) + (3 + hash(i, 9, 91) * (DEPTH - 6)) * S;
export function pipesIn(x0, x1, S) {
  const out = [];
  const L = PIPE_GAP * S;
  for (let i = Math.floor(x0 / L) - 1; i <= Math.floor(x1 / L) + 1; i++) {
    const x = (i + 0.3 + hash(i, 8, 91) * 0.4) * L;
    if (x > x0 && x < x1) out.push({ i, x, y: pipeY(i, S), r: PIPE_R * S });
  }
  return out;
}
export const pipeAt = (i, S) => ({ x: (i + 0.3 + hash(i, 8, 91) * 0.4) * PIPE_GAP * S, y: pipeY(i, S) });

/** 떨어지는 발(footPrev → foot)이 통로 윗면을 지나면 그 높이. tol: 몸이 자라 발이 조금 내려가도 그대로 서 있게 하는 여유 */
export function landingTop(x, footPrev, foot, S, tol = 0.01) {
  const top = walkTop(S);
  return footPrev <= top + tol && foot >= top ? top : null;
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
 * 턱 위를 걷는 동물(바퀴벌레, 쥐, 들개, 너구리). 끝에서 돌아서고, 흡입에 끌려 턱 밖으로 나가면 물에 빠진다.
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

/**
 * 장어(곰치처럼): 배수관 속에 숨어 눈만 빛내다가, 무언가 다가오면 머리를 내밀고 지켜보며 입을 뻐끔거린다.
 * 더 가까이 오면 튀어나와 물고, 앞을 본 채 뒷걸음으로 관 속에 들어간다.
 * e.hx, e.hy: 관 입구(그림이 관 밖 부분만 그린다). e.tucked: 관에 몸이 걸쳐 있어 물지 않는 동안.
 */
export function eel(g, e, dt, R, S) {
  const home = pipeAt(e.pipe, S);
  e.hx = home.x;
  e.hy = home.y;
  e.hr = PIPE_R * S;
  e.modeT = (e.modeT ?? 0) - dt;
  const p = g.player;
  const turnTo = (a, rate) => { e.ang += clamp(Math.atan2(Math.sin(a - e.ang), Math.cos(a - e.ang)), -rate * dt, rate * dt); };
  const toward = (x, y, sp, rate) => {
    turnTo(Math.atan2(y - e.y, x - e.x), rate);
    e.vx = damp(e.vx, Math.cos(e.ang) * sp, 4, dt);
    e.vy = damp(e.vy, Math.sin(e.ang) * sp, 4, dt);
  };
  /** 머리 끝이 관 입구에서 out(몸 반지름 배)만큼 나오도록 몸 가운데를 옮긴다 */
  const slide = (out, rate) => {
    const k = (out - EEL_HEAD) * e.r;
    e.vx = damp(e.vx, (home.x + Math.cos(e.ang) * k - e.x) * rate, 6, dt);
    e.vy = damp(e.vy, (home.y + Math.sin(e.ang) * k - e.y) * rate, 6, dt);
  };
  e.tucked = e.mode !== 'lunge';
  if (e.mode === 'lunge') {
    e.pose = 1;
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
    // 입을 다물고 관 쪽을 등진 채 뒷걸음질
    e.pose = undefined;
    const headX = e.x + Math.cos(e.ang) * EEL_HEAD * e.r;
    const headY = e.y + Math.sin(e.ang) * EEL_HEAD * e.r;
    if (Math.hypot(headX - home.x, headY - home.y) > EEL_HEAD * e.r) turnTo(Math.atan2(headY - home.y, headX - home.x), 3);
    const cx = home.x - Math.cos(e.ang) * EEL_HEAD * e.r;
    const cy = home.y - Math.sin(e.ang) * EEL_HEAD * e.r;
    const d = Math.hypot(cx - e.x, cy - e.y);
    const sp = Math.min(EEL_BACK * R, d * 3);
    e.vx = damp(e.vx, ((cx - e.x) / (d || 1)) * sp, 5, dt);
    e.vy = damp(e.vy, ((cy - e.y) / (d || 1)) * sp, 5, dt);
    if (d < e.r * 0.4) { e.mode = 'hide'; e.modeT = EEL_REST; }
    return;
  }
  const best = g.phase === 'play' ? eelTarget(g, e, home, (EEL_SENSE * EEL_PEEK_SENSE) * R + e.r, S) : null;
  if (best) e.seen = 0;
  else e.seen = (e.seen ?? 0) + dt;
  if (e.mode === 'peek') {
    // 머리를 내밀고 다가온 것을 바라보며 입을 뻐끔거린다(곰치가 숨 쉬는 모습)
    e.pose = 0.2 + 0.2 * Math.max(0, Math.sin(g.time * 2.4 + e.id));
    if (best) turnTo(Math.atan2(best.obj.y - home.y, best.obj.x - home.x), 2.5);
    slide(EEL_PEEK_OUT, 3);
    if (e.seen > EEL_PEEK_LEAVE) { e.mode = 'hide'; return; }
    if (best && best.d < EEL_SENSE * R + e.r && e.modeT <= 0) {
      e.prey = best;
      e.mode = 'lunge';
      e.modeT = EEL_LUNGE_SEC * rand(0.9, 1.1);
    }
    return;
  }
  // 관 속에 숨어 눈만 빛낸다
  e.mode = 'hide';
  e.pose = undefined;
  slide(-0.3, 4);
  turnTo(Math.sin(g.time * 0.5 + e.id) * 0.6 + (e.dir > 0 ? 0 : Math.PI), 1);
  if (best) e.mode = 'peek';
}

/** 관 입구에서 sense 안의 가장 가까운 물속 상대(나, 또는 장어보다 많이 작은 먹이) */
function eelTarget(g, e, home, sense, S) {
  const p = g.player;
  let best = null;
  let bestD = sense;
  if (inWater(p, S)) {
    const d = Math.hypot(p.x - home.x, p.y - home.y);
    if (d < bestD) { bestD = d; best = { kind: 'player', obj: p, d }; }
  }
  for (const o of g.ents) {
    if (o === e || o.gone || o.hazard || o.owner || o.r > e.r * 0.6 || !inWater(o, S)) continue;
    const d = Math.hypot(o.x - home.x, o.y - home.y);
    if (d < bestD) { bestD = d; best = { kind: 'ent', obj: o, d }; }
  }
  return best;
}

/** 땅 동물(턱 위)인지 */
export const LAND = new Set(['ledge']);
