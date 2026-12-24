/**
 * 나라(마지막 지역)의 한 판. 먹고 커지는 게임(game.js)과 따로 돌고, 같은 모양의 겉(update, resize, begin, snapshot)을 가진다.
 * 차례: intro(등장: 물속 빛, 가시가 수면을 가름, 솟아오름, 포효) → play → fall(나라 함락) → shift(다음 나라로) … → end.
 * 쓰러지면 dead 뒤 rise(짧게 솟아오름)로 그 나라부터 다시. 등장은 클릭하면 넘어간다.
 */
import { SPECIES } from '../data/species.js';
import { REGIONS } from '../data/regions.js';
import { TIERS } from '../data/balance.js';
import { ARENA, KAIJU, CONTINENTS, BUILDING, RAGE_PER_POWER, WAVE } from '../data/war.js';
import { clamp, damp, smooth, lerp, rand } from '../util.js';
import { createEffects } from './effects.js';
import { createKaiju, updateKaiju } from './warKaiju.js';
import { setupNation, reinforce, updateUnits } from './warUnits.js';
import { updateShots, updateSpits, updateWaves, blast, splash, mouthOf, touchesKaiju } from './warShots.js';
import { updateRaids } from './warRaids.js';

const RISE_SEC = 3.6;
const FALL_SEC = 3.2;
const SHIFT_SEC = 1.8;
const DEAD_SEC = 2.6;
/** 솟아오르기 전 물속 깊이(몸 반지름 배) */
const RISE_DEPTH = 4.2;
/** 등장 연출의 때(초): 물속 빛 → 가시만 내밀고 다가옴 → 솟아오름 → 포효 → 끝 */
const INTRO = { glow: 1.5, spines: 3.0, body: 4.5, end: 6.6 };
/** 가시만 수면 위로 나올 때의 깊이(몸 반지름 배), 등장을 시작하는 자리 */
const SPINE_DEPTH = 3.05;
const INTRO_FROM = -620;
const INTRO_TAP_AFTER = 0.3;
/** 화면이 괴수 얼굴 쪽으로 앞서 보는 거리(몸 반지름 배)와 따라가는 빠르기 */
const CAM_LEAD = 1.6;
const CAM_FOLLOW = 2.2;
/** 몸에 닿은 대장(기함)이 다치는 간격 */
const BOSS_CRUSH_EVERY = 0.5;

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
    phase: 'intro', phaseT: 0, time: 0, shake: 0, fade: 0, nextId: 1,
    units: [], towers: [], shots: [], spits: [], waves: [], spawnT: 0,
    view: { w: 1280, h: 720 }, cam: { x: 0, y: 0, zoom: 1 },
    stats: { eaten: 0, deaths: 0, seconds: 0, seen: [], ...start.stats },
    k: createKaiju(KAIJU.hp), nation: null,
  };

  g.splash = (x, r) => splash(g, x, r);

  /** 화면 좌표(CSS 픽셀)를 세계 좌표로 */
  g.toWorld = ({ x, y }) => ({ x: g.cam.x + (x - g.view.w / 2) / g.cam.zoom, y: g.cam.y + (y - g.view.h / 2) / g.cam.zoom });

  /** 가로는 괴수를 따라가고(얼굴 쪽을 조금 더 보여 줌), 세로는 하늘부터 바닷속까지 다 보인다. snap 이면 바로 옮긴다 */
  function updateCamera(dt, snap = false) {
    const zoom = Math.min(g.view.w / ARENA.view, g.view.h / (ARENA.sky + ARENA.deep));
    const halfW = g.view.w / 2 / zoom;
    // 남는 세로는 하늘 쪽으로 준다
    const visH = g.view.h / zoom;
    const want = clamp(g.k.x + g.k.face * KAIJU.r * CAM_LEAD, ARENA.x0 + halfW, Math.max(ARENA.x0 + halfW, ARENA.x1 - halfW));
    g.cam = { x: snap ? want : damp(g.cam.x, want, CAM_FOLLOW, dt), y: ARENA.deep - visH / 2, zoom };
  }

  function startNation(index, banner) {
    g.nationIndex = index;
    const def = g.continent.nations[index];
    g.nation = { def, power: def.power, max: def.power };
    g.shots = [];
    g.spits = [];
    g.waves = [];
    g.raidT = def.raid ? def.raid.every * 0.8 : 0;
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
    const away = t.away ?? (Math.random() < 0.5 ? -1 : 1);
    t.away = away;
    // 부서진 조각은 쓰러지는 쪽으로, 밑동에서는 먼지 구름
    for (let i = 0; i < 14; i++) g.fx.mote(t.x + (Math.random() - 0.5) * BUILDING.r, t.base - Math.random() * (t.base - t.top), away * rand(40, 260), -rand(0, 200), rand(16, 40), 30, 0.6);
    for (let i = 0; i < 8; i++) g.fx.mote(t.x + rand(-1, 1) * BUILDING.r, t.base, rand(-160, 160), -rand(20, 90), rand(40, 80), 28, 0.9);
    g.shake = Math.min(1, g.shake + 0.2);
  }

  /** 군대(u)나 건물(t)에 피해 */
  function damage(target, dmg) {
    if (target.dead) return;
    target.hp -= dmg;
    target.hitT = 0.15;
    if (target.hp > 0) return;
    if (target.def) g.destroy(target); else destroyTower(target);
  }

  /** 몸에 닿은 건물과 군대는 부서진다(12/24 사용자 요청). 대장만 닿는 동안 조금씩 다친다 */
  function crush(dt) {
    const k = g.k;
    if (g.phase !== 'play' || k.under) return;
    const cx = k.x + k.face * KAIJU.hit.cx * KAIJU.r;
    const reach = KAIJU.crush * KAIJU.r;
    for (const t of g.towers) {
      if (t.dead || Math.abs(t.x - cx) >= reach + BUILDING.r * 0.5 * t.s) continue;
      // 앞발로 내리쳐 괴수 반대쪽으로 쓰러뜨린다
      t.away = t.x >= k.x ? 1 : -1;
      if (k.swipe < 0.3) k.swipe = 1;
      damage(t, t.hp);
    }
    for (const u of g.units) {
      if (u.dead) continue;
      const touch = u.def.where === 'air' ? touchesKaiju(k, u.x, u.y, u.def.r * 0.5) : Math.abs(u.x - cx) < reach + u.def.r * 0.6;
      if (!touch) continue;
      if (!u.def.boss) { damage(u, u.hp); continue; }
      u.crushT = (u.crushT ?? 0) - dt;
      if (u.crushT <= 0) { u.crushT = BOSS_CRUSH_EVERY; damage(u, 1); }
    }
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
    k.flinch = Math.min(1, 0.6 + dmg * 0.15);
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

  /** 포효: 고개를 들고 입을 벌리며 충격파가 퍼진다. 연합군 결성 알림 */
  function roar() {
    const k = g.k;
    const m = mouthOf(k);
    for (let i = 0; i < 3; i++) g.fx.ring(m.x, m.y, KAIJU.r * (0.5 + i * 0.4), g.spec.hue, 4 + i * 1.5);
    g.fx.burst(m.x, m.y, KAIJU.r * 1.4, g.spec.hue, 30, 6);
    g.shake = 1;
    g.sound.grow?.(4);
    g.sound.wave?.();
    env.on('banner', { big: '세계 각국, 연합군 결성', small: g.nation.def.name });
  }

  function endIntro() {
    const k = g.k;
    if (!g.roared) roar();
    Object.assign(k, { x: 0, rise: 0, roar: 0 });
    g.phase = 'play';
    g.phaseT = 0;
  }

  /** 등장: 물속에서 빛나고 → 등의 가시만 수면을 가르며 해안 쪽으로 다가오고 → 물을 쏟으며 솟아올라 → 포효한다 */
  function updateIntro(dt, input) {
    const k = g.k;
    const R = KAIJU.r;
    const t = g.phaseT;
    // 클릭하면 넘어간다(들어오기 전 다른 지역에서 누른 것은 처음 잠깐 무시)
    const tap = input.take('tap') || input.take('spit');
    if (t > INTRO_TAP_AFTER && (tap || input.holding())) { endIntro(); return; }
    if (t < INTRO.glow) {
      k.rise = RISE_DEPTH;
      g.shake = Math.max(g.shake, 0.12);
      if (Math.random() < 0.7) g.fx.mote(k.x + (Math.random() - 0.5) * R * 3, 10, 0, -220, 16, g.spec.hue, 1.4);
    } else if (t < INTRO.spines) {
      const u = (t - INTRO.glow) / (INTRO.spines - INTRO.glow);
      k.rise = lerp(RISE_DEPTH, SPINE_DEPTH, smooth(u * 2));
      k.x = lerp(INTRO_FROM, 0, smooth(u));
      k.gait = (k.gait + dt * 0.9) % 1;
      // 가시가 수면을 가르는 물살
      for (let i = 0; i < 2; i++) g.fx.mote(k.x + (Math.random() - 0.7) * R * 2.4, 0, -rand(40, 160), -rand(150, 420), rand(10, 22), 195, 1.1);
    } else if (t < INTRO.body) {
      const u = (t - INTRO.spines) / (INTRO.body - INTRO.spines);
      k.rise = SPINE_DEPTH * (1 - smooth(u));
      // 몸에서 쏟아지는 물
      if (Math.random() < 0.9) g.fx.mote(k.x + (Math.random() - 0.5) * R * 2, k.y - R * rand(0.5, 3), rand(-60, 60), rand(80, 260), rand(10, 20), 195, 1.2);
      if (Math.random() < dt * 3) g.fx.ring(k.x, 0, R * 1.2, 195, 3);
    } else if (t < INTRO.end) {
      k.rise = 0;
      if (!g.roared) { g.roared = true; roar(); }
      const u = (t - INTRO.body) / (INTRO.end - INTRO.body);
      k.roar = Math.min(1, u * 6) * (1 - smooth((u - 0.7) / 0.3));
      if (u < 0.6 && Math.random() < dt * 5) { const m = mouthOf(k); g.fx.ring(m.x, m.y, R * 0.6, g.spec.hue, 5); }
      g.shake = Math.max(g.shake, 0.5 * (1 - u));
    } else {
      endIntro();
    }
  }

  function updatePhase(dt, input) {
    g.phaseT += dt;
    const k = g.k;
    if (g.phase === 'intro') {
      updateIntro(dt, input);
    } else if (g.phase === 'rise') {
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
      if (!g.shifted && g.phaseT >= SHIFT_SEC / 2) {
        g.shifted = true;
        // 다음 나라의 해안 앞바다에서 시작한다
        Object.assign(k, { x: 0, vx: 0, face: 1 });
        updateCamera(0, true);
        startNation(g.nationIndex + 1, true);
      }
      if (g.phaseT >= SHIFT_SEC) { g.phase = 'play'; g.phaseT = 0; g.fade = 0; }
    } else if (g.phase === 'dead') {
      k.rise = Math.min(RISE_DEPTH, g.phaseT * 1.4);
      if (g.phaseT >= DEAD_SEC) {
        Object.assign(k, { x: 0, face: 1, hp: KAIJU.hp, stock: 0, rage: 0, safe: 2, diveT: 0, diveK: 0, diveCool: 0, vx: 0 });
        updateCamera(0, true);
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
    if (g.phase !== 'play') updatePhase(dt, input);
    if (g.phase === 'end') return;
    updateKaiju(g, dt, input, onSwallow);
    updateCamera(dt);
    if (g.phase === 'play') reinforce(g, dt);
    updateRaids(g, dt);
    updateUnits(g, dt);
    crush(dt);
    updateShots(g, dt);
    updateSpits(g, dt, damageAt);
    updateWaves(g, dt, damage);
    checkFall();
    g.fx.update(dt, 60);
    g.shake = Math.max(0, g.shake - dt * 2.2);
  };

  g.resize = (w, h) => { g.view = { w, h }; updateCamera(0, true); };
  g.useAbility = () => {};
  g.begin = () => {
    Object.assign(g.k, { x: INTRO_FROM, rise: RISE_DEPTH });
    updateCamera(0, true);
    g.sound.region?.(REGIONS.length - 1);
    startNation(g.nationIndex, false);
  };
  /** 저장: 도시의 주인까지 마친 것으로 두고, 나라는 몇 번째 나라인지만 적는다 */
  g.snapshot = () => ({ region: REGIONS.length - 1, tier: TIERS, growth: 0, stats: g.stats, war: { nation: g.nationIndex } });
  return g;
}
