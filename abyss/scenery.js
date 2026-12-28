/** 뒤 배경: 물빛, 수면과 하늘, 떠다니는 부스러기, 바닥, 침몰선, 인간의 배 */
import { SHIP, WORLD } from './data.js';
import { floorAt, lerp, shownDepth } from './world.js';
import { shipPose } from './ship.js';

const WATER = [[0, [46, 112, 128]], [150, [20, 66, 82]], [400, [9, 36, 50]], [1200, [4, 15, 23]], [4000, [2, 7, 12]]];
const SNOW = Array.from({ length: 90 }, (_, i) => ({ x: (i * 0.6180339) % 1, y: (i * 0.4142135 + 0.17) % 1, depth: 0.25 + ((i * 7) % 10) / 13, r: 0.7 + ((i * 13) % 7) / 4 }));
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

export function waterColor(depth) {
  const i = WATER.findIndex(([d]) => d > depth);
  if (i < 0) return WATER[WATER.length - 1][1];
  if (i === 0) return WATER[0][1];
  const [[d0, a], [d1, b]] = [WATER[i - 1], WATER[i]];
  const t = (depth - d0) / (d1 - d0);
  return a.map((v, k) => lerp(v, b[k], t));
}

export const screenOf = (cam, view) => (x, y) => [(x - cam.x) * cam.ppm + view.w / 2, (y - cam.y) * cam.ppm + view.h / 2];

function drawWater(c, cam, view, shift) {
  const top = cam.y - cam.h / 2;
  const fill = c.createLinearGradient(0, 0, 0, view.h);
  for (let i = 0; i <= 4; i++) fill.addColorStop(i / 4, rgb(waterColor(shownDepth(Math.max(0, top + (cam.h * i) / 4)))));
  c.fillStyle = fill;
  c.fillRect(0, 0, view.w, view.h);
  const depth = shownDepth(Math.max(0, top));
  if (depth > 170) return;
  c.save();
  c.globalAlpha = (1 - depth / 170) * 0.035;
  c.fillStyle = '#d9eef2';
  for (let i = 0; i < 6; i++) {
    const x = (i * 397) % view.w - ((shift.x * 0.02) % 300);
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + 60 + i * 9, 0);
    c.lineTo(x - 180, view.h);
    c.lineTo(x - 260, view.h);
    c.fill();
  }
  c.restore();
}

function drawSky(c, sy, view, time) {
  if (sy <= 0) return;
  const sky = c.createLinearGradient(0, 0, 0, sy);
  sky.addColorStop(0, '#5d7480');
  sky.addColorStop(1, '#a9bcc2');
  c.fillStyle = sky;
  c.fillRect(0, 0, view.w, sy);
  c.beginPath();
  c.moveTo(0, sy);
  for (let x = 0; x <= view.w; x += 20) c.lineTo(x, sy + Math.sin(x / 47 + time * 1.3) * 2.2 + Math.sin(x / 19 - time * 2) * 1.1);
  c.lineTo(view.w, sy + 8);
  c.lineTo(0, sy + 8);
  c.fillStyle = 'rgba(200,226,230,0.35)';
  c.fill();
}

function drawSnow(c, view, shift) {
  c.fillStyle = 'rgba(190,205,200,0.32)';
  for (const p of SNOW) {
    const span = view.w + 40;
    const x = (((p.x * span - shift.x * p.depth) % span) + span) % span - 20;
    const y = (((p.y * (view.h + 40) - shift.y * p.depth) % (view.h + 40)) + view.h + 40) % (view.h + 40) - 20;
    c.beginPath();
    c.arc(x, y, p.r * p.depth, 0, Math.PI * 2);
    c.fill();
  }
}

/** 바닥 빛깔: 얕은 곳은 모래빛, 깊을수록 어둡다(화면 수심 m) */
const SAND = [[0, [138, 128, 100]], [60, [92, 88, 72]], [400, [40, 40, 36]], [1500, [14, 15, 16]]];
const sandColor = (depth) => {
  const i = SAND.findIndex(([d]) => d > depth);
  if (i < 0) return SAND[SAND.length - 1][1];
  const [[d0, c0], [d1, c1]] = [SAND[i - 1], SAND[i]];
  return c0.map((v, k) => lerp(v, c1[k], (depth - d0) / (d1 - d0)));
};

