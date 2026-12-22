import test from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS } from '../js/data/regions.js';
import { CREATURES } from '../js/data/creatures.js';
import { hasArt } from '../js/draw/sprites.js';
import { formatSize } from '../js/util.js';
import { openings, ROWS } from '../js/game/maze.js';
import { createStore, readSlot } from '../js/save.js';
import { SPECIES, maxHp } from '../js/data/species.js';

test('모든 지역의 먹이와 주인은 정의와 그림이 있다', () => {
  for (const r of REGIONS) {
    assert.equal(r.sizes.length, 5);
    assert.equal(r.tiers.length, 4);
    for (const t of [r.owner, ...r.tiers.flat().map((e) => e.t), ...r.hazards.map((h) => h.t)]) {
      assert.ok(CREATURES[t], t);
      assert.ok(hasArt(t), t);
    }
  }
});

test('크기는 계속 커지고 지역 사이가 이어진다', () => {
  for (const r of REGIONS) for (let i = 1; i < 5; i++) assert.ok(r.sizes[i] > r.sizes[i - 1], r.name);
  for (let i = 1; i < REGIONS.length; i++) {
    const ratio = REGIONS[i].sizes[0] / REGIONS[i - 1].sizes[4];
    assert.ok(Math.abs(ratio - 1) < 1e-9, REGIONS[i].name);
  }
});

test('크기 글자', () => {
  const cases = [
    [1e-5, '0.01 mm'], [1e-3, '1 mm'], [0.05, '5 cm'], [1.8, '1.8 m'], [5000, '5 km'], [3.5e6, '3,500 km'],
    [1.3e7, '1.3만 km'], [1.4e9, '140만 km'], [1e11, '1억 km'], [9.46e15, '1 광년'], [9.46e20, '10만 광년'],
  ];
  for (const [m, text] of cases) assert.equal(formatSize(m), text);
});

test('하수구 미로는 막힌 방 없이 이어진다', () => {
  const W = 24;
  const seen = new Set(['0,0']);
  const queue = [[0, 0]];
  while (queue.length) {
    const [i, j] = queue.pop();
    const here = openings(i, j);
    const next = [
      here.up && [i, j + 1], here.right && [i + 1, j],
      j > 0 && openings(i, j - 1).up && [i, j - 1], openings(i - 1, j).right && [i - 1, j],
    ].filter(Boolean);
    for (const [a, b] of next) {
      if (a < -W || a > W || b < 0 || b >= ROWS || seen.has(`${a},${b}`)) continue;
      seen.add(`${a},${b}`);
      queue.push([a, b]);
    }
  }
  for (let i = -W + 8; i < W - 8; i++) for (let j = 0; j < ROWS; j++) assert.ok(seen.has(`${i},${j}`), `${i},${j}`);
});

test('저장: 망가진 값은 버리고, 가 본 지역은 줄지 않는다', () => {
  assert.equal(readSlot({ region: 99, tier: 0 }), null);
  assert.equal(readSlot('x'), null);
  const mem = new Map();
  const store = createStore({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) });
  store.saveSlot('amoeba', { region: 4, tier: 2, growth: 0.5, stats: { eaten: 7 } });
  store.saveSlot('amoeba', { region: 0, tier: 0, growth: 0, stats: {} });
  assert.equal(store.slot('amoeba').region, 0);
  assert.equal(store.slot('amoeba').reached, 4);
  assert.equal(store.slot('colony'), null);
  const blocked = createStore(null);
  blocked.saveSlot('amoeba', { region: 0, tier: 0, growth: 0, stats: {} });
  assert.equal(blocked.failed, true);
});

test('저장: 없어진 지역까지 갔던 저장은 마지막 지역의 주인 앞으로 옮긴다', () => {
  const last = REGIONS.length - 1;
  const moved = readSlot({ region: 7, tier: 1, growth: 0.5, reached: 8, stats: {} });
  assert.deepEqual([moved.region, moved.tier, moved.growth, moved.reached], [last, 4, 0, last]);
  assert.equal(readSlot({ region: 2, tier: 1, growth: 0.5, reached: 8, stats: {} }).reached, last);
});

test('체력은 미생물마다 지역 수만큼 있고 뒤 지역일수록 줄지 않는다', () => {
  for (const spec of Object.values(SPECIES)) {
    assert.equal(spec.hp.length, REGIONS.length, spec.name);
    for (let i = 1; i < spec.hp.length; i++) assert.ok(maxHp(spec, i) >= maxHp(spec, i - 1), spec.name);
  }
  for (const r of REGIONS) assert.ok(r.harm >= 1, r.name);
});
