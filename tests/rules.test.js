import test from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS } from '../js/data/regions.js';
import { CREATURES } from '../js/data/creatures.js';
import { hasArt } from '../js/draw/sprites.js';
import { formatSize } from '../js/util.js';
import { findPath, insideBuilding, lineClear, CELL } from '../js/game/blocks.js';
import { surfaceY, ledgesIn } from '../js/game/sewer.js';
import { GRAVITY, JUMP_V } from '../js/game/walk.js';
import { createStore, readSlot } from '../js/save.js';
import { SPECIES, maxHp } from '../js/data/species.js';

test('모든 지역의 먹이와 주인은 정의와 그림이 있다', () => {
  for (const r of REGIONS) {
    assert.equal(r.sizes.length, 5);
    assert.equal(r.tiers.length, 4);
    for (const t of [r.owner, ...r.tiers.flat().map((e) => e.t), ...r.hazards.map((h) => h.t)]) {
      assert.ok(CREATURES[t], t);
      assert.ok(hasArt(t, !!r.top), `${r.id} ${t}`);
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

test('뒷골목: 출발점은 길 위이고, 건물에 막힌 두 길 사이도 돌아서 갈 수 있다', () => {
  assert.equal(insideBuilding(0, 0, 60), false);
  let blocked = 0;
  for (let i = 0; i < 12; i++) {
    const x = (i + 0.5) * CELL;
    if (lineClear(x, 0, x, CELL)) continue;
    blocked += 1;
    assert.ok(findPath(x, 0, x, CELL, 100), `${i}`);
  }
  assert.ok(blocked > 3);
});

test('하수구: 물에서 뛰어 낮은 턱에 오를 수 있고, 높은 턱은 두 번 뛰면 닿는다', () => {
  const S = 30;
  const rise = (JUMP_V ** 2) / (2 * GRAVITY) * S;
  const surf = surfaceY(S);
  for (const l of ledgesIn(-20000, 20000, S)) {
    const h = surf - l.top;
    assert.ok(h > 0, l.id);
    assert.ok(h < (l.id.endsWith(':0') ? rise - S * 1.2 : rise * 2 - S * 1.2), l.id);
  }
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
