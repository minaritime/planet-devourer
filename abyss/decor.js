/** 바다 장식: 실제 크기가 정해진 것들을 크기별 층으로 깔아, 내가 커지면 작은 것은 점이 되고 큰 것이 새로 보인다.
 *  자리는 저장하지 않고 (층, 칸) 번호로 매번 똑같이 정한다. 그림이 없는 장식은 건너뛴다. */
import { DECOR } from './decorData.js';
import { COAST, WORLD } from './data.js';
import { floorAt, shownDepth } from './world.js';

const TIER = { base: 0.00005, ratio: 2, count: 25 };         // 층 크기: 0.05 mm 부터 두 배씩
const SHOW = { minPx: 5, fadeIn: 14, fadeOut: [1.0, 1.3] };   // 화면에서 이 픽셀보다 작으면 안 그림, fadeOut 은 화면 높이 배수
const FLOOR = { spacing: 2.2, chance: 0.75, sink: 0.08, fill: 0.6, alpha: 0.92, buried: 0.6 };  // buried: 이보다 많이 묻히면 안 놓음
const SEAT = { lie: 0.85, stand: 0.4, tilt: 0.45, probes: 5 };   // 바닥에 닿는 폭(그림 폭의 비), 눕는 것의 최대 기울기(rad)  // fill: 그 자리 물 깊이의 이만큼보다 큰 것은 안 놓음
const FLOAT = { spacing: 15, chance: 0.3, bob: 0.3, alpha: 0.8 };
const SWAY = { lean: 0.16, speed: [0.55, 1.1], slices: 14 };
const DEEP_FROM = 400;           // 화면 수심(m)이 이보다 깊은 바닥에만 깊은 바다 장식
const MAX_CELLS = 700;           // 한 층에서 살펴볼 칸 수의 한도

