import { CREATURES } from '../data/creatures.js';
import { TIERS, POPULATION, MAX_HUNTERS, PREDATOR_COUNT, JET_WARN_SEC, JET_GAP_SEC, tierRadius } from '../data/balance.js';
import { TAU, rand, clamp } from '../util.js';
import * as sewer from './sewer.js';
import * as blocks from './blocks.js';

let nextId = 1;
const ON_GROUND = new Set(['ground', 'static', 'traffic', 'gunner', 'patrol', 'flee']);
const ESCAPE_ALERT = 1;
/** 포식자가 생길 때 나와 떨어져야 하는 거리(내 몸 기준) */
const SPAWN_GAP = 10;
/** 주인의 몸 크기 비율(4단계 기준). 지역마다 ownerS 로 바꿀 수 있다 */
const OWNER_S = 0.88;

/**
 * 생성과 정리에 쓰는 화면 반폭. 지역에 들어갈 때나 탈피할 때 잠깐 확대(zoomKick)되는 것은 빼고 본다.
 * 확대된 좁은 화면을 기준으로 잡으면 포식자가 내 바로 옆에 생긴다.
 */
const viewHalf = (g) => {
  const zoom = g.cam.zoom / (g.zoomKick || 1);
  return { hw: g.view.w / 2 / zoom, hh: g.view.h / 2 / zoom };
};
export const isGrounded = (def, g) => !g?.region.top && ON_GROUND.has(def.move);
const DRIVES = new Set(['traffic', 'patrol', 'flee']);

/** 하수구: 땅 동물과 왜가리는 가까운 턱 위에, 장어는 배수관에, 나머지는 물속에 놓는다 */
function placeSewer(g, e) {
  const S = g.geoR;
  const move = e.def.move;
  if (move === 'ledge' || move === 'heron') {
    const l = sewer.nearestLedge(e.x, S);
    if (!l) return;
    e.ledge = l.id;
    e.homeX = e.x;
    e.y = l.top - (e.def.sit ?? 1) * e.r;
    return;
  }
  if (move === 'eel') {
    const pipes = sewer.pipesIn(e.x - 40 * S, e.x + 40 * S, S);
    const pipe = pipes.reduce((a, b) => (Math.abs(b.x - e.x) < Math.abs(a.x - e.x) ? b : a), pipes[0]);
    Object.assign(e, { pipe: pipe.i, x: pipe.x, y: pipe.y, mode: 'hide', modeT: 1.5 });
    return;
  }
  // 물속 생물은 정해진 자리 근처(화면 둘레) 그대로, 물 안으로만 넣는다
  sewer.keepInWater(e, S);
}

/** 탑뷰 뒷골목: 차는 차선 위에, 물건은 건물 벽에 붙여, 나머지는 길 위에 놓는다 */
function placeTop(e) {
  if (DRIVES.has(e.def.move) || e.def.gunByAlert) {
    const { axis, line } = blocks.nearestLane(e.x, e.y);
    const dir = Math.random() < 0.5 ? -1 : 1;
    if (axis === 'x') e.y = line + blocks.laneOffset(axis, dir); else e.x = line + blocks.laneOffset(axis, dir);
    e.lane = { axis, line, dir };
    e.ang = axis === 'x' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    return;
  }
  if (e.def.move === 'static' && !blocks.insideBuilding(e.x, e.y)) {
    // 길 한가운데보다 벽 가까이(인도)에 둔다
    const { axis, line } = blocks.nearestLane(e.x, e.y);
    const side = Math.random() < 0.5 ? -1 : 1;
    const edge = line + side * (blocks.STREET / 2 - e.r * 1.1);
    if (axis === 'x') e.y = edge; else e.x = edge;
  }
  blocks.pushOut(e, e.r);
}

