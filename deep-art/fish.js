/** 몸집에 따른 움직임: 큰 괴수는 천천히 돌고 묵직하게 덮친다 */
export const BUILD = {
  small: { turnTime: 0.42, steer: 3.2, beat: [2.2, 7], dash: 2.7, near: 260 },
  giant: { turnTime: 0.85, steer: 1.9, beat: [1.3, 3.4], dash: 2.6, near: 380 },
};
const FOLLOW_DELAY = 0.34;
const TURN_DELAY = 0.13;
const MAX_PITCH = 0.75;
const LUNGE = { wind: 0.16, dash: 0.3, rest: 0.45 };
/** 천천히 다닐 때: 꼬리를 몇 번 차고(burst) 몸을 곧게 펴 미끄러진다(coast). 빨리 갈 때는 쉬지 않고 찬다 */
const GLIDE = { beats: 2, coast: [0.45, 0.95], from: 0.75, thrust: 0.3, push: 1.25, drift: 0.35, swim: 0.08, beat: 0.2 };
const BRAKE = { gain: 1.6, rate: 8 };
const approach = (v, to, rate, dt) => v + (to - v) * (1 - Math.exp(-rate * dt));
const rand = (a, b) => a + Math.random() * (b - a);

/** 차기와 미끄러지기의 차례. left 는 차기면 남은 물결 각(라디안), 미끄러지기면 남은 초 */
function nextGait(fish, cruising, turned, dt) {
  const burst = { gait: 'burst', gaitLeft: GLIDE.beats * Math.PI * 2 };
  if (!cruising) return burst;
  if (fish.gait === 'coast') return fish.gaitLeft - dt > 0 ? { gait: 'coast', gaitLeft: fish.gaitLeft - dt } : burst;
  const left = (fish.gait === 'burst' ? fish.gaitLeft : burst.gaitLeft) - turned;
  return left > 0 ? { gait: 'burst', gaitLeft: left } : { gait: 'coast', gaitLeft: rand(...GLIDE.coast) };
}

export const createFish = (options) => ({
  x: 0, y: 0, vx: 0, vy: 0, face: 1, side: 1, pitch: 0, phase: Math.random() * 6, swim: 0.5, open: 0,
  trail: [], lunge: -1, gulp: 0, speed: 420, scale: 0.5, build: BUILD.small, gait: 'burst', gaitLeft: 0, brake: 0, ...options,
});

/** 머리의 옛 방향을 찾아 몸이 뒤따라 휘게 한다 */
function past(fish, key, age) {
  const { trail } = fish;
  if (!trail.length) return fish[key];
  const time = trail[0].time - age;
  for (let i = 1; i < trail.length; i++) {
    if (trail[i].time > time) continue;
    const [a, b] = [trail[i - 1], trail[i]];
    return b[key] + ((a[key] - b[key]) * (time - b.time)) / Math.max(1e-6, a.time - b.time);
  }
  return trail[trail.length - 1][key];
}

/** 옆모습이 납작해지는 순간은 빠르게 지나가게 한다 */
const facing = (turn) => Math.sign(turn) * Math.abs(Math.sin((turn * Math.PI) / 2)) ** 0.55;

export const poseOf = (fish) => ({
  phase: fish.phase, swim: fish.swim, open: fish.open, brake: fish.brake,
  speed: Math.hypot(fish.vx, fish.vy) / fish.speed,
  pitchAt: (s) => past(fish, 'pitch', s * FOLLOW_DELAY),
  faceAt: (s) => facing(past(fish, 'face', s * TURN_DELAY)),
});

export const startLunge = (fish) => (fish.lunge < 0 ? { ...fish, lunge: 0 } : fish);
export const isBiting = (fish) => fish.lunge >= LUNGE.wind * 0.6 && fish.lunge < LUNGE.wind + LUNGE.dash;

function jawTarget(fish, eager) {
  if (fish.gulp > 0) return -1;
  if (fish.lunge >= 0 && fish.lunge < LUNGE.wind + LUNGE.dash) return 1;
  return eager * 0.7 + (1 - eager) * (0.04 + 0.1 * Math.sin(fish.phase * 0.35));
}

/** target 쪽으로 헤엄친다. eager(0~1)는 먹이가 가까워 입을 벌리는 정도 */
export function stepFish(fish, target, eager, time, dt) {
  const { build } = fish;
  const dx = target.x - fish.x;
  const dy = target.y - fish.y;
  const dist = Math.hypot(dx, dy) || 1;
  const lunge = fish.lunge < 0 ? -1 : fish.lunge + dt > LUNGE.wind + LUNGE.dash + LUNGE.rest ? -1 : fish.lunge + dt;
  const winding = lunge >= 0 && lunge < LUNGE.wind;
  const dashing = lunge >= LUNGE.wind && lunge < LUNGE.wind + LUNGE.dash;
  const pace = dashing ? build.dash : winding ? 0.25 : Math.min(1, dist / build.near);
  const cruising = !dashing && !winding && pace < GLIDE.from;
  const coasting = cruising && fish.gait === 'coast';
  const push = coasting ? GLIDE.thrust : cruising ? GLIDE.push : 1;
  const want = dist < 14 && !dashing ? 0 : fish.speed * pace * push;
  const dirX = dashing ? fish.side * Math.cos(fish.pitch) : dx / dist;
  const dirY = dashing ? Math.sin(fish.pitch) : dy / dist;
  const rate = dashing ? 12 : coasting ? build.steer * GLIDE.drift : build.steer;
  const vx = approach(fish.vx, dirX * want, rate, dt);
  const vy = approach(fish.vy, dirY * want, rate, dt);
  const side = !dashing && Math.abs(dx) > 40 ? Math.sign(dx) : fish.side;
  const gap = side - fish.face;
  const face = fish.face + Math.sign(gap) * Math.min(Math.abs(gap), (2 * dt) / build.turnTime);
  const aim = Math.atan2(vy, Math.abs(vx) + fish.speed * 0.25);
  const pitch = dashing ? fish.pitch : approach(fish.pitch, Math.max(-MAX_PITCH, Math.min(MAX_PITCH, aim)), 6, dt);
  const speed = Math.hypot(vx, vy) / fish.speed;
  const stroke = winding ? 1.1 : coasting ? GLIDE.swim : 0.32 + Math.min(1, speed) * 0.55;
  const swim = approach(fish.swim, cruising && !coasting ? Math.max(stroke, 0.75) : stroke, coasting ? 3 : 6, dt);
  const turned = dt * (build.beat[0] + Math.min(2.4, speed) * build.beat[1]) * (coasting ? GLIDE.beat : 1);
  const slowing = (Math.hypot(fish.vx, fish.vy) - Math.hypot(vx, vy)) / (fish.speed * dt);
  const brake = approach(fish.brake, Math.max(0, Math.min(1, slowing * BRAKE.gain)) * (coasting ? 0.3 : 1), BRAKE.rate, dt);
  const next = {
    ...fish, vx, vy, side, face, pitch, swim, lunge, brake, ...nextGait(fish, cruising, turned, dt),
    x: fish.x + vx * dt, y: fish.y + vy * dt,
    phase: fish.phase + turned,
    gulp: Math.max(0, fish.gulp - dt),
    trail: [{ time, pitch, face }, ...fish.trail.filter((k) => k.time > time - FOLLOW_DELAY - 0.1)],
  };
  return { ...next, open: approach(fish.open, jawTarget(next, eager), next.gulp > 0 ? 34 : 15, dt) };
}
