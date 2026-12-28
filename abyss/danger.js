/** 어둠 속 거인 경고: 깊어서 거인이 안 보일 때, 그 입이 가까울수록 화면 테두리가 붉게 뛴다 */
import { darkness, shownDepth } from './world.js';
import { isPasser } from './creatures.js';

const DANGER = {
  dark: [0.75, 0.85],     // 이 어둠부터 켜지기 시작해 여기서 다 켜진다(수심 약 330 m ~ 650 m)
  reach: 1.0,             // 입이 화면 너비의 이만큼 안으로 들어오면 경고가 시작된다
  head: 0.45,             // 화면 밖에서는 입 자리를 몸 가운데에서 몸길이의 이만큼 앞으로 잡는다
  beat: [0.7, 2.6],       // 멀 때와 가까울 때의 박동(번/초)
  edge: [0.16, 0.42],     // 붉은 테두리 두께(화면 짧은 변 대비): 멀 때와 가까울 때
  alpha: 0.75,
};

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 가장 가까운 지나가는 거인의 경고 세기(0~1)와 방향. 없으면 null */
export function dangerOf({ player, creatures, cam }, mouths) {
  const gate = smooth(...DANGER.dark, darkness(shownDepth(Math.max(0, player.y))));
  if (gate <= 0) return null;
  let best = null;
  for (const c of creatures) {
    if (!isPasser(c)) continue;
    const tip = mouths.get(c.id) ?? { x: c.x + c.passing * c.size * DANGER.head, y: c.y };
    const dx = tip.x - player.x;
    const dy = tip.y - player.y;
    const near = 1 - Math.min(1, Math.hypot(dx, dy) / (cam.w * DANGER.reach));
    if (near > 0 && (!best || near > best.near)) best = { near, angle: Math.atan2(dy, dx) };
  }
  return best && { ...best, level: best.near * gate };
}

/** 붉은 테두리: 가까울수록 짙고 두껍고 빨리 뛴다. 거인이 있는 쪽이 더 붉다 */
export function drawDanger(c, view, danger, time) {
  if (!danger || danger.level <= 0.01) return;
  const { near, level, angle } = danger;
  const rate = DANGER.beat[0] + (DANGER.beat[1] - DANGER.beat[0]) * near;
  const pulse = 0.55 + 0.45 * Math.pow(Math.abs(Math.sin(time * Math.PI * rate)), 3);
  const a = level * pulse * DANGER.alpha;
  const short = Math.min(view.w, view.h);
  const edge = short * (DANGER.edge[0] + (DANGER.edge[1] - DANGER.edge[0]) * near);
  const cx = view.w / 2;
  const cy = view.h / 2;
  const far = Math.hypot(cx, cy);
  const ring = c.createRadialGradient(cx, cy, Math.max(0, far - edge * 1.6), cx, cy, far);
  ring.addColorStop(0, 'rgba(150,18,14,0)');
  ring.addColorStop(1, `rgba(150,18,14,${a * 0.7})`);
  c.fillStyle = ring;
  c.fillRect(0, 0, view.w, view.h);
  const sx = cx + Math.cos(angle) * cx;
  const sy = cy + Math.sin(angle) * cy;
  const side = c.createRadialGradient(sx, sy, 0, sx, sy, edge * 2.2);
  side.addColorStop(0, `rgba(170,22,16,${a})`);
  side.addColorStop(1, 'rgba(170,22,16,0)');
  c.fillStyle = side;
  c.fillRect(0, 0, view.w, view.h);
}