function drawFloor(c, cam, view, toScreen) {
  const left = cam.x - cam.w / 2;
  const steps = 160;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const x = left + (cam.w * i) / steps;
    return toScreen(x, floorAt(Math.min(WORLD.w, Math.max(0, x))));
  });
  if (points.every(([, y]) => y > view.h + 4)) return;
  c.beginPath();
  c.moveTo(points[0][0], view.h + 10);
  for (const [x, y] of points) c.lineTo(x, y);
  c.lineTo(points[steps][0], view.h + 10);
  const sand = sandColor(shownDepth(floorAt(Math.min(WORLD.w, Math.max(0, cam.x)))));
  const top = Math.max(0, Math.min(...points.map(([, y]) => y)));
  const fill = c.createLinearGradient(0, top, 0, view.h + 10);
  fill.addColorStop(0, rgb(sand));
  fill.addColorStop(1, rgb(sand.map((v) => v * 0.55)));
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = rgb(sand.map((v) => Math.min(255, v * 1.35 + 12)), 0.55);
  c.lineWidth = 2;
  c.stroke();
  for (const edge of [0, WORLD.w]) {
    const [x] = toScreen(edge, 0);
    c.fillStyle = '#07090b';
    if (edge === 0 && x > 0) c.fillRect(0, 0, x, view.h);
    if (edge > 0 && x < view.w) c.fillRect(x, 0, view.w - x, view.h);
  }
}

const onScreen = (x, y, r, view) => x > -r && x < view.w + r && y > -r && y < view.h + r;

/** 금 간 철판: 벽이 약해질수록 금이 늘고, 부서지면 시커먼 구멍 */
function drawWall(c, ship, x, y, H) {
  if (ship.wall <= 0) {
    c.fillStyle = '#030304';
    c.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = H * (0.16 + 0.022 * Math.sin(i * 2.7) + 0.014 * Math.sin(i * 5.3));
      c.lineTo(x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r);
    }
    c.closePath();
    c.fill();
    return;
  }
  c.strokeStyle = 'rgba(20,16,12,0.85)';
  c.lineWidth = Math.max(1.2, H * 0.012);
  for (let k = ship.wall; k < 3; k++) {
    const turn = k * 2.1;
    c.beginPath();
    c.moveTo(x, y);
    for (let j = 1; j <= 4; j++) c.lineTo(x + Math.cos(turn + j * 0.3) * H * 0.07 * j, y + Math.sin(turn + j * 0.5) * H * 0.04 * j);
    c.stroke();
  }
}

function drawShip(c, ship, toScreen, ppm, time, view, art) {
  const pose = shipPose();
  const [sx, sy] = toScreen(pose.x, pose.y);
  const L = SHIP.length * ppm;
  const H = SHIP.height * ppm;
  if (!onScreen(sx, sy, L, view)) return;
  const shake = ship.shake > 0 ? Math.sin(time * 70) * ship.shake * 3 : 0;
  c.save();
  c.translate(sx + shake, sy);
  c.rotate(pose.tilt);
  c.filter = 'brightness(0.72) saturate(0.8)';
  c.drawImage(art.image, -L / 2, -H / 2, L, H);
  c.filter = 'none';
  drawWall(c, ship, L * SHIP.wall[0], H * SHIP.wall[1], H);
  c.restore();
}

/** 사람과 배: 원화를 길이(m)에 맞춰 그대로 띄운다. 배는 물에 잠기는 선을 수면에 맞춘다 */
function drawUnit(c, u, toScreen, ppm, time, view, art) {
  const L = u.def.size * ppm;
  const H = (L * art.h) / art.w;
  const [sx, sy] = toScreen(u.x, u.def.surface ? 0 : u.y);
  if (!onScreen(sx, sy, L, view)) return;
  const top = u.def.surface ? -H * u.def.line : -H / 2;
  c.save();
  c.translate(sx, sy + (u.sink >= 0 ? u.sink * u.def.size * 0.06 * ppm : 0));
  c.rotate(u.sink >= 0 ? Math.min(0.5, u.sink * 0.08) : Math.sin(time * 1.4 + u.id) * 0.02);
  c.scale(u.dir, 1);
  if (u.color) c.filter = `sepia(0.3) hue-rotate(${u.color}deg)`;
  c.drawImage(art.image, -L / 2, top, L, H);
  c.filter = 'none';
  c.restore();
}

/** 뒤 배경 전부. shift 는 부스러기가 카메라를 따라 밀리는 양(화면 단위) */
export function drawScenery(c, { cam, view, time, ship, humans, shift, flats, decor }) {
  const toScreen = screenOf(cam, view);
  drawWater(c, cam, view, shift);
  drawSky(c, toScreen(0, 0)[1], view, time);
  drawSnow(c, view, shift);
  drawFloor(c, cam, view, toScreen);
  decor(c, { cam, view, toScreen, time });
  drawShip(c, ship, toScreen, cam.ppm, time, view, flats.get('ship'));
  for (const u of humans.units) drawUnit(c, u, toScreen, cam.ppm, time, view, flats.get(u.kind));
}
