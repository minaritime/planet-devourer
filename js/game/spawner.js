import { CREATURES } from '../data/creatures.js';
import { TIERS, POPULATION, MAX_HUNTERS, tierRadius } from '../data/balance.js';
import { TAU, rand, clamp } from '../util.js';
import { cellCenter, pushOut } from './maze.js';

let nextId = 1;
const ON_GROUND = new Set(['ground', 'static', 'traffic', 'gunner', 'patrol']);
export const isGrounded = (def) => ON_GROUND.has(def.move);

export function makeEntity(g, type, tier, r, x, y, extra = {}) {
  const def = CREATURES[type];
  const dir = Math.random() < 0.5 ? -1 : 1;
  return {
    id: nextId++, type, def, tier, r, x, y, vx: 0, vy: 0,
    ang: dir > 0 ? 0 : Math.PI, dir, phase: Math.random(), wander: rand(0, 10), turn: 0,
    bites: 0, scare: 0, scared: 0, scaredAt: -99, reload: rand(0.6, 1.8), lock: 0,
    variant: def.variants ? Math.floor(Math.random() * def.variants) : 0, age: 0, ...extra,
  };
}

const weighted = (list) => {
  let r = Math.random() * list.reduce((s, e) => s + (e.w ?? 1), 0);
  for (const e of list) { r -= e.w ?? 1; if (r <= 0) return e; }
  return list[0];
};

/** 지금 단계를 가장 많이, 아래와 위 단계를 조금씩 섞는다 */
function chooseTier(tier) {
  const t = Math.min(tier, TIERS - 1);
  const r = Math.random();
  if (r < 0.58) return t;
  if (r < 0.74) return Math.max(0, t - (Math.random() < 0.7 ? 1 : 2));
  return Math.min(TIERS - 1, t + (Math.random() < 0.88 ? 1 : 2));
}

/** 화면 바로 밖의 자리. inside 면 처음 채울 때처럼 화면 안도 쓴다 */
function spot(g, r, grounded, def, inside) {
  const { cam } = g;
  const hw = g.view.w / 2 / cam.zoom;
  const hh = g.view.h / 2 / cam.zoom;
  const pad = r * 2.6;
  const { region } = g;
  if (grounded) {
    const side = Math.random() < 0.5 + 0.25 * Math.sign(g.player.vx) ? 1 : -1;
    const x = inside ? cam.x + rand(-1.3, 1.3) * hw : cam.x + side * (hw + pad + rand(0, hw * 0.5));
    return { x, y: -(def.sit ?? 1) * r };
  }
  let x;
  let y;
  if (inside) {
    x = cam.x + rand(-1.2, 1.2) * hw;
    y = cam.y + rand(-1.2, 1.2) * hh;
  } else if (Math.random() < hw / (hw + hh)) {
    x = cam.x + (Math.random() < 0.5 ? -1 : 1) * (hw + pad + rand(0, hw * 0.25));
    y = cam.y + rand(-1.1, 1.1) * hh;
  } else {
    x = cam.x + rand(-1.1, 1.1) * hw;
    y = cam.y + (Math.random() < 0.5 ? -1 : 1) * (hh + pad + rand(0, hh * 0.25));
  }
  if (region.maze) {
    const c = cellCenter(x, y);
    const at = { x: c.x + rand(-250, 250), y: c.y + rand(-250, 250) };
    pushOut(at, r);
    return at;
  }
  if (region.ground) {
    const top = g.ceiling() + r;
    y = clamp(y, top, -r * 1.2);
  }
  return { x, y };
}

function place(g, entry, tier, inside) {
  const def = CREATURES[entry.t];
  const base = tierRadius(tier);
  const n = def.group && tier <= g.tier ? def.group : 1;
  const grounded = isGrounded(def);
  const seed = rand(0, 100);
  const at = spot(g, base * entry.s, grounded, def, inside);
  if (inside && Math.hypot(at.x - g.player.x, at.y - g.player.y) < g.player.r * 7) return;
  const heading = rand(0, TAU);
  for (let i = 0; i < n; i++) {
    const r = base * entry.s * rand(0.92, 1.06);
    const x = at.x + (i ? rand(-1, 1) * r * n * 0.7 : 0);
    const y = grounded ? -(def.sit ?? 1) * r : at.y + (i ? rand(-1, 1) * r * 2.4 : 0);
    const e = makeEntity(g, entry.t, tier, r, x, y, { school: seed });
    if (!grounded) e.ang = heading;
    if (def.move === 'traffic') { e.dir = x > g.player.x === (Math.random() < 0.6) ? -1 : 1; e.ang = e.dir > 0 ? 0 : Math.PI; }
    if (g.region.maze) pushOut(e, r);
    g.ents.push(e);
  }
}

