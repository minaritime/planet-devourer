import { REGIONS } from '../data/regions.js';
import { SPECIES, maxHp, CLONE_SHARE } from '../data/species.js';
import { TIERS, IN_TIER_GROWTH, TIER_NEED, FOOD_POINTS, HURT_SAFE_SEC, HEAL_EVERY, TIER_UP_HEAL, tierRadius } from '../data/balance.js';
import { clearSprites } from '../draw/sprites.js';
import { CHAIN_NODES, chainLength } from '../draw/player.js';
import { clamp, damp } from '../util.js';
import { surfaceY } from './sewer.js';
import { createEffects } from './effects.js';
import { fillRegion, updateSpawns, placeOwner } from './spawner.js';
import { updateEntities, updateShots, distanceTo, HIDDEN_SEC } from './entities.js';

/** 하수구 물 위로 보이는 높이(지형 단위) */
const SEWER_ROOF = 9;
const ALERT_FALL = 0.028;
const ALERT_FALL_HIDDEN = 0.12;
import { updateMechanics } from './mechanics.js';
import { movePlayer, useAbility, updateAbility, updateClones, dashInto } from './abilities.js';

const SWALLOW_SEC = 1.5;
const COCOON_SEC = 2.4;
const GROW_SEC = 1.2;
const REVEAL_SEC = 2.6;
const DEATH_SEC = 2;

/**
 * 한 판의 상태와 규칙. 그리기와 화면 글자는 모른다.
 * @param {{ species: string, region: number, tier?: number, growth?: number, stats?: object }} start
 * @param {{ sound: object, on: (name: string, data?: object) => void }} env
 */
