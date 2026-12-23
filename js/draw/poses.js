/**
 * 미리 그려 둘 수 없는, 멀리 뻗는 부분(왜가리 목, 너구리 앞발, 개구리 혀, 메기 빨아들이기)을 매번 그린다.
 * render.js 가 몸 그림을 그린 뒤 몸 기준 좌표(1 = 몸 반지름, 앞이 +x)로 부른다.
 */
import { createPen, oval } from './pen.js';
import { sprite } from './sprites.js';
import { heronNeck, heronHead, heronNeckPath, raccoonShoulder } from './sewer3.js';
import { joint, limb } from './sewerKit.js';

const INK = '#0a0d14';

/** 물고 있는 먹이: 그 먹이의 그림을 부리나 앞발 끝에 작게 그린다 */
function carried(c, e, x, y, a) {
  const k = e.carry.r / e.r;
  const s = sprite(e.carry.type, 'food', e.phase);
  const half = s.half * k;
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.drawImage(s.canvas, -half, -half, half * 2, half * 2);
  c.restore();
}

const OVERLAY = {
  heron(c, e, mode) {
    if (!e.head) return;
    const p = createPen(c, { hue: e.def.hue, mode, live: true });
    heronNeck(p, c, heronNeckPath(e.head));
    const [hx, hy] = e.head;
    const a = e.headA ?? 0;
    if (e.carry) carried(c, e, hx + Math.cos(a) * 1.05, hy + Math.sin(a) * 1.05, a + Math.PI / 2);
    heronHead(p, c, hx, hy, a, 0);
  },
  raccoon(c, e, mode) {
    if (!e.paw || !(e.pose > 0.4)) return;
    const p = createPen(c, { hue: e.def.hue, mode, live: true });
    const sh = raccoonShoulder(e.pose);
    const hand = e.paw;
    limb(p, [sh, joint(sh, hand, 0.75, -1), hand], [0.24, 0.15], e.def.hue, 'mid');
    if (e.carry) carried(c, e, hand[0], hand[1] + 0.1, 0);
    // 사람 손 같은 검은 앞발과 손가락
    p.fill(oval(hand[0], hand[1], 0.11, 0.08), INK);
    for (const dx of [-0.08, -0.02, 0.04, 0.1]) p.line((x) => { x.moveTo(hand[0] + dx * 0.6, hand[1]); x.lineTo(hand[0] + dx, hand[1] + 0.12); }, { w: 0.035, glow: 0, color: INK });
  },
  bullfrog(c, e) {
    if (!e.tongue) return;
    const [tx, ty] = e.tongue;
    c.lineCap = 'round';
    c.strokeStyle = '#ff7a9a';
    c.lineWidth = 0.09;
    c.beginPath(); c.moveTo(0.9, 0.12); c.lineTo(tx, ty); c.stroke();
    c.fillStyle = '#ff5a82';
    c.beginPath(); c.arc(tx, ty, 0.13, 0, Math.PI * 2); c.fill();
  },
  catfish(c, e, mode, time) {
    if (!(e.pose > 0)) return;
    // 입 앞으로 빨려 들어가는 물결
    c.lineCap = 'round';
    c.lineWidth = 0.05;
    for (let i = 0; i < 6; i++) {
      const k = ((time * 2.2 + i / 6) % 1);
      const d = 0.4 + (1 - k) * 2.2;
      const a = ((i % 3) - 1) * 0.45;
      c.strokeStyle = `rgba(200,240,255,${0.5 * k * e.pose})`;
      c.beginPath();
      c.arc(2.5 + Math.cos(a) * d, 0.1 + Math.sin(a) * d, 0.22 + (1 - k) * 0.3, Math.PI - 0.8 + a, Math.PI + 0.8 + a);
      c.stroke();
    }
  },
};

export function drawPoseOverlay(c, e, mode, time) {
  OVERLAY[e.type]?.(c, e, mode, time);
}
