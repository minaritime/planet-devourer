/** 뒤 배경: 물빛, 수면과 하늘, 떠다니는 부스러기, 바닥, 침몰선, 인간의 배(원화가 오기 전 임시 그림) */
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

function drawWater(c, cam, view) {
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
    const x = ((i * 397) % view.w) - cam.x * cam.ppm * 0.02 % 300;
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

function drawFloor(c, cam, view, toScreen) {
  const left = cam.x - cam.w / 2;
  const steps = 64;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const x = left + (cam.w * i) / steps;
    return toScreen(x, floorAt(Math.min(WORLD.w, Math.max(0, x))));
  });
  if (points.every(([, y]) => y > view.h + 4)) return;
  c.beginPath();
  c.moveTo(points[0][0], view.h + 10);
  for (const [x, y] of points) c.lineTo(x, y);
  c.lineTo(points[steps][0], view.h + 10);
  c.fillStyle = '#0a0d0f';
  c.fill();
  c.strokeStyle = 'rgba(120,128,120,0.25)';
  c.lineWidth = 2;
  c.stroke();
  for (const edge of [0, WORLD.w]) {
    const [x] = toScreen(edge, 0);
    c.fillStyle = '#07090b';
    if (edge === 0 && x > 0) c.fillRect(0, 0, x, view.h);
    if (edge > 0 && x < view.w) c.fillRect(x, 0, view.w - x, view.h);
  }
}

function drawShip(c, ship, toScreen, ppm, time) {
  const pose = shipPose();
  const [sx, sy] = toScreen(pose.x, pose.y);
  const L = SHIP.length * ppm;
  const H = SHIP.height * ppm;
  if (sx + L < -50 || sx - L > 4000 || sy - H * 2 > 2000 || sy + H < -200) return;
  const shake = ship.shake > 0 ? Math.sin(time * 70) * ship.shake * 3 : 0;
  c.save();
  c.translate(sx + shake, sy);
  c.rotate(pose.tilt);
  c.fillStyle = '#26282a';
  c.beginPath();
  c.moveTo(-L / 2, -H * 0.5);
  c.lineTo(L * 0.42, -H * 0.5);
  c.quadraticCurveTo(L * 0.5, -H * 0.45, L * 0.52, -H * 0.62);
  c.lineTo(L * 0.46, H * 0.5);
  c.lineTo(-L * 0.47, H * 0.5);
  c.closePath();
  c.fill();
  c.fillStyle = '#2f3133';
  c.fillRect(-L * 0.36, -H * 1.05, L * 0.62, H * 0.55);
  c.fillRect(-L * 0.25, -H * 1.4, L * 0.38, H * 0.35);
  c.fillStyle = '#34302c';
  c.fillRect(-L * 0.05, -H * 1.95, L * 0.06, H * 0.55);
  c.fillStyle = 'rgba(150,150,130,0.16)';
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 26; i++) c.fillRect(-L * 0.44 + (i * L * 0.85) / 26, -H * (0.35 - row * 0.22), L * 0.012, H * 0.08);
  }
  const wx = -L * 0.16;
  const wy = -H * 0.12;
  if (ship.wall > 0) {
    c.strokeStyle = 'rgba(160,150,135,0.5)';
    c.lineWidth = Math.max(1, ppm * 0.6);
    c.strokeRect(wx - H * 0.4, wy - H * 0.28, H * 0.8, H * 0.56);
    for (let k = ship.wall; k < 3; k++) {
      c.beginPath();
      c.moveTo(wx - H * 0.3 + k * H * 0.2, wy - H * 0.25);
      c.lineTo(wx - H * 0.1 + k * H * 0.15, wy);
      c.lineTo(wx - H * 0.25 + k * H * 0.25, wy + H * 0.25);
      c.stroke();
    }
  } else {
    c.fillStyle = '#020203';
    c.beginPath();
    c.ellipse(wx, wy, H * 0.42, H * 0.3, 0.2, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/** 배와 잠수부: 크기(m)에 맞춘 단순한 모양. 원화가 오면 바꾼다 */
const HULL = { boat: '#6e6a60', fishing: '#5b6670', search: '#6a7076', patrol: '#7a8088', cutter: '#8a8f94', destroyer: '#6b7279' };

function drawHull(c, L, color, tall) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-L / 2, -L * 0.035);
  c.lineTo(L * 0.5, -L * 0.05);
  c.lineTo(L * 0.4, L * 0.03);
  c.lineTo(-L * 0.47, L * 0.028);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(30,34,38,0.9)';
  c.fillRect(-L * 0.25, -L * (0.035 + tall), L * 0.32, L * tall);
}

