import { clamp, hash, rand } from '../util.js';

/** 지역마다 움직임을 바꾸는 장치. 플레이어와 주변 생물에게 함께 작용한다 */
const VENT_GAP = 1900;
const BAND = 900;
const LAMP_GAP = 1500;

export const ventsNear = (x0, x1) => {
  const out = [];
  for (let i = Math.floor(x0 / VENT_GAP) - 1; i <= Math.ceil(x1 / VENT_GAP); i++) {
    out.push({ x: (i + 0.2 + hash(i, 1) * 0.6) * VENT_GAP, w: 170 + hash(i, 2) * 160, h: 2600 + hash(i, 3) * 2600, i });
  }
  return out;
};
export const lampsNear = (x0, x1) => {
  const out = [];
  for (let i = Math.floor(x0 / LAMP_GAP) - 1; i <= Math.ceil(x1 / LAMP_GAP); i++) {
    if (hash(i, 5) < 0.78) out.push({ x: (i + 0.25 + hash(i, 6) * 0.5) * LAMP_GAP, h: 950 + hash(i, 7) * 350, half: 420 + hash(i, 8) * 130 });
  }
  return out;
};
/** 바닷물 층마다 흐르는 방향과 세기가 다르다. -1 ~ 1 */
export const currentAt = (y) => {
  const j = Math.floor(-y / BAND);
  const u = (-y / BAND) - j;
  return (hash(j, 11) - 0.5) * 2 * Math.sin(u * Math.PI);
};

const MECH = {
  vent(g, dt, R) {
    const push = (o, k) => {
      for (const v of ventsNear(o.x, o.x)) {
        const d = Math.abs(o.x - v.x);
        if (d < v.w && -o.y < v.h) o.pushY = (o.pushY ?? 0) - R * k * (1 - d / v.w) * (1 - (-o.y / v.h) ** 3);
      }
    };
    push(g.player, 9);
    g.ents.forEach((e) => { if (!e.owner && e.def.move !== 'ground') push(e, 5); });
    const hw = g.view.w / 2 / g.cam.zoom;
    for (const v of ventsNear(g.cam.x - hw, g.cam.x + hw)) {
      if (Math.random() < dt * 9) g.fx.mote(v.x + rand(-0.6, 0.6) * v.w, -rand(0, v.h * 0.8), 0, -R * 5, R * rand(0.05, 0.14), 24, 0.6);
    }
  },
  current(g, dt, R) {
    g.player.pushX += currentAt(g.player.y) * R * 3.4;
    g.ents.forEach((e) => { if (!e.owner && e.def.move !== 'ground') e.pushX = currentAt(e.y) * R * 2.2; });
  },
  sewer(g, dt, R) {
    g.flood.t -= dt;
    if (g.flood.t <= 0) {
      if (g.flood.on) g.flood = { on: false, t: rand(13, 18), dir: g.flood.dir };
      else { g.flood = { on: true, t: 4.2, dir: Math.random() < 0.5 ? -1 : 1 }; g.sound.wave(); }
    }
    if (!g.flood.on) return;
    const k = Math.sin((1 - g.flood.t / 4.2) * Math.PI) * g.flood.dir;
    g.player.pushX += k * R * 7;
    g.ents.forEach((e) => { e.pushX = k * R * 6; });
    const hw = g.view.w / 2 / g.cam.zoom;
    const hh = g.view.h / 2 / g.cam.zoom;
    for (let i = 0; i < 3; i++) g.fx.mote(g.cam.x + rand(-hw, hw), g.cam.y + rand(-hh, hh), k * R * 16, 0, R * rand(0.05, 0.12), 165, 1.4);
  },
  alley(g, dt) {
    const p = g.player;
    const lit = lampsNear(p.x, p.x).some((l) => {
      const up = -p.y;
      return up < l.h && Math.abs(p.x - l.x) < l.half * (1 - up / l.h) * 0.9 + p.r * 0.2;
    });
    g.lit = clamp(g.lit + (lit ? dt : -dt * 0.8), 0, 1);
    if (g.lit >= 1) g.raiseAlert(dt * 0.55);
  },
  road() {},
  city() {},
};

export function updateMechanics(g, dt, R) {
  g.player.pushX = 0;
  g.player.pushY = 0;
  MECH[g.region.mech](g, dt, R);
}