export function fillRegion(g) {
  for (let i = 0; i < POPULATION * 1.6 && g.ents.length < POPULATION; i++) spawnOne(g, true);
}

function spawnOne(g, inside) {
  const tier = chooseTier(g.tier);
  const entry = weighted(g.region.tiers[tier]);
  const def = CREATURES[entry.t];
  if (tier > g.tier && def.bite) {
    if (inside) return; // 지역에 들어서자마자 쫓기지 않게
    const hunters = g.ents.filter((e) => e.def.bite && !g.canEat(e) && !e.owner).length;
    if (hunters >= MAX_HUNTERS) return;
  }
  if (def.move === 'static' && isCrowded(g, entry, tier)) return;
  place(g, entry, tier, inside);
}

/** 큰 건물이 한 자리에 겹쳐 서지 않게 */
function isCrowded(g, entry, tier) {
  const big = g.ents.filter((e) => e.def.move === 'static' && e.tier === tier).length;
  return big > 9 && Math.random() < entry.s;
}

function spawnHazards(g) {
  for (const h of g.region.hazards) {
    if (g.tier < h.from || (h.alert && g.alert < h.alert)) continue;
    if (h.tier !== undefined && g.tier > h.tier + 1) continue;
    const now = g.ents.filter((e) => e.hazard === h).length;
    if (now >= h.max) continue;
    const def = CREATURES[h.t];
    // follow: 내가 커져도 계속 위협이 되도록 지금 단계에 맞춰 커진다
    const r = tierRadius(h.follow ? g.tier + h.at : h.at) * 0.86;
    const at = spot(g, r, isGrounded(def), def, false);
    if (def.move === 'pass') at.y = Math.max(g.ceiling() + r * 2, at.y);
    const dir = at.x < g.player.x ? 1 : -1;
    g.ents.push(makeEntity(g, h.t, h.tier ?? 99, r, at.x, at.y, { hazard: h, dir, ang: dir > 0 ? 0 : Math.PI }));
  }
}

/** 주인은 너무 멀어지면 화면 밖 가까운 곳으로 옮겨 늘 다시 만나게 한다 */
export function placeOwner(g, first = false) {
  const type = g.region.owner;
  const def = CREATURES[type];
  const r = tierRadius(TIERS) * 0.88;
  const hw = g.view.w / 2 / g.cam.zoom;
  const side = first ? 1 : Math.sign(g.player.vx) || 1;
  let x = g.player.x + side * (hw + r * (def.ext ?? 1.5) + (first ? r : 0));
  let y = clamp(g.player.y + rand(-0.3, 0.3) * g.view.h / g.cam.zoom, g.ceiling() + r, -r * 1.1);
  if (!g.region.ground && !g.region.maze) y = g.player.y + rand(-0.4, 0.4) * g.view.h / g.cam.zoom;
  if (isGrounded(def)) y = -(def.sit ?? 1) * r;
  if (def.move === 'rail') y = -railHeight();
  if (g.region.maze) { const c = cellCenter(x, y); x = c.x; y = c.y; }
  if (!g.owner) {
    g.owner = makeEntity(g, type, TIERS, r, x, y, { owner: true, dir: -side, ang: side > 0 ? Math.PI : 0 });
    g.ents.push(g.owner);
  } else {
    Object.assign(g.owner, { x, y, dir: -side, vx: 0, vy: 0 });
  }
}
export const railHeight = () => tierRadius(TIERS) * 3.1;

export function updateSpawns(g, dt) {
  const hw = g.view.w / 2 / g.cam.zoom;
  const hh = g.view.h / 2 / g.cam.zoom;
  const far = Math.hypot(hw, hh);
  g.ents = g.ents.filter((e) => {
    if (e.gone) return false;
    if (e.owner) return true;
    const dx = Math.abs(e.x - g.cam.x) - e.r * 2.6;
    const dy = Math.abs(e.y - g.cam.y) - e.r * 2.6;
    const tooSmall = g.tier - e.tier > 2 && !e.hazard;
    return dx < hw * 1.75 && dy < hh * 2 && !(tooSmall && (dx > hw || dy > hh));
  });
  if (g.owner && Math.hypot(g.owner.x - g.player.x, g.owner.y - g.player.y) > far * 2.1 + g.owner.r * 3) placeOwner(g);
  g.spawnT -= dt;
  if (g.spawnT > 0) return;
  g.spawnT = 0.09;
  if (g.ents.length < POPULATION) spawnOne(g, false);
  spawnHazards(g);
}
