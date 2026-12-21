import { TAU, clamp, rand, smooth } from '../util.js';
import { hsl } from './pen.js';
import { sprite } from './sprites.js';
import { drawPlayer, drawMini, drawCocoon } from './player.js';
import { drawBackdrop, drawEarth, drawGround, brickPattern } from './background.js';
import { ventsNear, lampsNear, currentAt } from '../game/mechanics.js';
import { wallsIn } from '../game/maze.js';
import { railHeight } from '../game/spawner.js';
import { facesDir } from '../game/entities.js';

const LARGE_ON_SCREEN = 78;
const glows = new Map();

/** 색마다 한 번만 만들어 두고 늘려 쓰는 빛 */
function glow(hue) {
  const key = Math.round((((hue % 360) + 360) % 360) / 12) * 12;
  if (!glows.has(key)) {
    const t = document.createElement('canvas');
    t.width = 64;
    t.height = 64;
    const c = t.getContext('2d');
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, hsl(key, 100, 92)); g.addColorStop(0.22, hsl(key, 100, 70, 0.85)); g.addColorStop(1, hsl(key, 100, 50, 0));
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    glows.set(key, t);
  }
  return glows.get(key);
}

const modeOf = (g, e) => {
  if (g.canEat(e)) return 'food';
  return e.def.bite || e.type === 'sun' ? 'danger' : 'locked';
};

function drawEntity(c, g, e, extra = {}) {
  const px = e.r * g.cam.zoom;
  const s = sprite(e.type, extra.mode ?? modeOf(g, e), e.phase, { large: px > LARGE_ON_SCREEN, variant: e.variant });
  const half = s.half * e.r;
  c.save();
  c.translate(e.x, e.y);
  if (facesDir(e) || e.def.move === 'static' || e.def.move === 'pass' || e.def.move === 'orbit') {
    if (e.dir < 0 && e.def.move !== 'static') c.scale(-1, 1);
    if (e.def.move === 'fly' || e.def.move === 'hover') c.rotate(clamp(Math.abs(e.vx) / (g.refR() * 14), 0, 0.25));
  } else if (['planet', 'drift', 'fixed', 'float'].includes(e.def.move)) {
    if (e.def.move === 'drift' && e.type !== 'blackhole') c.rotate(e.wander * 0.3);
  } else if (e.def.upright || e.type === 'octopus') {
    if (Math.cos(e.ang) < 0) c.scale(-1, 1);
  } else {
    c.rotate(e.ang);
    if (Math.cos(e.ang) < 0) c.scale(1, -1);
  }
  if (extra.spin) c.rotate(extra.spin);
  if (e.scare > 0) c.translate(rand(-1, 1) * e.r * 0.04, rand(-1, 1) * e.r * 0.04);
  c.globalAlpha = extra.alpha ?? Math.min(1, e.age * 3);
  c.drawImage(s.canvas, -half, -half, half * 2, half * 2);
  c.restore();
}

