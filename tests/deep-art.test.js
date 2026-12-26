import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildMesh, deform, jawPoint } from '../deep-art/rig.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../deep-art/assets/${name}.json`, import.meta.url), 'utf8'));
const pose = (over = {}) => ({ phase: 0, swim: 0, open: 0, pitchAt: () => 0, faceAt: () => 1, ...over });

for (const name of ['kaiju', 'prey']) {
  const rig = load(name);
  const long = (rig.w - rig.hinge[0]) * 0.8;

  if (rig.jaw) test(`${name}: 턱을 벌리면 아래턱은 내려가고 목 뒤는 움직이지 않는다`, () => {
    const [hx, hy] = rig.hinge;
    assert.ok(jawPoint(rig, hx + long, hy + 5, false, 1)[1] > hy + long * 0.35);
    assert.ok(jawPoint(rig, hx + long, hy - 10, true, 1)[1] < hy - 10);
    assert.deepEqual(jawPoint(rig, hx - 200, hy, false, 1), [hx - 200, hy]);
  });

  test(`${name}: 돌아서면 좌우가 뒤집히고 모든 정점이 숫자다`, () => {
    const mesh = buildMesh(rig);
    const right = deform(rig, mesh, pose());
    const left = deform(rig, mesh, pose({ faceAt: () => -1, open: 1, swim: 1, phase: 2 }));
    assert.ok(right[0] > 0 && left[0] < 0);
    assert.ok(mesh.out.every(Number.isFinite));
    assert.ok(mesh.points.length < 65536);
  });
}