export function makeEntity(g, type, tier, r, x, y, extra = {}) {
  const def = CREATURES[type];
  const dir = Math.random() < 0.5 ? -1 : 1;
  return {
    id: nextId++, type, def, tier, r, x, y, vx: 0, vy: 0,
    ang: dir > 0 ? 0 : Math.PI, dir, phase: Math.random(), wander: rand(0, 10), turn: 0,
    scare: 0, scared: 0, scaredAt: -99, reload: rand(0.6, 1.8), lock: 0,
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
  const { hw, hh } = viewHalf(g);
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
  if (region.ground) {
    const top = g.ceiling() + r;
    y = clamp(y, top, -r * 1.2);
  }
  return { x, y };
}

function place(g, entry, tier, inside) {
  const def = CREATURES[entry.t];
  const base = tierRadius(tier);
  // 지역마다 무리 수를 따로 줄 수 있다(뒷골목 사람은 혼자 다닌다)
  const group = entry.group ?? def.group;
  const n = group && tier <= g.tier ? group : 1;
  const grounded = isGrounded(def, g);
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
    if (g.region.top) placeTop(e);
    if (g.region.mech === 'sewer') placeSewer(g, e);
    g.ents.push(e);
  }
}

/** 한 번에 있는 수: 지역마다 따로 정할 수 있다(하수구) */
const populationOf = (g) => g.region.population ?? POPULATION;

export function fillRegion(g) {
  const pop = populationOf(g);
  for (let i = 0; i < pop * 1.6 && g.ents.length < pop; i++) spawnOne(g, true);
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
  if (def.move === 'ledge' && g.region.walkMax && walkers(g) >= g.region.walkMax) return;
  place(g, entry, tier, inside);
}

/** 하수구 통로를 걷는 먹이 수(포식자 빼고) */
const walkers = (g) => g.ents.filter((e) => e.def.move === 'ledge' && !e.hazard && !e.owner).length;

/** 큰 건물이 한 자리에 겹쳐 서지 않게 */
function isCrowded(g, entry, tier) {
  const big = g.ents.filter((e) => e.def.move === 'static' && e.tier === tier).length;
  return big > 9 && Math.random() < entry.s;
}

/** 끝까지 못 먹는 포식자(tier 없음)는 내 단계에 따라 늘어난다. max 로 더 줄일 수 있다 */
const hazardMax = (g, h) => (h.tier === undefined ? Math.min(h.max ?? Infinity, PREDATOR_COUNT[Math.min(g.tier, PREDATOR_COUNT.length - 1)]) : h.max);

function spawnHazards(g) {
  for (const h of g.region.hazards) {
    if (g.tier < (h.from ?? 0) || (h.alert && g.alert < h.alert)) continue;
    if (h.tier !== undefined && g.tier > h.tier + 1) continue;
    const now = g.ents.filter((e) => e.hazard === h).length;
    if (now >= hazardMax(g, h)) continue;
    const def = CREATURES[h.t];
    // 전투기는 한꺼번에 몰려오지 않게 사이를 둔다
    if (def.move === 'strafe') {
      if (g.strafeT > 0) continue;
      g.strafeT = JET_GAP_SEC + Math.random() * JET_GAP_SEC;
    }
    const r = tierRadius(h.at) * 0.86;
    const at = spot(g, r, isGrounded(def, g), def, false);
    if (def.move === 'pass') at.y = Math.max(g.ceiling() + r * 2, at.y);
    if (def.move === 'strafe') {
      // 전투기는 화면에 들어오기 전에 경고가 보이도록 멀리서 출발한다
      const side = Math.random() < 0.5 ? -1 : 1;
      at.x = g.cam.x + side * (viewHalf(g).hw + def.sp * g.refR() * JET_WARN_SEC + r * 2);
    }
    const dir = at.x < g.player.x ? 1 : -1;
    const e = makeEntity(g, h.t, h.tier ?? 99, r, at.x, at.y, { hazard: h, dir, ang: dir > 0 ? 0 : Math.PI });
    if (g.region.top) { placeTop(e); e.lastSeen = { x: g.player.x, y: g.player.y }; e.searchT = 4; }
    if (g.region.mech === 'sewer') placeSewer(g, e);
    // 하수구 배수관이나 턱으로 옮기다 내 가까이에 놓이면 이번에는 만들지 않는다
    if (tooClose(g, e)) continue;
    g.ents.push(e);
  }
}