function worldBack(c, g) {
  const { cam, view, region } = g;
  const hw = view.w / 2 / cam.zoom;
  const x0 = cam.x - hw;
  const x1 = cam.x + hw;
  const thin = 1 / cam.zoom;
  if (region.mech === 'vent') {
    for (const v of ventsNear(x0, x1)) {
      const grad = c.createLinearGradient(0, 0, 0, -v.h);
      grad.addColorStop(0, 'hsl(20 100% 58% / .34)'); grad.addColorStop(0.4, 'hsl(16 100% 46% / .13)'); grad.addColorStop(1, 'hsl(16 100% 40% / 0)');
      c.fillStyle = grad;
      c.beginPath(); c.moveTo(v.x - v.w * 0.5, 0); c.lineTo(v.x + v.w * 0.5, 0); c.lineTo(v.x + v.w * 1.25, -v.h); c.lineTo(v.x - v.w * 1.25, -v.h); c.fill();
      c.fillStyle = '#1c1220';
      c.beginPath(); c.moveTo(v.x - v.w * 1.1, 6); c.quadraticCurveTo(v.x - v.w * 0.5, -10, v.x - v.w * 0.46, -v.w * 0.5); c.lineTo(v.x + v.w * 0.46, -v.w * 0.5); c.quadraticCurveTo(v.x + v.w * 0.5, -10, v.x + v.w * 1.1, 6); c.fill();
      c.fillStyle = 'hsl(24 100% 62%)';
      c.beginPath(); c.ellipse(v.x, -v.w * 0.5, v.w * 0.46, v.w * 0.09, 0, 0, TAU); c.fill();
    }
  }
  if (region.mech === 'current') {
    c.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const y = cam.y + (((i * 0.618) % 1) - 0.5) * (view.h / cam.zoom) * 1.1;
      const k = currentAt(y);
      if (Math.abs(k) < 0.2) continue;
      const span = hw * 2.4;
      const x = cam.x - span / 2 + ((((i * 0.37 * span + g.time * k * 420 / cam.zoom - cam.x * 0.4) % span) + span) % span);
      c.strokeStyle = `rgba(190,240,255,${0.16 * Math.abs(k)})`; c.lineWidth = 2.4 * thin;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - k * 90 * thin, y + 4 * thin * Math.sin(i + g.time)); c.stroke();
    }
  }
  if (region.surface) {
    const y = -region.height;
    c.fillStyle = 'rgba(215,250,255,.75)';
    c.fillRect(x0, y - 700 * thin, hw * 2, 700 * thin);
    c.strokeStyle = '#fff'; c.lineWidth = 5 * thin;
    c.beginPath();
    for (let i = 0; i <= 60; i++) { const x = x0 + (i / 60) * hw * 2; c.lineTo(x, y + Math.sin(x * 0.01 + g.time * 2) * 9 * thin); }
    c.stroke();
  }
  if (region.mech === 'alley') {
    for (const l of lampsNear(x0, x1)) {
      const hot = g.lit > 0.05 && Math.abs(g.player.x - l.x) < l.half;
      const grad = c.createLinearGradient(0, -l.h, 0, 0);
      grad.addColorStop(0, hot ? 'hsl(10 100% 70% / .55)' : 'hsl(48 100% 76% / .42)'); grad.addColorStop(1, hot ? 'hsl(10 100% 60% / .16)' : 'hsl(48 100% 70% / .1)');
      c.fillStyle = grad;
      c.beginPath(); c.moveTo(l.x - 14, -l.h); c.lineTo(l.x + 14, -l.h); c.lineTo(l.x + l.half, 0); c.lineTo(l.x - l.half, 0); c.fill();
      c.strokeStyle = '#4b3f6e'; c.lineWidth = 13; c.lineCap = 'round';
      c.beginPath(); c.moveTo(l.x + 90, 0); c.lineTo(l.x + 90, -l.h - 20); c.quadraticCurveTo(l.x + 80, -l.h - 60, l.x, -l.h - 8); c.stroke();
      c.fillStyle = '#fff3c4'; c.beginPath(); c.ellipse(l.x, -l.h, 34, 13, 0, 0, TAU); c.fill();
    }
  }
  if (region.mech === 'road') {
    const y = -railHeight() + 178;
    c.fillStyle = '#2b1d42'; c.fillRect(x0, y, hw * 2, 58);
    c.fillStyle = 'hsl(190 90% 66% / .7)'; c.fillRect(x0, y, hw * 2, 7);
    for (let i = Math.floor(x0 / 1100); i <= Math.ceil(x1 / 1100); i++) {
      const g2 = c.createLinearGradient(i * 1100 - 50, 0, i * 1100 + 50, 0);
      g2.addColorStop(0, '#221636'); g2.addColorStop(0.4, '#45305f'); g2.addColorStop(1, '#170e26');
      c.fillStyle = g2; c.fillRect(i * 1100 - 48, y + 58, 96, -y - 58);
      c.fillRect(i * 1100 - 120, y + 50, 240, 40);
    }
  }
  if (region.mech === 'solar' && g.owner) {
    c.lineWidth = 1.3 * thin;
    for (let i = 1; i < 14; i++) {
      c.strokeStyle = `hsl(38 90% 70% / ${0.17 - i * 0.008})`;
      c.beginPath(); c.arc(g.owner.x, g.owner.y, g.owner.r * (1.4 + i * 1.05), 0, TAU); c.stroke();
    }
  }
}

function drawWalls(c, g) {
  const { cam, view } = g;
  const hw = view.w / 2 / cam.zoom;
  const hh = view.h / 2 / cam.zoom;
  const walls = wallsIn(cam.x - hw, cam.y - hh, cam.x + hw, cam.y + hh);
  walls.push([cam.x - hw - 10, 0, hw * 2 + 20, hh * 2 + 100], [cam.x - hw - 10, -7000 - hh * 2, hw * 2 + 20, hh * 2 + 75]);
  c.lineWidth = 9;
  c.strokeStyle = 'hsl(162 70% 46% / .55)';
  c.beginPath();
  walls.forEach(([x, y, w, h]) => c.rect(x, y, w, h));
  c.stroke();
  c.fillStyle = brickPattern(c);
  c.beginPath();
  walls.forEach(([x, y, w, h]) => c.rect(x, y, w, h));
  c.fill();
}

