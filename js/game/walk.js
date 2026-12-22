import { damp, clamp } from '../util.js';
import { surfaceY, landingTop } from './sewer.js';

/**
 * 걷는 지역(도로, 도시, 하수구의 물 밖)에서 플레이어의 움직임. 중력이 있고, 점프는 우클릭이나 W.
 * 공중에서 한 번 더 뛸 수 있어 낮게 나는 먹이에 닿는다.
 */
export const GRAVITY = 70;
export const JUMP_V = 24;
const AIR_JUMPS = 1;
const WALK_SPEED = 0.9;
const SPLASH_KEEP = 0.35;
/** 물 표면에서 이만큼(내 몸 기준) 아래까지는 점프로 물 밖으로 뛰어오를 수 있다 */
const LEAP_DEPTH = 1.3;
/** 걷는 지역에서 먹이가 날 수 있는 가장 높은 곳(땅에서 내 몸 기준). 두 번 뛰면 닿는다 */
export const WALK_SKY = 7;

const isSewer = (g) => g.region.mech === 'sewer';

/** 지금 걷는 중인지(하수구는 물 밖일 때만) */
export const walking = (g, p) => !!g.region.walk && (!isSewer(g) || p.y < surfaceY(g.geoR));

function land(p) {
  p.onGround = true;
  p.airJumps = AIR_JUMPS;
}

/**
 * 걷기와 점프. 돌진 중(dashing)에는 중력을 잠깐 끈다.
 * @param {boolean} jump 이번 프레임에 점프를 눌렀는지
 */
export function walkStep(g, p, dir, speed, R, dt, jump, dashing) {
  const S = g.geoR;
  if (!dashing) p.vx = damp(p.vx, dir.x * speed * WALK_SPEED * R, 6, dt);
  if (jump && (p.onGround || p.airJumps > 0)) {
    if (!p.onGround) p.airJumps -= 1;
    p.vy = -JUMP_V * R;
    p.onGround = false;
    g.fx.ring(p.x, p.y + p.r * 0.9, p.r * 0.6, g.spec.hue, 2);
  }
  if (!dashing) p.vy += GRAVITY * R * dt;
  const footPrev = p.y + p.r * 0.9;
  p.x += (p.vx + p.pushX) * dt;
  p.y += (p.vy + p.pushY) * dt;
  const foot = p.y + p.r * 0.9;
  p.onGround = false;
  if (isSewer(g)) {
    const top = p.vy >= 0 ? landingTop(p.x, footPrev, foot, S, p.r * 0.25) : null;
    if (top !== null) { p.y = top - p.r * 0.9; p.vy = 0; land(p); }
    if (p.y > surfaceY(S)) {
      // 물에 빠지면 물보라가 일고 떨어지던 힘이 줄어든다
      g.fx.burst(p.x, surfaceY(S), p.r * 0.8, 175, 12, 6);
      p.vy *= SPLASH_KEEP;
    }
    p.y = Math.max(p.y, g.ceiling() + p.r);
    return;
  }
  const floor = -p.r * 0.9;
  if (p.y >= floor) { p.y = floor; p.vy = Math.min(0, p.vy); land(p); }
  p.y = Math.max(p.y, g.ceiling() + p.r);
}

/** 하수구 물속: 바닥을 뚫지 않고, 수면 가까이에서 점프하면 물 밖으로 뛰어오른다 */
export function swimInSewer(g, p, R, jump) {
  const S = g.geoR;
  const surf = surfaceY(S);
  p.y = Math.min(p.y, -p.r * 0.9);
  p.airJumps = AIR_JUMPS;
  if (jump && p.y < surf + p.r * LEAP_DEPTH + R) {
    p.y = surf - 1;
    p.vy = -JUMP_V * R * 1.05;
    g.fx.burst(p.x, surf, p.r, 175, 16, 8);
  }
}

/** 걷는 지역에서 나는 먹이가 너무 높이 올라가지 않게 */
export const skyLimit = (R, r) => -(WALK_SKY * R + r);

export const clampSky = (e, R) => { e.y = clamp(e.y, skyLimit(R, e.r), Infinity); };
