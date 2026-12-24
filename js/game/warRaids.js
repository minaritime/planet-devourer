/**
 * 나라: 때때로 화면 밖에서 날아오는 미사일 세 가지(12/24 사용자 요청, 유도 아님).
 * 오기 전 화면 가장자리에 경고가 뜨고(warn 초), 쏘는 순간 괴수가 있던 자리로 곧게 날아온다. 흡입으로 삼킬 수 있다.
 * 순항 미사일은 옆에서 몸 높이로 낮게, 극초음속 미사일은 위에서 아주 빠르게, 집속 미사일은 가까이 와서 작은 폭탄으로 흩어진다.
 */
import { SHOTS } from '../data/war.js';
import { rand, pickWeighted } from '../util.js';
import { kaijuBody, viewHalf } from './warShots.js';

/** 화면 밖으로 떨어진 거리 */
const MARGIN = 260;

/** 경고 중에는 화면이 움직여도 늘 화면 밖 같은 쪽에 둔다 */
function place(g, s) {
  const { w, h } = viewHalf(g);
  if (s.def.raid === 'side') {
    const b = kaijuBody(g.k);
    s.x = g.cam.x + s.side * (w + MARGIN);
    s.y = b.y + s.off * b.ry * 0.5;
    return;
  }
  const spread = s.def.raid === 'top' ? 0.2 + 0.5 * Math.abs(s.off) : 0.55 + 0.4 * Math.abs(s.off);
  s.x = g.k.x + s.side * spread * w;
  s.y = g.cam.y - h - MARGIN;
}

/** 미사일이 올 때가 되면 하나 보낸다(놀이 중에만) */
export function updateRaids(g, dt) {
  const raid = g.nation?.def.raid;
  if (!raid || g.phase !== 'play') return;
  g.raidT -= dt;
  if (g.raidT > 0) return;
  g.raidT = raid.every * rand(0.75, 1.25);
  const kind = pickWeighted(raid.mix);
  const s = { kind, def: SHOTS[kind], x: 0, y: 0, vx: 0, vy: 0, age: 0, id: g.nextId++, phase: 'warn', side: Math.random() < 0.5 ? -1 : 1, off: rand(-1, 1) };
  place(g, s);
  g.shots.push(s);
  if (kind === 'hyper') g.sound.siren?.();
}

function launch(g, s) {
  const b = kaijuBody(g.k);
  const aim = { x: b.x + rand(-0.3, 0.3) * b.rx, y: b.y + rand(-0.3, 0.3) * b.ry };
  const a = Math.atan2(aim.y - s.y, aim.x - s.x);
  s.vx = Math.cos(a) * s.def.speed;
  s.vy = Math.sin(a) * s.def.speed;
  s.aim = aim;
  s.phase = 'fly';
  g.sound.shot?.();
}

/** 집속 미사일: 겨눈 자리 가까이에서 작은 폭탄을 부채꼴로 흩뿌린다 */
function split(g, s, born) {
  const sp = s.def.split;
  const a = Math.atan2(s.vy, s.vx);
  for (let i = 0; i < sp.n; i++) {
    const ang = a + (i / (sp.n - 1) - 0.5) * sp.spread * 2;
    born.push({ kind: 'bomblet', def: SHOTS.bomblet, x: s.x, y: s.y, vx: Math.cos(ang) * sp.speed + s.vx * 0.35, vy: Math.sin(ang) * sp.speed + s.vy * 0.35, age: 0, id: g.nextId++ });
  }
  s.gone = true;
  g.fx.burst(s.x, s.y, 70, s.def.hue, 14, 4);
  g.sound.pop?.();
}

/** 탄 하나의 미사일 차례. true 면 이번 프레임에 더 움직이지 않는다(경고 중이거나 흩어짐) */
export function raidStep(g, s, born) {
  if (s.phase === 'warn') {
    place(g, s);
    if (s.age >= s.def.warn) launch(g, s);
    return true;
  }
  if (s.def.split && Math.hypot(s.aim.x - s.x, s.aim.y - s.y) < s.def.split.at) {
    split(g, s, born);
    return true;
  }
  return false;
}