function drawParticles(c, g) {
  c.globalCompositeOperation = 'lighter';
  for (const p of g.fx.parts) {
    if (p.ring) {
      c.globalAlpha = p.life * 0.8;
      c.strokeStyle = hsl(p.hue, 100, 74); c.lineWidth = Math.max(0.5, p.r * 0.07 * p.life);
      c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.stroke();
      continue;
    }
    c.globalAlpha = clamp(p.life, 0, 1);
    const r = p.r * 2.4;
    c.drawImage(glow(p.hue), p.x - r, p.y - r, r * 2, r * 2);
  }
  c.globalAlpha = 1;
  for (const s of g.shots) {
    const hue = s.laser ? 190 : s.homing ? 14 : 44;
    const a = Math.atan2(s.vy, s.vx);
    c.strokeStyle = hsl(hue, 100, 72); c.lineWidth = s.r * 0.9; c.lineCap = 'round';
    c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - Math.cos(a) * s.r * (s.laser ? 8 : 3.4), s.y - Math.sin(a) * s.r * (s.laser ? 8 : 3.4)); c.stroke();
    c.drawImage(glow(hue), s.x - s.r * 3, s.y - s.r * 3, s.r * 6, s.r * 6);
  }
  c.globalCompositeOperation = 'source-over';
}

export const playerView = (g) => {
  const p = g.player;
  const speed = clamp(Math.hypot(p.vx, p.vy) / (g.refR() * 9), 0, 1);
  return {
    t: g.time, ang: p.ang, speed, mouth: p.mouth, act: p.act > 0 ? 1 : 0, grow: clamp((g.tier + g.growth) / 4, 0, 1),
    sub: g.region.sub, bits: p.bits, chain: p.chain.map((q) => [(q.x - p.x) / p.r, (q.y - p.y) / p.r]),
  };
};

function drawHero(c, g) {
  const p = g.player;
  if (g.phase === 'dead') return;
  if (g.phase === 'play' && p.safe > 0 && Math.sin(g.time * 26) > 0.35) return;
  c.save();
  c.translate(p.x, p.y);
  c.scale(p.r, p.r);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = 0.26;
  c.drawImage(glow(g.spec.hue), -2.6, -2.6, 5.2, 5.2);
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  if (g.phase === 'cocoon' && g.bigChange) {
    const k = clamp(g.phaseT / 1.6, 0, 1);
    if (k < 0.6) drawPlayer(c, g.spec.id, g.region.form, playerView(g));
    drawCocoon(c, g.spec.id, k, g.time);
  } else {
    drawPlayer(c, g.spec.id, g.region.form, playerView(g));
  }
  c.restore();
  if (p.act > 0 && g.spec.id === 'amoeba') {
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.ang);
    const reach = g.refR() * 9;
    const cone = c.createRadialGradient(0, 0, p.r, 0, 0, reach);
    cone.addColorStop(0, hsl(g.spec.hue, 100, 70, 0.32)); cone.addColorStop(1, hsl(g.spec.hue, 100, 60, 0));
    c.fillStyle = cone;
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, reach, -0.7, 0.7); c.fill();
    c.restore();
  }
}

function drawDarkness(c, g) {
  const { w, h } = g.view;
  const { cam, player: p } = g;
  const x = (p.x - cam.x) * cam.zoom + w / 2;
  const y = (p.y - cam.y) * cam.zoom + h / 2;
  const r = p.r * cam.zoom;
  const d = c.createRadialGradient(x, y, r * 3, x, y, r * 13);
  d.addColorStop(0, 'rgba(0,1,8,0)'); d.addColorStop(0.5, 'rgba(0,1,8,.4)'); d.addColorStop(1, 'rgba(0,1,8,.8)');
  c.fillStyle = d;
  c.fillRect(0, 0, w, h);
}

function drawLabels(c, g) {
  c.textAlign = 'center';
  c.font = '700 17px "Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif';
  c.lineJoin = 'round';
  for (const l of g.fx.labels) {
    const x = (l.x - g.cam.x) * g.cam.zoom + g.view.w / 2;
    const y = (l.y - g.cam.y) * g.cam.zoom + g.view.h / 2;
    c.globalAlpha = clamp(l.life * 2, 0, 1);
    c.strokeStyle = 'rgba(0,0,0,.75)'; c.lineWidth = 5; c.strokeText(l.text, x, y);
    c.fillStyle = '#fff'; c.fillText(l.text, x, y);
  }
  c.globalAlpha = 1;
}

