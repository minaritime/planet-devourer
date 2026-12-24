/**
 * 나라(마지막 지역)의 한 판. 먹고 커지는 게임(game.js)과 따로 돌고, 같은 모양의 겉(update, resize, begin, snapshot)을 가진다.
 * 차례: rise(바다에서 솟아오름) → play → fall(나라 함락) → shift(다음 나라로) … → end. 쓰러지면 dead 뒤 그 나라부터 다시.
 */
import { SPECIES } from '../data/species.js';
import { REGIONS } from '../data/regions.js';
import { TIERS } from '../data/balance.js';
import { ARENA, KAIJU, CONTINENTS, BUILDING, RAGE_PER_POWER, WAVE } from '../data/war.js';
import { clamp } from '../util.js';
import { createEffects } from './effects.js';
import { createKaiju, updateKaiju } from './warKaiju.js';
import { setupNation, reinforce, updateUnits } from './warUnits.js';
import { updateShots, updateSpits, updateWaves, blast, splash } from './warShots.js';

const RISE_SEC = 3.6;
const FALL_SEC = 3.2;
const SHIFT_SEC = 1.8;
const DEAD_SEC = 2.6;
/** 솟아오르기 전 물속 깊이(몸 반지름 배) */
const RISE_DEPTH = 2.6;

/**
 * @param {{ species: string, war?: { nation: number }, stats?: object }} start
 * @param {{ sound: object, on: (name: string, data?: object) => void }} env
 */