/** (층, 칸, 쓰임) 으로 정해지는 0~1 수 */
function hash(a, b, c) {
  let h = Math.imul(a + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

const tierSize = (i) => TIER.base * TIER.ratio ** i;

function pick(list, r) {
  const total = list.reduce((sum, d) => sum + d.weight, 0);
  let left = r * total;
  return list.find((d) => (left -= d.weight) <= 0) ?? list[list.length - 1];
}

/** 그 층에 어울리는 장식(크기 범위가 층과 겹치는 것) */
function tiersOf(arts) {
  const ready = DECOR.filter((d) => arts.has(d.key));
  return Array.from({ length: TIER.count }, (_, i) => {
    const t = tierSize(i);
    const fits = ready.filter((d) => d.size[0] <= t * 1.41 && d.size[1] >= t / 1.41);
    return { ground: fits.filter((d) => d.place !== 'float'), float: fits.filter((d) => d.place === 'float') };
  });
}

/** 큰 그림을 작게 그릴 때 거칠어지지 않게 반씩 줄인 판들 */
export function mipsOf(image) {
  const levels = [image];
  while (Math.max(levels[0].width, levels[0].height) > 48) {
    const prev = levels[0];
    const next = Object.assign(document.createElement('canvas'), { width: Math.ceil(prev.width / 2), height: Math.ceil(prev.height / 2) });
    next.getContext('2d').drawImage(prev, 0, 0, next.width, next.height);
    levels.unshift(next);
  }
  return levels;    // 작은 것부터
}

const levelFor = (art, px) => art.mips.find((m) => Math.max(m.width, m.height) >= px) ?? art.mips[art.mips.length - 1];

function fadeOf(px, view) {
  const small = Math.min(1, (px - SHOW.minPx) / (SHOW.fadeIn - SHOW.minPx));
  const [a, b] = SHOW.fadeOut;
  const big = 1 - Math.min(1, Math.max(0, (px / view.h - a) / (b - a)));
  return Math.max(0, Math.min(small, big));
}

/** 흔들리는 것은 가로 띠로 나눠 위로 갈수록 더 밀어 그린다(밑동은 고정) */
function drawSwaying(c, img, x, base, w, h, flip, d, seed, time) {
  const slices = Math.max(2, Math.min(SWAY.slices, Math.round(h / 10)));
  const speed = SWAY.speed[0] + (SWAY.speed[1] - SWAY.speed[0]) * seed;
  const sh = img.height / slices;
  for (let k = 0; k < slices; k++) {
    const f = 1 - (k + 0.5) / slices;             // 위쪽 띠일수록 1에 가깝다
    const push = d.sway * SWAY.lean * h * f ** 1.6 * Math.sin(time * speed + seed * 6.28 - f * 2.2);
    const dy = base - h + (k * h) / slices;
    c.save();
    c.translate(x + push, 0);
    if (flip) c.scale(-1, 1);
    c.drawImage(img, 0, k * sh, img.width, sh + 0.5, -w / 2, dy, w, h / slices + 0.6);
    c.restore();
  }
}

/** 비탈에 앉히기: 닿는 폭 아래 바닥을 몇 군데 재어, 눕는 것은 비탈만큼 기울이고
 *  어디에도 뜬 곳이 없도록 가장 깊은 곳까지 내린다(묻힌 부분은 바닥 선에서 잘린다) */
function seatOf(x, wide, upright) {
  const half = (wide * (upright ? SEAT.stand : SEAT.lie)) / 2;
  const probes = Array.from({ length: SEAT.probes }, (_, k) => {
    const px = x + half * ((2 * k) / (SEAT.probes - 1) - 1);
    return [px - x, floorAt(px)];
  });
  const [first, last] = [probes[0], probes[probes.length - 1]];
  const tilt = upright ? 0 : Math.max(-SEAT.tilt, Math.min(SEAT.tilt, Math.atan2(last[1] - first[1], last[0] - first[0] || 1)));
  const k = Math.tan(tilt);
  return { y: Math.max(...probes.map(([dx, y]) => y - dx * k)), tilt, ground: floorAt(x) };
}

function drawGround(c, s, list, i) {
  const { cam, view, toScreen, time, arts } = s;
  const t = tierSize(i);
  const cell = t * FLOOR.spacing;
  const left = cam.x - cam.w / 2 - t * 2;
  const right = cam.x + cam.w / 2 + t * 2;
  if ((right - left) / cell > MAX_CELLS) return;
  for (let n = Math.floor(left / cell); n <= Math.ceil(right / cell); n++) {
    if (hash(i, n, 1) > FLOOR.chance) continue;
    const d = pick(list, hash(i, n, 2));
    const x = (n + hash(i, n, 3)) * cell;
    if (x <= COAST.x) continue;
    const floor = floorAt(x);
    if (d.deep && shownDepth(floor) < DEEP_FROM) continue;
    const art = arts.get(d.key);
    const size = Math.min(d.size[1], Math.max(d.size[0], t * TIER.ratio ** (hash(i, n, 4) - 0.5)));
    const scale = size / Math.max(art.w, art.h);
    if (art.h * scale > floor * FLOOR.fill) continue;
    const px = size * cam.ppm;
    const fade = fadeOf(px, view);
    if (fade <= 0) continue;
    const seat = seatOf(x, art.w * scale, d.upright);
    if (seat.y - seat.ground > art.h * scale * FLOOR.buried) continue;
    const w = art.w * scale * cam.ppm;
    const h = art.h * scale * cam.ppm;
    const [sx, sy] = toScreen(x, seat.y);
    const base = sy + h * FLOOR.sink;
    if (sx + w < 0 || sx - w > view.w || base - h > view.h || base + h < 0) continue;
    const img = levelFor(art, Math.max(w, h));
    const flip = hash(i, n, 5) < 0.5;
    c.globalAlpha = fade * FLOOR.alpha;
    c.save();
    c.translate(sx, base);
    c.rotate(seat.tilt);
    if (d.sway > 0) drawSwaying(c, img, 0, 0, w, h, flip, d, hash(i, n, 6), time);
    else {
      if (flip) c.scale(-1, 1);
      c.drawImage(img, -w / 2, -h, w, h);
    }
    c.restore();
  }
}

function drawFloating(c, s, list, i) {
  const { cam, view, toScreen, time, arts } = s;
  const t = tierSize(i);
  const cell = t * FLOAT.spacing;
  const [x0, x1] = [cam.x - cam.w / 2 - cell, cam.x + cam.w / 2 + cell];
  const [y0, y1] = [Math.max(0, cam.y - cam.h / 2 - cell), cam.y + cam.h / 2 + cell];
  if (((x1 - x0) / cell) * ((y1 - y0) / cell) > MAX_CELLS) return;
  for (let n = Math.floor(x0 / cell); n <= Math.ceil(x1 / cell); n++) {
    for (let m = Math.floor(y0 / cell); m <= Math.ceil(y1 / cell); m++) {
      const key = n * 7919 + m;
      if (hash(i, key, 11) > FLOAT.chance) continue;
      const d = pick(list, hash(i, key, 12));
      const art = arts.get(d.key);
      const seed = hash(i, key, 13);
      const size = Math.min(d.size[1], Math.max(d.size[0], t * TIER.ratio ** (seed - 0.5)));
      const x = (n + hash(i, key, 14)) * cell + Math.sin(time * 0.11 + seed * 6.28) * t * FLOAT.bob * 3;
      const y = (m + hash(i, key, 15)) * cell + Math.sin(time * 0.17 + seed * 9.1) * t * FLOAT.bob;
      if (x <= COAST.x || y < size || y > floorAt(x) - size) continue;
      const fade = fadeOf(size * cam.ppm, view);
      if (fade <= 0) continue;
      const scale = (size / Math.max(art.w, art.h)) * cam.ppm;
      const [sx, sy] = toScreen(x, y);
      const w = art.w * scale;
      const h = art.h * scale;
      if (sx + w < 0 || sx - w > view.w || sy + h < 0 || sy - h > view.h) continue;
      c.globalAlpha = fade * FLOAT.alpha;
      c.save();
      c.translate(sx, sy);
      c.rotate(Math.sin(time * 0.2 + seed * 4) * 0.35 + seed * 6.28);
      c.drawImage(levelFor(art, Math.max(w, h)), -w / 2, -h / 2, w, h);
      c.restore();
    }
  }
}

const CLIP_STEPS = 160;
/** 바닥 선 위(물)만 남긴다: 바닥에 묻힌 밑동과 비탈 너머는 바닥에 가려진다 */
function clipToWater(c, cam, view, toScreen) {
  const left = cam.x - cam.w / 2;
  c.beginPath();
  c.moveTo(-10, -10);
  for (let k = 0; k <= CLIP_STEPS; k++) {
    const x = left + (cam.w * k) / CLIP_STEPS;
    const [sx, sy] = toScreen(x, floorAt(Math.min(WORLD.w, Math.max(0, x))));
    c.lineTo(sx, sy);
  }
  c.lineTo(view.w + 10, -10);
  c.closePath();
  c.clip();
}

/** 장식 그리기: 큰 층부터(뒤) 작은 층(앞) 순서 */
export function createDecor(arts) {
  const tiers = tiersOf(arts);
  return function drawDecor(c, { cam, view, toScreen, time }) {
    if (!arts.size) return;
    const s = { cam, view, toScreen, time, arts };
    c.save();
    clipToWater(c, cam, view, toScreen);
    for (let i = TIER.count - 1; i >= 0; i--) {
      const px = tierSize(i) * cam.ppm;
      if (px * TIER.ratio < SHOW.minPx || px / TIER.ratio > SHOW.fadeOut[1] * view.h) continue;
      const tier = tiers[i];
      if (tier.ground.length) drawGround(c, s, tier.ground, i);
      if (tier.float.length) drawFloating(c, s, tier.float, i);
    }
    c.restore();
  };
}