/** 주인을 먹을 수 있게 되면 화면 밖에 있을 때 방향을 알려 준다 */
function drawOwnerArrow(c, g) {
  const o = g.owner;
  if (!o || !g.canEat(o) || g.phase !== 'play') return;
  const { w, h } = g.view;
  const x = (o.x - g.cam.x) * g.cam.zoom;
  const y = (o.y - g.cam.y) * g.cam.zoom;
  if (Math.abs(x) < w / 2 && Math.abs(y) < h / 2) return;
  const k = Math.min((w / 2 - 54) / Math.abs(x || 1), (h / 2 - 54) / Math.abs(y || 1));
  c.save();
  c.translate(w / 2 + x * k, h / 2 + y * k);
  c.rotate(Math.atan2(y, x));
  const s = 1 + 0.14 * Math.sin(g.time * 6);
  c.scale(s, s);
  c.shadowColor = hsl(g.spec.hue, 100, 60); c.shadowBlur = 18;
  c.fillStyle = hsl(g.spec.hue, 100, 74);
  c.beginPath(); c.moveTo(24, 0); c.lineTo(-12, -17); c.lineTo(-4, 0); c.lineTo(-12, 17); c.closePath(); c.fill();
  c.restore();
}

export function render(c, g, dpr) {
  const { w, h } = g.view;
  const { cam } = g;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBackdrop(c, g);
  if (g.region.id === 'orbit') drawEarth(c, g);

  const jolt = g.shake * 9;
  c.save();
  c.translate(w / 2 + rand(-1, 1) * jolt, h / 2 + rand(-1, 1) * jolt);
  c.scale(cam.zoom, cam.zoom);
  c.translate(-cam.x, -cam.y);
  worldBack(c, g);
  if (g.region.maze) drawWalls(c, g);
  c.restore();
  if (g.region.ground && g.region.id !== 'orbit') drawGround(c, g);

  c.save();
  c.translate(w / 2 + rand(-1, 1) * jolt, h / 2 + rand(-1, 1) * jolt);
  c.scale(cam.zoom, cam.zoom);
  c.translate(-cam.x, -cam.y);
  const hw = w / 2 / cam.zoom;
  const hh = h / 2 / cam.zoom;
  // 큰 것을 먼저 그려 작은 먹이가 가려지지 않게 한다
  const seen = g.ents.filter((e) => Math.abs(e.x - cam.x) < hw + e.r * 3.4 && Math.abs(e.y - cam.y) < hh + e.r * 3.4);
  seen.sort((a, b) => b.r - a.r);
  for (const e of seen) drawEntity(c, g, e);
  if (g.owner && g.canEat(g.owner)) {
    c.strokeStyle = hsl(g.spec.hue, 100, 74, 0.35 + 0.3 * Math.sin(g.time * 5)); c.lineWidth = g.owner.r * 0.05;
    c.beginPath(); c.arc(g.owner.x, g.owner.y, g.owner.r * (1.7 + 0.08 * Math.sin(g.time * 5)), 0, TAU); c.stroke();
  }
  if (g.phase === 'swallow') drawEntity(c, g, g.swallowed, { mode: 'food', alpha: 1, spin: g.swallowed.spin });
  drawParticles(c, g);
  for (const k of g.clones) {
    c.save(); c.translate(k.x, k.y); const s = g.refR() * 0.42; c.scale(s, s);
    c.globalAlpha = clamp(k.life, 0, 1);
    drawMini(c, { t: g.time + k.seed, ang: Math.atan2(k.vy, k.vx) });
    c.restore();
  }
  drawHero(c, g);
  c.restore();

  if (g.region.mech === 'vent') drawDarkness(c, g);
  if (g.heat > 0) {
    const v = c.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.62);
    v.addColorStop(0, 'rgba(255,90,0,0)'); v.addColorStop(1, `rgba(255,70,0,${g.heat * 0.6})`);
    c.fillStyle = v; c.fillRect(0, 0, w, h);
  }
  drawLabels(c, g);
  drawOwnerArrow(c, g);
  if (g.phase === 'cocoon' && g.bigChange) whiten(c, w, h, smooth((g.phaseT - 1.9) / 0.5));
  if (g.phase === 'cocoon' && !g.bigChange) whiten(c, w, h, smooth((g.phaseT - 0.7) / 0.5));
  if (g.phase === 'reveal') whiten(c, w, h, 1 - smooth(g.phaseT / 0.9));
  if (g.phase === 'dead') { c.fillStyle = `rgba(0,0,0,${smooth(g.phaseT / 1.8) * 0.9})`; c.fillRect(0, 0, w, h); }
}

function whiten(c, w, h, k) {
  if (k <= 0) return;
  c.fillStyle = `rgba(236,250,255,${k})`;
  c.fillRect(0, 0, w, h);
}