export function createGame(start, env) {
  const spec = SPECIES[start.species];
  const g = {
    spec, sound: env.sound, fx: createEffects(),
    regionIndex: start.region, region: REGIONS[start.region],
    tier: 0, growth: 0, time: 0, phase: 'reveal', phaseT: 0,
    ents: [], shots: [], clones: [], owner: null, spawnT: 0,
    alert: 0, lit: 0, flood: { on: false, t: 9, dir: 1 },
    shake: 0, view: { w: 1280, h: 720 }, cam: { x: 0, y: 0, zoom: 1 }, scroll: { x: 0, y: 0 },
    stats: { eaten: 0, deaths: 0, seconds: 0, seen: [], ...start.stats },
    player: null, zoomKick: 1,
  };

  g.canEat = (e) => e.tier <= g.tier && !(e.owner && g.tier < TIERS);
  g.refR = () => tierRadius(g.tier);
  g.maxHp = () => maxHp(spec, g.regionIndex);
  /** 부딪히면 잃는 체력: 지역의 포식자와 주인은 지역마다 다르고, 무는 먹이는 1 */
  g.harmOf = (e) => (e.hazard || e.owner ? g.region.harm : 1);
  g.ceiling = () => {
    if (g.region.relative) return surfaceY(g.geoR) - SEWER_ROOF * g.geoR;
    if (g.region.sky) return -(g.region.skyRoom ?? 20) * g.refR();
    return g.region.height ? -g.region.height : -Infinity;
  };
  g.raiseAlert = (v) => {
    if (!g.region.alert) return;
    const before = Math.floor(g.alert);
    g.alert = clamp(g.alert + v, 0, 5);
    if (Math.floor(g.alert) > before) { env.on('alert', { level: Math.floor(g.alert) }); g.sound.siren(); }
  };

  /** 지금 크기(미터). 단계 사이는 비율로 이어 매끄럽게 커진다 */
  g.meters = () => {
    const s = g.region.sizes;
    if (g.tier >= TIERS) return s[TIERS];
    return s[g.tier] * (s[g.tier + 1] / s[g.tier]) ** g.growth;
  };

  function enterRegion(index, tier = 0, growth = 0) {
    clearSprites();
    const region = REGIONS[index];
    Object.assign(g, {
      regionIndex: index, region, tier, growth, ents: [], shots: [], clones: [], owner: null,
      alert: 0, lit: 0, flood: { on: false, t: 9, dir: 1 }, phase: 'reveal', phaseT: 0, spawnT: 0,
    });
    g.fx.clear();
    const r = tierRadius(tier) * (1 + IN_TIER_GROWTH * growth);
    g.geoR = tierRadius(tier);
    const startY = region.relative ? surfaceY(g.geoR) * 0.5 : region.sky ? -r * 6 : region.ground ? -r * 11 : 0;
    g.player = {
      x: 0, y: startY, vx: 0, vy: 0, ang: 0, r, pushX: 0, pushY: 0,
      hp: maxHp(spec, index), safe: 3, mouth: 0, bits: [], combo: 0, comboT: 0, cool: 0, act: 0, dashAng: 0, healCount: 0, dashHit: false,
      chain: Array.from({ length: CHAIN_NODES }, (_, i) => ({ x: -i * r * 0.15, y: startY })),
    };
    g.cam = { x: g.player.x, y: g.player.y, zoom: targetZoom() };
    g.zoomKick = 3.2;
    placeOwner(g, true);
    fillRegion(g);
    env.on('region', { index, region });
    env.on('save');
  }

  function targetZoom() {
    const px = clamp(Math.min(g.view.w, g.view.h) * 0.043, 17, 48);
    return px / tierRadius(g.tier);
  }

  /** @param {number} dmg 잃는 체력. 무는 먹이와 총알은 1, 포식자와 주인은 지역마다 정한 값 */
  g.hurt = (x, y, dmg = 1) => {
    const p = g.player;
    if (g.phase !== 'play' || p.safe > 0) return;
    const a = Math.atan2(p.y - y, p.x - x);
    p.vx += Math.cos(a) * g.refR() * 13;
    p.vy += Math.sin(a) * g.refR() * 13;
    p.safe = HURT_SAFE_SEC;
    g.shake = Math.min(1, 0.6 + dmg * 0.2);
    p.hp -= dmg;
    p.combo = 0;
    g.fx.burst(p.x, p.y, p.r, spec.hue, 18, 6);
    g.sound.hurt();
    env.on('hurt', { hp: p.hp });
    if (p.hp <= 0) {
      g.phase = 'dead';
      g.phaseT = 0;
      g.stats = { ...g.stats, deaths: g.stats.deaths + 1 };
      g.fx.burst(p.x, p.y, p.r * 1.4, spec.hue, 60, 8);
      g.sound.die();
    }
  };

  /** 먹기 */
  g.eat = (e) => {
    const p = g.player;
    e.gone = true;
    if (e.owner) { startSwallow(e); return; }
    for (let i = 0; i < 5; i++) g.fx.suck(e.x + (Math.random() - 0.5) * e.r * 1.6, e.y + (Math.random() - 0.5) * e.r * 1.6, p.x, p.y, e.r * 0.2, e.def.hue);
    gain(e, 1, e.x, e.y);
  };

  /** 분체가 날라 온 먹이. 날라 오는 사이 단계가 올랐어도 문 때의 단계로 셈한다 */
  g.deliver = (food) => {
    const p = g.player;
    for (let i = 0; i < 3; i++) g.fx.suck(p.x + (Math.random() - 0.5) * p.r * 2, p.y + (Math.random() - 0.5) * p.r * 2, p.x, p.y, p.r * 0.12, food.def.hue);
    gain(food, CLONE_SHARE, p.x, p.y - p.r);
  };

  /** 분체를 내보낼 때 몸이 조금 줄어든다. 단계는 내려가지 않는다 */
  g.spendGrowth = (amount) => { g.growth = Math.max(0, g.growth - amount); };

  function gain(e, share, labelX, labelY) {
    const p = g.player;
    const gap = Math.max(0, g.tier - e.tier);
    const points = FOOD_POINTS[Math.min(gap, FOOD_POINTS.length - 1)];
    p.mouth = 1;
    p.bits = [...p.bits, { hue: e.def.hue, life: 1 }].slice(-7);
    p.combo += 1;
    p.comboT = 2.2;
    // 같은 단계 먹이만 체력을 채운다. 작은 먹이를 쓸어 담으며 버티지 못하게
    if (gap === 0) p.healCount += 1;
    if (p.healCount >= HEAL_EVERY && p.hp < g.maxHp()) { p.hp += 1; p.healCount = 0; g.sound.heal(); }
    g.raiseAlert(e.def.person ? 0.2 : 0.09);
    g.sound.eat(p.combo);
    const isNew = !g.stats.seen.includes(e.type);
    g.stats = { ...g.stats, eaten: g.stats.eaten + 1, seen: isNew ? [...g.stats.seen, e.type] : g.stats.seen };
    if (isNew) g.fx.label(labelX, labelY - e.r, e.def.name);
    addGrowth(points * share);
  }

  function addGrowth(points) {
    if (g.tier >= TIERS) return;
    g.growth += points / TIER_NEED[g.tier];
    if (g.growth < 1) return;
    g.tier += 1;
    g.growth = 0;
    const p = g.player;
    p.hp = Math.min(g.maxHp(), p.hp + Math.ceil(g.maxHp() * TIER_UP_HEAL));
    p.safe = Math.max(p.safe, 1.2);
    g.fx.ring(p.x, p.y, p.r, spec.hue, 5);
    g.fx.burst(p.x, p.y, p.r, spec.hue, 26, 9);
    g.sound.grow(g.tier);
    env.on('tier', { tier: g.tier });
    env.on('save');
  }

  function startSwallow(owner) {
    g.phase = 'swallow';
    g.phaseT = 0;
    g.swallowed = { ...owner, gone: false, x0: owner.x, y0: owner.y, r0: owner.r };
    g.owner = null;
    g.shots = [];
    g.stats = { ...g.stats, eaten: g.stats.eaten + 1 };
    g.sound.swallow();
    env.on('swallow', { name: owner.def.name });
  }

  function afterSwallow() {
    const next = g.regionIndex + 1;
    if (next >= REGIONS.length) { g.phase = 'end'; g.phaseT = 0; env.on('end'); return; }
    g.bigChange = REGIONS[next].form !== g.region.form;
    g.phase = 'cocoon';
    g.phaseT = 0;
    if (g.bigChange) g.sound.cocoon();
  }

  function updatePhase(dt) {
    g.phaseT += dt;
    const p = g.player;
    if (g.phase === 'swallow') {
      const k = clamp(g.phaseT / SWALLOW_SEC, 0, 1);
      const s = g.swallowed;
      const spin = k * k * 5;
      const d = Math.hypot(s.x0 - p.x, s.y0 - p.y) * (1 - k ** 2);
      const a = Math.atan2(s.y0 - p.y, s.x0 - p.x) + spin;
      s.x = p.x + Math.cos(a) * d;
      s.y = p.y + Math.sin(a) * d;
      s.r = s.r0 * (1 - k ** 3 * 0.96);
      s.spin = spin;
      p.mouth = 1;
      g.shake = 0.35 * k;
      if (Math.random() < 0.7) g.fx.suck(s.x, s.y, p.x, p.y, s.r * 0.12, s.def.hue);
      if (k >= 1) { g.fx.ring(p.x, p.y, p.r, spec.hue, 7); afterSwallow(); }
    } else if (g.phase === 'cocoon') {
      g.shake = g.bigChange ? 0.2 * clamp(g.phaseT / COCOON_SEC, 0, 1) : 0;
      if (g.phaseT >= (g.bigChange ? COCOON_SEC : GROW_SEC)) enterRegion(g.regionIndex + 1);
    } else if (g.phase === 'reveal') {
      if (g.phaseT >= REVEAL_SEC) { g.phase = 'play'; g.phaseT = 0; }
    } else if (g.phase === 'dead' && g.phaseT >= DEATH_SEC) {
      enterRegion(g.regionIndex, g.tier, g.growth * 0.7);
    }
  }

  function updateChain() {
    const p = g.player;
    const n = p.chain.length;
    const seg = (chainLength(g.region.form) * p.r) / n;
    p.chain[0].x = p.x;
    p.chain[0].y = p.y;
    for (let i = 1; i < n; i++) {
      const a = p.chain[i - 1];
      const b = p.chain[i];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.001;
      // 멈춰 있어도 몸이 살아 있는 것처럼 물결친다
      const sway = Math.sin(g.time * 3.2 - i * 0.5) * 0.045;
      dx = (dx / d) * seg;
      dy = (dy / d) * seg;
      b.x = a.x + dx * Math.cos(sway) - dy * Math.sin(sway);
      b.y = a.y + dx * Math.sin(sway) + dy * Math.cos(sway);
    }
  }

  function contacts() {
    const p = g.player;
    const mouthX = p.x + Math.cos(p.ang) * p.r * 0.35;
    const mouthY = p.y + Math.sin(p.ang) * p.r * 0.35;
    const reach = p.r * 1.05 * spec.reach * (spec.id === 'flagellate' && p.act > 0 ? 1.5 : 1);
    let threat = Infinity;
    let food = Infinity;
    for (const e of g.ents) {
      if (e.gone) continue;
      const d = distanceTo(e, mouthX, mouthY);
      if (g.canEat(e)) {
        food = Math.min(food, d - e.r);
        if (d < reach + e.r * 0.35) { g.eat(e); if (g.phase !== 'play') return; }
      } else if (e.def.bite || e.def.gun) {
        const body = distanceTo(e, p.x, p.y);
        if (p.act > 0 && body < p.r * 0.9 + e.r * 0.8) dashInto(g, e);
        if (!e.def.bite) continue;
        threat = Math.min(threat, body - e.r);
        if (body < p.r * 0.72 + e.r * 0.72 && e.scare <= 0) g.hurt(e.x, e.y, g.harmOf(e));
      }
    }
    const want = food < p.r * 1.7 ? 0.75 : 0;
    p.mouth = damp(p.mouth, want, 7, g.dt);
    g.threat = threat;
  }

  g.useAbility = () => { if (g.phase === 'play') useAbility(g, env); };

  g.update = (dt, input) => {
    g.dt = dt;
    g.time += dt;
    const p = g.player;
    const R = g.refR();
    const slow = g.phase === 'swallow' ? 0.35 : g.phase === 'dead' ? 0.5 : 1;
    const step = dt * slow;
    if (g.phase === 'play') g.stats = { ...g.stats, seconds: g.stats.seconds + dt };
    if (g.phase !== 'play') updatePhase(dt);
    if (g.phase === 'end') { g.fx.update(dt, R * 1.5); return; }

    updateMechanics(g, step, R);
    movePlayer(g, step, input, R);
    updateAbility(g, step, R);
    updateClones(g, step, R);
    updateEntities(g, step, R);
    updateShots(g, step, R);
    if (g.phase === 'play') contacts();
    updateSpawns(g, step);
    g.fx.update(dt, R * 1.4);

    const cur = g.player;
    if (cur !== p) return;
    p.r = damp(p.r, tierRadius(Math.min(g.tier, TIERS)) * (1 + IN_TIER_GROWTH * g.growth), 5, dt);
    p.safe -= dt;
    p.cool -= step;
    p.comboT -= step;
    if (p.comboT <= 0) p.combo = 0;
    p.bits = p.bits.map((b) => ({ ...b, life: b.life - dt * 0.35 })).filter((b) => b.life > 0);
    // 뒷골목에서 경찰 눈을 피해 숨어 있으면 경보가 빨리 내려간다
    const hidden = g.region.top && g.hiddenT > HIDDEN_SEC;
    g.alert = Math.max(0, g.alert - step * (hidden ? ALERT_FALL_HIDDEN : ALERT_FALL));
    g.shake = Math.max(0, g.shake - dt * 2.4);
    updateChain();
    if (g.region.relative) growWorld(dt);
    updateCamera(dt);
  };

  function updateCamera(dt) {
    const p = g.player;
    const { cam } = g;
    const ox = cam.x;
    const oy = cam.y;
    g.zoomKick = g.phase === 'cocoon' ? damp(g.zoomKick, 2.2, 2, dt) : g.phase === 'swallow' ? damp(g.zoomKick, 1.35, 2, dt) : damp(g.zoomKick, 1, g.phaseT > 0.7 || g.phase === 'play' ? 2 : 0.2, dt);
    cam.zoom = damp(cam.zoom, targetZoom() * g.zoomKick, g.phase === 'reveal' ? 12 : 2.6, dt);
    const lead = g.phase === 'play' ? 0.35 : 0;
    cam.x = damp(cam.x, p.x + p.vx * lead, 5, dt);
    cam.y = damp(cam.y, p.y + p.vy * lead * 0.6, 5, dt);
    const hh = g.view.h / 2 / cam.zoom;
    if (g.region.ground || g.region.relative) {
      const top = g.ceiling();
      if (!g.region.sky) cam.y = Math.max(cam.y, top + hh * 0.7);
      cam.y = Math.min(cam.y, -hh * 0.7);
    }
    g.scroll = { x: g.scroll.x + (cam.x - ox) * cam.zoom, y: g.scroll.y + (cam.y - oy) * cam.zoom };
  }

  /**
   * 하수구처럼 지형이 있는 지역은 내가 자라면 지형도 같이 커진다. 모든 위치를 원점 기준으로 같은 배율로 늘리면
   * 지형과의 관계는 그대로이고, 화면에서는 줌이 바뀌는 것처럼 보인다.
   */
  function growWorld(dt) {
    const next = damp(g.geoR, tierRadius(Math.min(g.tier, TIERS)), 5, dt);
    const f = next / g.geoR;
    if (Math.abs(f - 1) < 1e-7) return;
    g.geoR = next;
    const scale = (o) => { o.x *= f; o.y *= f; };
    scale(g.player);
    g.player.chain.forEach(scale);
    g.clones.forEach(scale);
    g.shots.forEach(scale);
    scale(g.cam);
    for (const e of g.ents) {
      scale(e);
      if (e.homeX !== undefined) e.homeX *= f;
      if (e.aimX !== undefined) { e.aimX *= f; e.aimY *= f; }
    }
  }

  g.resize = (w, h) => { g.view = { w, h }; };
  g.sizeProgress = () => (g.tier >= TIERS ? 1 : (g.tier + g.growth) / TIERS);
  g.begin = () => enterRegion(start.region, start.tier ?? 0, start.growth ?? 0);
  g.snapshot = () => ({ region: g.regionIndex, tier: g.tier, growth: Number(g.growth.toFixed(3)), stats: g.stats });
  return g;
}
