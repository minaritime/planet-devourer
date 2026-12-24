/**
 * 나라 지역 그리기. 화면은 가로로 괴수를 따라가고(war.js updateCamera) 바다 수면 y = 0.
 * 차례: 하늘 → 먼 육지 → 해안 도시와 시설 → 바닷속 → 괴수와 배 → 바닷물 앞면 → 하늘의 군대와 탄 → 빛 → 화면 정보.
 */
import { ARENA, KAIJU, BUILDING, SUCK, WAVE, SHORE } from '../data/war.js';
import { CREATURES } from '../data/creatures.js';
import { sprite } from './sprites.js';
import { hsl } from './pen.js';
import { drawPlayer } from './player.js';
import { glow, drawParticles } from './render.js';
import { mouthOf, standY, shoreAt, kaijuBody } from '../game/warShots.js';
import { drawWarHud } from './warHud.js';
import { clamp, rand } from '../util.js';

const TAU = Math.PI * 2;
const LARGE_ON_SCREEN = 60;
/** 깊은 바다 쪽 바닥이 비탈 아래로 꺼지는 기울기 */
const DROP_SLOPE = 1.4;
/** 극초음속 미사일의 조준선이 보이기 시작하는 때(경고가 끝나기 몇 초 전) */
const AIM_LINE_SEC = 0.8;
/** 부서진 건물이 쓰러지는 각도(라디안) */
const TOPPLE = 0.55;

/** 바닥 높이: 괴수 발이 딛는 해안 비탈과 뭍, 비탈 아래 깊은 바다로는 꺼진다 */
function floorAt(x) {
  const edge = ARENA.coast - SHORE.from;
  const y = standY(x) + KAIJU.feet * KAIJU.r;
  return x < edge ? y + (edge - x) * DROP_SLOPE : y;
}

function sky(c, g) {
  const { w, h } = g.view;
  const sea = (0 - g.cam.y) * g.cam.zoom + h / 2;
  const grad = c.createLinearGradient(0, 0, 0, sea);
  grad.addColorStop(0, '#070512');
  grad.addColorStop(0.55, '#24102a');
  grad.addColorStop(0.9, '#6b2420');
  grad.addColorStop(1, '#c2502a');
  c.fillStyle = grad;
  c.fillRect(0, 0, w, sea + 2);
  const deep = c.createLinearGradient(0, sea, 0, h);
  deep.addColorStop(0, '#0e3346');
  deep.addColorStop(1, '#030c16');
  c.fillStyle = deep;
  c.fillRect(0, sea, w, h - sea);
}

/** 수평선 너머 먼 대륙 그림자와 육지 */
function land(c, g) {
  const top = -ARENA.land;
  c.fillStyle = '#1a0d1c';
  c.beginPath();
  c.moveTo(ARENA.coast - 300, 0);
  for (let x = ARENA.coast - 300; x <= ARENA.x1 + 900; x += 120) c.lineTo(x, top - 260 - Math.sin(x * 0.004) * 140 - Math.sin(x * 0.011) * 60);
  c.lineTo(ARENA.x1 + 900, 0);
  c.fill();
  // 해안 비탈(물속)과 뭍
  const bottom = ARENA.deep + 400;
  const from = ARENA.coast - SHORE.from - (bottom - floorAt(ARENA.coast - SHORE.from)) / DROP_SLOPE;
  c.fillStyle = '#2a1a1c';
  c.beginPath();
  c.moveTo(from, bottom);
  for (let x = from; x <= ARENA.coast + SHORE.to; x += 40) c.lineTo(x, floorAt(x));
  c.lineTo(ARENA.coast + SHORE.to, top);
  c.lineTo(ARENA.x1 + 900, top);
  c.lineTo(ARENA.x1 + 900, bottom);
  c.fill();
  c.fillStyle = 'hsl(30 60% 55% / .5)';
  c.fillRect(ARENA.coast + 60, top - 4, ARENA.x1 + 900, 6);
}

function drawSprite(c, g, type, x, y, r, { dir = 1, phase = 0, mode = 'danger', alpha = 1, rot = 0 } = {}) {
  const s = sprite(type, mode, phase, { large: r * g.cam.zoom > LARGE_ON_SCREEN });
  const half = s.half * r;
  c.save();
  c.translate(x, y);
  if (dir < 0) c.scale(-1, 1);
  if (rot) c.rotate(rot);
  c.globalAlpha = alpha;
  c.drawImage(s.canvas, -half, -half, half * 2, half * 2);
  c.restore();
}