function drawUnit(c, u, toScreen, ppm, time) {
  const L = u.def.size * ppm;
  const [sx, sy] = toScreen(u.x, u.def.surface ? 0 : u.y);
  if (sx < -L || sx > 4000 + L || sy < -L || sy > 2000 + L) return;
  c.save();
  c.translate(sx, sy + (u.sink >= 0 ? u.sink * u.def.size * 0.06 * ppm : 0));
  c.rotate(u.sink >= 0 ? Math.min(0.5, u.sink * 0.08) : Math.sin(time * 1.4 + u.id) * 0.02);
  c.scale(u.dir, 1);
  if (u.kind === 'diver') {
    c.fillStyle = '#2b3035';
    c.fillRect(-L * 0.5, -L * 0.07, L * 0.75, L * 0.14);
    c.fillStyle = '#8b8f6a';
    c.fillRect(-L * 0.35, -L * 0.13, L * 0.4, L * 0.08);
    c.fillStyle = '#3a3f44';
    c.beginPath();
    c.arc(L * 0.32, 0, L * 0.09, 0, Math.PI * 2);
    c.fill();
    c.fillRect(-L * 0.68, -L * 0.03 + Math.sin(time * 5 + u.id) * L * 0.04, L * 0.2, L * 0.05);
  } else if (u.kind === 'rsub' || u.kind === 'submarine') {
    c.fillStyle = u.kind === 'rsub' ? '#8f8a5e' : u.color ?? '#3b4148';
    c.beginPath();
    c.ellipse(0, 0, L / 2, L * (u.kind === 'rsub' ? 0.22 : 0.08), 0, 0, Math.PI * 2);
    c.fill();
    c.fillRect(-L * 0.08, -L * (u.kind === 'rsub' ? 0.3 : 0.15), L * 0.16, L * 0.1);
    if (u.kind === 'rsub') {
      c.fillStyle = 'rgba(200,210,190,0.5)';
      c.beginPath();
      c.arc(L * 0.3, 0, L * 0.07, 0, Math.PI * 2);
      c.fill();
    }
  } else {
    drawHull(c, L, u.color ?? HULL[u.kind], u.kind === 'destroyer' ? 0.05 : u.kind === 'boat' ? 0.05 : 0.08);
    if (u.kind === 'patrol' || u.kind === 'cutter') {
      c.fillStyle = 'rgba(40,70,110,0.7)';
      c.fillRect(-L * 0.4, -L * 0.02, L * 0.8, L * 0.012);
    }
    if (u.kind === 'destroyer') {
      c.fillStyle = '#4d545a';
      for (const at of [-0.36, 0.3]) c.fillRect(L * at, -L * 0.06, L * 0.06, L * 0.025);
      c.fillRect(-L * 0.06, -L * 0.17, L * 0.01, L * 0.09);
    }
    if (u.kind === 'fishing') {
      c.strokeStyle = 'rgba(40,40,40,0.8)';
      c.lineWidth = Math.max(1, L * 0.006);
      c.beginPath();
      c.moveTo(-L * 0.42, -L * 0.07);
      c.lineTo(-L * 0.6, L * 0.25);
      c.stroke();
    }
  }
  c.restore();
}

/** 뒤 배경 전부. shift 는 부스러기가 카메라를 따라 밀리는 양(화면 단위) */
export function drawScenery(c, { cam, view, time, ship, humans, shift }) {
  const toScreen = screenOf(cam, view);
  drawWater(c, cam, view);
  drawSky(c, toScreen(0, 0)[1], view, time);
  drawSnow(c, view, shift);
  drawFloor(c, cam, view, toScreen);
  drawShip(c, ship, toScreen, cam.ppm, time);
  for (const u of humans.units) drawUnit(c, u, toScreen, cam.ppm, time);
}
