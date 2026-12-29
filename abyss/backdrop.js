/** 배경 거인: 멀리서 흐릿하게 지나가는 아주 큰 생물. 닿지 않는 그림이라 화면 단위(가운데가 0)로 산다 */
import { CREATURES } from './data.js';
import { buildOf, calmBuild, newSwimmer, swimToward } from './motion.js';

const GIANT = {
  above: 9,                 // 내 단계보다 이만큼 위의 생물(약 60배 이상)
  last: 32,                 // 이보다 큰 생물은 없다(해구의 그림자)
  first: [3, 7], every: [10, 20],
  length: [1.3, 2.4],       // 화면 높이의 이만큼
  pace: 0.15,               // 초당 화면 높이
  spread: 0.25,
  parallax: 0.25,           // 멀리 있어서 카메라가 움직인 만큼의 이만큼만 밀린다
};
export const GIANT_LOOK = { fog: 0.65, light: 0.75 };   // 멀리 있어서 물빛에 흐리게

const rand = (a, b) => a + Math.random() * (b - a);

export const createBackdrop = (time = 0) => ({ giant: null, at: time + rand(...GIANT.first), time: null, shift: null });

function spawn(stage, view) {
  const pool = CREATURES.filter((t) => t.stage >= Math.min(stage + GIANT.above, GIANT.last));
  const type = pool[Math.floor(Math.random() * pool.length)];
  const dir = Math.random() < 0.5 ? 1 : -1;
  const size = view.h * rand(...GIANT.length);
  const speed = view.h * GIANT.pace;
  const fish = newSwimmer({
    x: -dir * (view.w / 2 + size * 0.6), y: rand(-1, 1) * view.h * GIANT.spread, size, speed, build: calmBuild(buildOf(type.stage), speed / size, type.whale),
  });
  return { ...fish, side: dir, face: dir, vx: dir * speed, art: type.art, dir };
}

/** 한 걸음: 때가 되면 거인을 들이고, 헤엄치게 하고, 카메라가 움직인 만큼 조금 밀어 준다. shift 는 화면 단위 카메라 이동 누적 */
export function stepBackdrop(back, { time, stage, shift, view }) {
  if (back.time !== null && time < back.time) return createBackdrop(time);   // 새 판(시간이 0부터 다시)
  const dt = back.time === null ? 0 : Math.min(0.05, time - back.time);
  const moved = back.shift ? { x: shift.x - back.shift.x, y: shift.y - back.shift.y } : { x: 0, y: 0 };
  const base = { ...back, time, shift: { ...shift } };
  const g = back.giant;
  if (!g) return time >= back.at ? { ...base, giant: spawn(stage, view) } : base;
  const swum = swimToward(g, { x: g.x + g.dir * g.size * 4, y: g.y }, 0, time, dt);
  const giant = { ...swum, x: swum.x - moved.x * GIANT.parallax, y: swum.y - moved.y * GIANT.parallax };
  if (giant.x * g.dir > view.w / 2 + g.size * 0.7) return { ...base, giant: null, at: time + rand(...GIANT.every) };
  return { ...base, giant };
}