/** 건물: 부서지면 밑동을 축으로 괴수 반대쪽으로 기울며 땅속으로 무너져 내린다 */
function towers(c, g) {
  for (const t of g.towers) {
    const d = CREATURES[t.type];
    const r = BUILDING.r * t.s;
    const k = t.fall * t.fall;
    const sink = k * (t.base - t.top) * 0.7;
    const y = -d.sit * r + sink;
    c.save();
    c.beginPath();
    c.rect(t.x - r * 8, -ARENA.sky * 2, r * 16, t.base + ARENA.sky * 2);
    c.clip();
    c.translate(t.x + (t.dead ? Math.sin(g.time * 40) * 4 * (1 - t.fall) : 0), t.base);
    c.rotate((t.away ?? 1) * TOPPLE * smoothFall(t.fall));
    // 등장 때 도시 불빛이 깜빡인다
    const flicker = g.phase === 'intro' && Math.sin(g.time * 23 + t.x) > 0.6 ? 0.55 : 1;
    drawSprite(c, g, t.type, 0, y, r, { mode: t.hitT > 0 ? 'food' : 'locked', alpha: (1 - t.fall * 0.6) * flicker });
    c.restore();
  }
}

/** 처음엔 버티다 점점 빨리 넘어간다 */
const smoothFall = (f) => f * f * (3 - 2 * f);

function units(c, g, where) {
  for (const u of g.units) {
    if (u.dead || (where === 'air') !== (u.def.where === 'air')) continue;
    const flash = u.hitT > 0 && Math.sin(g.time * 60) > 0;
    const tilt = u.type === 'jet' ? Math.sin(u.phase * 1.3) * 0.04 : u.type === 'gunship' ? 0.12 : 0;
    drawSprite(c, g, u.def.art, u.x, u.y, u.def.r, { dir: u.dir, phase: u.phase * 0.7, mode: flash ? 'food' : 'danger', rot: tilt });
  }
}

/** 최종 형태: 주변에 퍼지는 빛 무리와 몸 */
function kaiju(c, g) {
  const k = g.k;
  const R = KAIJU.r;
  if (g.phase === 'play' && k.safe > 0 && Math.sin(g.time * 30) > 0.4) return;
  c.save();
  c.translate(k.x, k.y);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = Math.min(1, 0.22 + 0.06 * Math.sin(g.time * 2) + k.roar * 0.5);
  const flare = 1 + k.roar * 0.4;
  c.drawImage(glow(g.spec.hue), -R * 4 * flare, -R * 4.6 * flare, R * 8 * flare, R * 6 * flare);
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.scale(R, R);
  drawPlayer(c, g.spec.id, 4, {
    t: g.time, ang: k.face > 0 ? 0 : Math.PI, speed: Math.min(0.6, Math.abs(k.vx) / KAIJU.walk * 0.6), mouth: k.mouth, act: k.act, headA: k.headA, tilt: k.tilt, swipe: k.swipe, grow: 1,
    gait: k.gait, vy: 0, alt: 0, land: 0, air: 0,
  });
  c.restore();
}

/** 바닷물 앞면: 괴수의 다리와 배를 덮고 수면이 출렁인다 */
function waterFront(c, g) {
  const x0 = ARENA.x0 - 600;
  const x1 = ARENA.coast + 40;
  c.fillStyle = 'hsl(196 70% 22% / .62)';
  c.beginPath();
  c.moveTo(x0, ARENA.deep + 300);
  for (let x = x0; x <= x1; x += 40) c.lineTo(x, Math.sin(x * 0.012 + g.time * 1.8) * 8 + Math.sin(x * 0.031 - g.time * 2.6) * 4);
  c.lineTo(x1, ARENA.deep + 300);
  c.fill();
  c.strokeStyle = 'hsl(190 90% 75% / .55)';
  c.lineWidth = 4;
  c.beginPath();
  for (let x = x0; x <= x1; x += 40) c.lineTo(x, Math.sin(x * 0.012 + g.time * 1.8) * 8 + Math.sin(x * 0.031 - g.time * 2.6) * 4);
  c.stroke();
  // 괴수 둘레의 하얀 물살(바다에 있을 때만)
  const k = g.k;
  const wet = 1 - shoreAt(k.x);
  if (wet < 0.05) return;
  c.strokeStyle = `hsl(190 60% 92% / ${0.5 * wet})`;
  c.lineWidth = 6;
  for (let i = 0; i < 5; i++) {
    const w = KAIJU.r * (1.6 + i * 0.35) + Math.sin(g.time * 3 + i) * 20;
    c.beginPath();
    c.ellipse(k.x - k.face * KAIJU.r * 0.4, 2, w, 10, 0, Math.PI * 0.05, Math.PI * 0.95);
    c.stroke();
  }
}

/** 흡입의 빨아들이는 부채꼴 */
function suckCone(c, g) {
  const k = g.k;
  if (!k.sucking) return;
  const m = mouthOf(k);
  const a = Math.atan2(k.aim.y - m.y, k.aim.x - m.x);
  const grad = c.createRadialGradient(m.x, m.y, KAIJU.r * 0.3, m.x, m.y, SUCK.range);
  grad.addColorStop(0, hsl(g.spec.hue, 100, 70, 0.32));
  grad.addColorStop(1, hsl(g.spec.hue, 100, 60, 0));
  c.fillStyle = grad;
  c.beginPath();
  c.moveTo(m.x, m.y);
  c.arc(m.x, m.y, SUCK.range, a - SUCK.half, a + SUCK.half);
  c.fill();
}

