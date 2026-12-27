/** deep-art 의 헤엄(fish.js)을 몸 크기와 상관없이 쓰기: 몸길이를 760 단위로 놓고 계산한 뒤 m 로 되돌린다 */
import { BUILD, createFish, stepFish } from '../deep-art/fish.js';

const LOCAL = 760;
const BEAT = 1.6;   // 몸길이로 빨리 다니는 만큼 꼬리도 빨리 찬다
const quick = (build) => ({ ...build, beat: build.beat.map((b) => b * BEAT) });
export const BUILDS = { small: quick(BUILD.small), giant: quick(BUILD.giant) };
export const GIANT_FROM = 16;
export const buildOf = (stage) => (stage >= GIANT_FROM ? BUILDS.giant : BUILDS.small);

export const newSwimmer = (options) => createFish({ side: Math.random() < 0.5 ? 1 : -1, ...options });

/** fish.size(m), fish.speed(m/s) 인 물고기를 target 쪽으로 한 걸음 */
export function swimToward(fish, target, eager, time, dt) {
  const u = fish.size / LOCAL;
  const local = { ...fish, x: fish.x / u, y: fish.y / u, vx: fish.vx / u, vy: fish.vy / u, speed: fish.speed / u };
  const next = stepFish(local, { x: target.x / u, y: target.y / u }, eager, time, dt);
  return { ...next, x: next.x * u, y: next.y * u, vx: next.vx * u, vy: next.vy * u, speed: fish.speed };
}