/** 포식자가 화면 안이나 내 바로 옆에 생기지 않게 한다 */
function tooClose(g, e) {
  if (e.def.move === 'strafe') return false;
  const { hw, hh } = viewHalf(g);
  const long = e.r * (1 + Math.max(e.def.ax ?? 0, e.def.ay ?? 0));
  const p = g.player;
  const near = Math.hypot(e.x - p.x, e.y - p.y) - long - p.r < SPAWN_GAP * g.refR();
  const onScreen = Math.abs(e.x - g.cam.x) - long < hw && Math.abs(e.y - g.cam.y) - long < hh;
  return near || onScreen;
}

/** 주인은 너무 멀어지면 화면 밖 가까운 곳으로 옮겨 늘 다시 만나게 한다 */
export function placeOwner(g, first = false) {
  const type = g.region.owner;
  const def = CREATURES[type];
  const r = tierRadius(TIERS) * (g.region.ownerS ?? OWNER_S);
  const { hw } = viewHalf(g);
  const side = first ? 1 : Math.sign(g.player.vx) || 1;
  let x = g.player.x + side * (hw + r * (def.ext ?? 1.5) + (first ? r : 0));
  let y = clamp(g.player.y + rand(-0.3, 0.3) * g.view.h / g.cam.zoom, g.ceiling() + r, -r * 1.1);
  if (!g.region.ground) y = g.player.y + rand(-0.4, 0.4) * g.view.h / g.cam.zoom;
  if (isGrounded(def, g)) y = -(def.sit ?? 1) * r;
  if (def.move === 'rail') y = -railHeight();
  if (!g.owner) {
    g.owner = makeEntity(g, type, TIERS, r, x, y, { owner: true, dir: -side, ang: side > 0 ? Math.PI : 0 });
    g.ents.push(g.owner);
  } else {
    Object.assign(g.owner, { x, y, dir: -side, vx: 0, vy: 0, lane: null });
  }
  if (g.region.top) placeTop(g.owner);
  if (g.region.mech === 'sewer') placeSewer(g, g.owner);
}
export const railHeight = () => tierRadius(TIERS) * 3.1;

export function updateSpawns(g, dt) {
  const { hw, hh } = viewHalf(g);
  const far = Math.hypot(hw, hh);
  g.ents = g.ents.filter((e) => {
    if (e.gone) return false;
    if (e.owner) return true;
    const dx = Math.abs(e.x - g.cam.x) - e.r * 2.6;
    const dy = Math.abs(e.y - g.cam.y) - e.r * 2.6;
    const tooSmall = g.tier - e.tier > 2 && !e.hazard;
    // 화면 쪽으로 날아오는 전투기는 멀리 있어도 남긴다(경고를 먼저 보여 준다)
    const incoming = e.def.move === 'strafe' && Math.sign(g.cam.x - e.x) === e.dir;
    const keep = incoming || (dx < hw * 1.75 && dy < hh * 2 && !(tooSmall && (dx > hw || dy > hh)));
    // 나를 보고 달아난 경찰차를 놓치면 신고가 들어가 경보가 오른다
    if (!keep && e.fled && g.phase === 'play') g.raiseAlert(ESCAPE_ALERT);
    return keep;
  });
  if (g.owner && Math.hypot(g.owner.x - g.player.x, g.owner.y - g.player.y) > far * 2.1 + g.owner.r * 3) placeOwner(g);
  g.spawnT -= dt;
  g.strafeT = (g.strafeT ?? 0) - dt;
  if (g.spawnT > 0) return;
  g.spawnT = 0.09;
  if (g.ents.length < populationOf(g)) spawnOne(g, false);
  spawnHazards(g);
}
