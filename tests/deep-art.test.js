import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JAW, buildMesh, deform, jawPoint } from '../deep-art/rig.js';

const rig = JSON.parse(readFileSync(new URL('../deep-art/assets/fish.json', import.meta.url), 'utf8'));
const pose = (over = {}) => ({ phase: 0, swim: 0, open: 0, pitchAt: () => 0, faceAt: () => 1, ...over });

test('턱을 벌리면 아래턱은 내려가고 볼 뒤는 움직이지 않는다', () => {
  const [hx, hy] = rig.hinge;
  assert.ok(jawPoint(rig, hx + 120, hy + 5, false, JAW.max)[1] > hy + 45);
  assert.ok(jawPoint(rig, hx + 120, hy - 20, true, JAW.max)[1] < hy - 20);
  assert.deepEqual(jawPoint(rig, hx - 100, hy, false, JAW.max), [hx - 100, hy]);
});

test('돌아서면 좌우가 뒤집히고 모든 정점이 숫자다', () => {
  const mesh = buildMesh(rig);
  const right = deform(rig, mesh, pose());
  const left = deform(rig, mesh, pose({ faceAt: () => -1, open: JAW.max, swim: 1, phase: 2 }));
  assert.ok(right[0] > 0 && left[0] < 0);
  assert.ok(mesh.out.every(Number.isFinite));
});
