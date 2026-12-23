/**
 * 하수구 먹이의 고유 움직임: 바퀴벌레(멈췄다 달렸다 지그재그), 쥐왕(떼로 밀려오듯 울컥울컥),
 * 미꾸라지(바닥 진흙에 파고든다), 장구벌레(물 위에 매달려 있다 꿈틀대며 가라앉는다),
 * 황소개구리(다리를 차서 나아가고 혀로 작은 먹이를 낚아챈다).
 */
import { damp, rand } from '../util.js';
import { surfaceY } from './sewer.js';
import { toLocal, devour } from './sewerHunt.js';

/** 이번 프레임 움직임을 k 배로 (entities.js 가 vx 만큼 옮기기 전에 더하거나 뺀다) */
function gait(e, dt, k) {
  e.x += e.vx * dt * (k - 1);
  e.y += e.vy * dt * (k - 1);
}
const nearPlayer = (g, e, k, R) => Math.hypot(g.player.x - e.x, g.player.y - e.y) < k * R + e.r;

export function roach(g, e, dt, R, S, base) {
  base();
  // 짧게 달리고 멈칫하기를 되풀이한다. 놀라면 더 빠르게
  const beat = Math.sin(g.time * 8 + e.id * 1.7) + Math.sin(g.time * 5.1 + e.id * 0.6);
  gait(e, dt, beat > -0.3 ? 1.7 : 0.05);
  if (beat < -1.4 && Math.random() < dt * 3) e.dir = -e.dir;
}

export function ratking(g, e, dt, R, S, base) {
  base();
  // 여러 마리가 엉킨 몸이 울컥울컥 밀려온다
  gait(e, dt, 0.25 + 1.6 * Math.max(0, Math.sin(g.time * 3.4 + e.id)));
}

const LOACH_HIDE = [2.2, 3.6];
export function loach(g, e, dt, R, S, base) {
  const bottom = -e.r * 0.6;
  if (e.mode === 'hide') {
    // 진흙 속: 거의 안 보이고 움직이지 않는다. 바로 옆까지 오면 튀어 달아난다
    e.vx = 0; e.vy = 0; e.y = bottom;
    e.modeT -= dt;
    if (e.modeT <= 0 || nearPlayer(g, e, 1.2, R)) { e.mode = undefined; e.scare = Math.max(e.scare, 0.6); }
    return;
  }
  base();
  const scared = g.canEat(e) && nearPlayer(g, e, 7, R);
  if (scared) e.vy = damp(e.vy, 6 * R, 4, dt);
  else e.vy += (bottom - e.r * 2 - e.y) * 0.4 * dt;
  if (scared && e.y > bottom - e.r * 0.3) { e.mode = 'hide'; e.modeT = rand(...LOACH_HIDE); }
}

export function larvae(g, e, dt, R, S, base) {
  base();
  const hang = surfaceY(S) + e.r * 1.1;
  if (nearPlayer(g, e, 6, R)) e.vy = damp(e.vy, 3.2 * R, 5, dt);
  else e.vy = damp(e.vy, (hang - e.y) * 1.2, 2, dt);
  // 몸을 접었다 폈다 하며 위아래로 꿈틀댄다
  e.y += Math.sin(g.time * 13 + e.id) * R * 1.1 * dt;
  e.x += Math.sin(g.time * 7 + e.id * 2) * R * 0.6 * dt;
}

const FROG = { kick: 1.05, kickFast: 0.55, push: 2.6, drag: 2.2, tongue: 0.26, tongueReach: 2.8, tongueRest: 1.8 };
export function bullfrog(g, e, dt, R, S, base) {
  const vx = e.vx;
  const vy = e.vy;
  base();
  const want = Math.hypot(e.vx, e.vy);
  // 헤엄은 뒷다리 차기: 찰 때 확 나가고 접는 동안 미끄러진다
  const decay = Math.exp(-FROG.drag * dt);
  e.vx = vx * decay;
  e.vy = vy * decay;
  const period = want > e.def.sp * R * 1.1 ? FROG.kickFast : FROG.kick;
  e.kick = (e.kick ?? Math.random()) + dt / period;
  if (e.kick >= 1) {
    e.kick -= 1;
    const push = Math.max(want, e.def.sp * R) * FROG.push;
    e.vx += Math.cos(e.ang) * push * 0.6;
    e.vy += Math.sin(e.ang) * push * 0.6;
  }
  const k = e.kick;
  e.pose = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
  frogTongue(g, e, dt);
}

function frogTongue(g, e, dt) {
  e.tongueRest = (e.tongueRest ?? rand(0, 1)) - dt;
  if (e.lick) {
    e.lick.t += dt;
    const o = e.lick.obj;
    const k = e.lick.t / FROG.tongue;
    if (o.gone || k >= 1) { e.lick = null; e.tongue = null; e.tongueRest = FROG.tongueRest; return; }
    // 반까지는 뻗고, 그 뒤로는 먹이를 붙여 입으로 당긴다
    const [lx, ly] = toLocal(e, o.x, o.y);
    const out = k < 0.5 ? k * 2 : 2 - k * 2;
    e.tongue = [0.9 + (lx - 0.9) * out, 0.12 + (ly - 0.12) * out];
    if (k >= 0.5 && !e.lick.caught) { e.lick.caught = true; devour(g, e, o); }
    return;
  }
  if (e.tongueRest > 0) return;
  for (const o of g.ents) {
    if (o === e || o.gone || o.hazard || o.owner || o.r > e.r * 0.5) continue;
    const [lx, ly] = toLocal(e, o.x, o.y);
    if (lx > 0.6 && Math.hypot(lx - 0.9, ly) < FROG.tongueReach && Math.abs(ly) < lx) { e.lick = { obj: o, t: 0, caught: false }; return; }
  }
}