export function createWar(start, env) {
  const spec = SPECIES[start.species];
  const continent = CONTINENTS[0];
  const g = {
    mode: 'war', spec, sound: env.sound, fx: createEffects(),
    continent, nationIndex: clamp(start.war?.nation ?? 0, 0, continent.nations.length - 1),
    phase: 'rise', phaseT: 0, time: 0, shake: 0, fade: 0, nextId: 1,
    units: [], towers: [], shots: [], spits: [], waves: [], spawnT: 0,
    view: { w: 1280, h: 720 }, cam: { x: 0, y: 0, zoom: 1 },
    stats: { eaten: 0, deaths: 0, seconds: 0, seen: [], ...start.stats },
    k: createKaiju(KAIJU.hp), nation: null,
  };

  g.splash = (x, r) => splash(g, x, r);

  /** 화면 좌표(CSS 픽셀)를 세계 좌표로 */
  g.toWorld = ({ x, y }) => ({ x: g.cam.x + (x - g.view.w / 2) / g.cam.zoom, y: g.cam.y + (y - g.view.h / 2) / g.cam.zoom });

  function fitCamera() {
    const w = ARENA.x1 - ARENA.x0;
    const h = ARENA.sky + ARENA.deep;
    const zoom = Math.min(g.view.w / w, g.view.h / h);
    // 남는 세로는 하늘 쪽으로 준다
    const visH = g.view.h / zoom;
    g.cam = { x: (ARENA.x0 + ARENA.x1) / 2, y: ARENA.deep - visH / 2, zoom };
  }

  function startNation(index, banner) {
    g.nationIndex = index;
    const def = g.continent.nations[index];
    g.nation = { def, power: def.power, max: def.power };
    g.shots = [];
    g.spits = [];
    g.waves = [];
    setupNation(g, def);
    if (banner) env.on('banner', { big: def.name, small: `${g.continent.name} ${index + 1}/${g.continent.nations.length}` });
    env.on('save');
  }

  const gainRage = (value) => { g.k.rage = Math.min(WAVE.rage, g.k.rage + value * RAGE_PER_POWER); };

  /** 군대 하나를 부쉈다. eaten 이면 흡입으로 삼킨 것 */
  g.destroy = (u, eaten = false) => {
    if (u.dead) return;
    u.dead = true;
    u.deadT = 0;
    if (g.phase === 'play') {
      g.nation.power = Math.max(0, g.nation.power - u.def.power);
      gainRage(u.def.power);
    }
    g.stats = { ...g.stats, eaten: g.stats.eaten + (eaten ? 1 : 0), seen: g.stats.seen.includes(u.type) ? g.stats.seen : [...g.stats.seen, u.type] };
    if (eaten) { u.deadT = 9; return; }
    blast(g, u.x, u.y, u.def.r * 1.6, 28);
    if (u.def.where !== 'air') g.splash(u.x, u.def.r);
    g.sound.pop?.();
  };

  function destroyTower(t) {
    if (t.dead) return;
    t.dead = true;
    if (g.phase === 'play') {
      g.nation.power = Math.max(0, g.nation.power - BUILDING.power);
      gainRage(BUILDING.power);
    }
    for (let i = 0; i < 6; i++) g.fx.mote(t.x + (Math.random() - 0.5) * BUILDING.r, t.base - Math.random() * (t.base - t.top), (Math.random() - 0.5) * 120, -Math.random() * 90, 40, 30, 0.6);
  }

  /** 군대(u)나 건물(t)에 피해 */
  function damage(target, dmg) {
    if (target.dead) return;
    target.hp -= dmg;
    target.hitT = 0.15;
    if (target.hp > 0) return;
    if (target.def) g.destroy(target); else destroyTower(target);
  }

  function damageAt(x, y, radius, dmg) {
    for (const u of g.units) if (!u.dead && Math.hypot(u.x - x, u.y - y) < radius + u.def.r * 0.6) damage(u, dmg);
    for (const t of g.towers) {
      if (t.dead) continue;
      const nx = clamp(x, t.x - BUILDING.r * 0.7, t.x + BUILDING.r * 0.7);
      const ny = clamp(y, t.top, t.base);
      if (Math.hypot(nx - x, ny - y) < radius) damage(t, dmg);
    }
  }

  g.hurt = (dmg) => {
    const k = g.k;
    if (g.phase !== 'play' || k.safe > 0 || k.under) return;
    k.hp -= dmg;
    k.safe = KAIJU.hurtSafe;
    g.shake = Math.min(1, g.shake + 0.3 + dmg * 0.1);
    g.sound.hurt?.();
    env.on('hurt', { hp: k.hp });
    if (k.hp > 0) return;
    g.phase = 'dead';
    g.phaseT = 0;
    g.stats = { ...g.stats, deaths: g.stats.deaths + 1 };
    g.sound.die?.();
  };

  const onSwallow = (x, y, hue) => {
    g.fx.burst(x, y, 30, hue, 6, 3);
    g.sound.eat?.(1);
  };

  function updatePhase(dt) {
    g.phaseT += dt;
    const k = g.k;
    if (g.phase === 'rise') {
      // 물속에서 빛나다가 솟아오른다
      const t = clamp((g.phaseT - 1.2) / (RISE_SEC - 1.2), 0, 1);
      k.rise = RISE_DEPTH * (1 - t * t * (3 - 2 * t));
      if (g.phaseT < 1.2 && Math.random() < 0.6) g.fx.mote(k.x + (Math.random() - 0.5) * KAIJU.r * 3, 10, 0, -200, 18, g.spec.hue, 1.4);
      if (g.phaseT >= RISE_SEC) { g.phase = 'play'; g.phaseT = 0; k.rise = 0; g.fx.ring(k.x, 0, KAIJU.r, g.spec.hue, 5); g.shake = 0.6; }
    } else if (g.phase === 'fall') {
      // 남은 군대와 건물이 하나씩 무너진다
      const left = g.units.filter((u) => !u.dead);
      if (left.length && Math.random() < dt * 6) g.destroy(left[0]);
      const tower = g.towers.find((t) => !t.dead);
      if (tower && Math.random() < dt * 4) destroyTower(tower);
      if (g.phaseT >= FALL_SEC) nextNation();
    } else if (g.phase === 'shift') {
      g.fade = clamp(1 - Math.abs(g.phaseT / SHIFT_SEC - 0.5) * 2, 0, 1);
      if (!g.shifted && g.phaseT >= SHIFT_SEC / 2) { g.shifted = true; startNation(g.nationIndex + 1, true); }
      if (g.phaseT >= SHIFT_SEC) { g.phase = 'play'; g.phaseT = 0; g.fade = 0; }
    } else if (g.phase === 'dead') {
      k.rise = Math.min(RISE_DEPTH, g.phaseT * 1.4);
      if (g.phaseT >= DEAD_SEC) {
        Object.assign(k, { hp: KAIJU.hp, stock: 0, rage: 0, safe: 2, diveT: 0, diveK: 0, diveCool: 0, vx: 0 });
        startNation(g.nationIndex, true);
        g.phase = 'rise';
        g.phaseT = 1.2;
      }
    }
  }

  function nextNation() {
    const k = g.k;
    k.hp = Math.min(KAIJU.hp, k.hp + Math.ceil(KAIJU.hp * KAIJU.heal));
    if (g.nationIndex + 1 >= g.continent.nations.length) {
      g.phase = 'end';
      g.phaseT = 0;
      env.on('end');
      return;
    }
    g.phase = 'shift';
    g.phaseT = 0;
    g.shifted = false;
  }

  function checkFall() {
    if (g.phase !== 'play' || g.nation.power > 0) return;
    g.phase = 'fall';
    g.phaseT = 0;
    g.shots = [];
    g.sound.grow?.(4);
    env.on('banner', { big: `${g.nation.def.name} 함락`, small: `${g.continent.name} ${g.nationIndex + 1}/${g.continent.nations.length}` });
  }

  g.update = (dt, input) => {
    g.time += dt;
    if (g.phase === 'play') g.stats = { ...g.stats, seconds: g.stats.seconds + dt };
    if (g.phase !== 'play') updatePhase(dt);
    if (g.phase === 'end') return;
    updateKaiju(g, dt, input, onSwallow);
    if (g.phase === 'play') reinforce(g, dt);
    updateUnits(g, dt);
    updateShots(g, dt);
    updateSpits(g, dt, damageAt);
    updateWaves(g, dt, damage);
    checkFall();
    g.fx.update(dt, 60);
    g.shake = Math.max(0, g.shake - dt * 2.2);
  };

  g.resize = (w, h) => { g.view = { w, h }; fitCamera(); };
  g.useAbility = () => {};
  g.begin = () => {
    fitCamera();
    g.sound.region?.(REGIONS.length - 1);
    g.k.rise = RISE_DEPTH;
    startNation(g.nationIndex, false);
    env.on('banner', { big: '세계 각국, 연합군 결성', small: g.nation.def.name });
  };
  /** 저장: 도시의 주인까지 마친 것으로 두고, 나라는 몇 번째 나라인지만 적는다 */
  g.snapshot = () => ({ region: REGIONS.length - 1, tier: TIERS, growth: 0, stats: g.stats, war: { nation: g.nationIndex } });
  return g;
}