/** 포탄과 탄도 미사일이 떨어질 자리 */
function markers(c, g) {
  for (const s of g.shots) {
    if (!s.mark || s.pullT > 0) continue;
    const big = s.def.fall;
    const r = big ? s.def.blast : 46;
    const blink = 0.45 + 0.4 * Math.sin(g.time * (big ? 14 : 9));
    c.strokeStyle = `rgba(255,70,60,${blink})`;
    c.lineWidth = big ? 8 : 4;
    c.setLineDash(big ? [26, 16] : [12, 10]);
    c.beginPath();
    if (big) c.ellipse(s.mark.x, 0, r, r * 0.2, 0, 0, TAU);
    else c.arc(s.mark.x, s.mark.y, r, 0, TAU);
    c.stroke();
    c.setLineDash([]);
    if (big && s.phase === 'warn') {
      c.fillStyle = `rgba(255,60,50,${blink * 0.25})`;
      c.fillRect(s.mark.x - 18, -ARENA.sky * 2, 36, ARENA.sky * 2);
    }
  }
  aimLines(c, g);
}

/** 극초음속 미사일: 쏘기 직전 괴수를 겨누는 가는 선 */
function aimLines(c, g) {
  const b = kaijuBody(g.k);
  for (const s of g.shots) {
    if (s.kind !== 'hyper' || s.phase !== 'warn' || s.age < s.def.warn - AIM_LINE_SEC) continue;
    c.strokeStyle = `rgba(255,80,90,${0.35 + 0.35 * Math.sin(g.time * 30)})`;
    c.lineWidth = 5;
    c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(b.x, b.y); c.stroke();
  }
}

function shots(c, g) {
  c.globalCompositeOperation = 'lighter';
  for (const s of g.shots) {
    if (s.phase === 'warn') continue;
    const hue = s.def.hue;
    const a = Math.atan2(s.vy, s.vx);
    const len = s.def.r * (s.def.trail ?? (s.def.fall ? 6 : 3.4));
    c.strokeStyle = hsl(hue, 100, 72);
    c.lineWidth = s.def.r * 0.9;
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - Math.cos(a) * len, s.y - Math.sin(a) * len); c.stroke();
    c.drawImage(glow(hue), s.x - s.def.r * 3, s.y - s.def.r * 3, s.def.r * 6, s.def.r * 6);
  }
  for (const s of g.spits) {
    const r = s.def.r;
    c.drawImage(glow(s.ball ? g.spec.hue : 190), s.x - r * 3, s.y - r * 3, r * 6, r * 6);
  }
  c.globalCompositeOperation = 'source-over';
}

/** 해일: 얼굴 쪽으로 말려 넘어가는 큰 물결 */
function waves(c, g) {
  for (const w of g.waves) {
    const H = WAVE.height * KAIJU.r * 2 * w.k;
    const back = 520;
    c.fillStyle = 'hsl(195 70% 30% / .85)';
    c.beginPath();
    c.moveTo(w.x - w.dir * back, 10);
    c.quadraticCurveTo(w.x - w.dir * back * 0.4, -H * 0.5, w.x - w.dir * 40, -H);
    c.quadraticCurveTo(w.x + w.dir * 60, -H * 1.02, w.x + w.dir * 70, -H * 0.72);
    c.quadraticCurveTo(w.x + w.dir * 20, -H * 0.4, w.x + w.dir * 30, 10);
    c.fill();
    c.strokeStyle = 'hsl(190 90% 88% / .8)';
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(w.x - w.dir * back * 0.4, -H * 0.5);
    c.quadraticCurveTo(w.x - w.dir * 40, -H * 1.05, w.x + w.dir * 70, -H * 0.72);
    c.stroke();
  }
}

/** 솟아오를 때 물속에서 번지는 빛 */
function riseGlow(c, g) {
  if (g.phase !== 'rise' && g.phase !== 'intro') return;
  const k = g.phase === 'intro' ? clamp(g.phaseT / 1.2, 0, 1) * (1 - clamp((g.phaseT - 4) / 1.5, 0, 1)) : clamp(g.phaseT / 1.2, 0, 1);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = 0.5 * k;
  const R = KAIJU.r * (2 + k * 2);
  c.drawImage(glow(g.spec.hue), g.k.x - R * 1.5, 40 - R * 0.5, R * 3, R);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
}

export function renderWar(c, g, dpr) {
  const { w, h } = g.view;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  sky(c, g);
  c.save();
  const shake = g.shake * 10;
  c.translate(w / 2 + rand(-shake, shake), h / 2 + rand(-shake, shake));
  c.scale(g.cam.zoom, g.cam.zoom);
  c.translate(-g.cam.x, -g.cam.y);
  land(c, g);
  towers(c, g);
  units(c, g, 'surface');
  riseGlow(c, g);
  kaiju(c, g);
  waterFront(c, g);
  waves(c, g);
  units(c, g, 'air');
  suckCone(c, g);
  markers(c, g);
  shots(c, g);
  drawParticles(c, { fx: g.fx, shots: [] });
  c.restore();
  if (g.fade > 0) { c.fillStyle = `rgba(0,0,0,${g.fade})`; c.fillRect(0, 0, w, h); }
  drawWarHud(c, g);
}

