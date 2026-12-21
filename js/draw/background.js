import { TAU, hash, clamp, lerp } from '../util.js';
import { hsl, blobPath } from './pen.js';

const { sin } = Math;
const TILE_W = 1800;
const TILE_H = 900;

/** 옆으로 끝없이 이어 붙일 수 있는 그림 한 장. 가장자리에 걸친 것은 반대쪽에도 그린다 */
function tile(draw, w = TILE_W, h = TILE_H) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  for (const dx of [-w, 0, w]) {
    c.save();
    c.translate(dx, 0);
    draw(c, w, h);
    c.restore();
  }
  return canvas;
}

const stars = (seed, n, size, tint = 220) => (c, w, h) => {
  for (let i = 0; i < n; i++) {
    const r = size * (0.35 + hash(i, seed, 2) ** 3 * 1.6);
    c.fillStyle = hsl(hash(i, seed, 3) < 0.25 ? 30 : tint, 80, 88, 0.35 + 0.6 * hash(i, seed, 4));
    c.beginPath(); c.arc(hash(i, seed) * w, hash(i, seed, 1) * h, r, 0, TAU); c.fill();
  }
};
const haze = (seed, n, hues, alpha) => (c, w, h) => {
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const x = hash(i, seed) * w;
    const y = hash(i, seed, 1) * h;
    const r = 120 + hash(i, seed, 2) * 320;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hsl(hues[i % hues.length], 85, 42, alpha)); g.addColorStop(1, hsl(hues[i % hues.length], 85, 30, 0));
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.globalCompositeOperation = 'source-over';
};

/** 굴뚝처럼 솟은 바위 */
const chimneys = (seed, n, color, glow) => (c, w, h) => {
  for (let i = 0; i < n; i++) {
    const x = ((i + hash(i, seed) * 0.8) / n) * w;
    const tall = h * (0.22 + hash(i, seed, 1) * 0.5);
    const half = 34 + hash(i, seed, 2) * 60;
    const side = (s) => Array.from({ length: 7 }, (_, j) => { const u = j / 6; return [x + s * half * (1 - u * 0.62) * (0.85 + 0.3 * hash(i * 9 + j, seed, s + 3)), h - tall * u]; });
    c.beginPath();
    blobPath(c, [[x - half * 1.4, h + 60], ...side(-1), ...side(1).reverse(), [x + half * 1.4, h + 60]]);
    const g = c.createLinearGradient(x - half, 0, x + half, 0);
    g.addColorStop(0, color[1]); g.addColorStop(0.35, color[0]); g.addColorStop(1, color[2]);
    c.fillStyle = g; c.fill();
    if (!glow) continue;
    const top = c.createRadialGradient(x, h - tall, 0, x, h - tall, half * 1.8);
    top.addColorStop(0, 'hsl(22 100% 58% / .75)'); top.addColorStop(1, 'hsl(10 100% 45% / 0)');
    c.fillStyle = top; c.fillRect(x - half * 2, h - tall - half * 2, half * 4, half * 4);
    c.strokeStyle = 'hsl(18 100% 52% / .5)'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(x, h - tall); for (let j = 1; j < 6; j++) c.lineTo(x + (hash(i * 7 + j, seed, 9) - 0.5) * half * 0.7, h - tall * (1 - j * 0.12)); c.stroke();
  }
};
const kelp = (seed, n, hue, l) => (c, w, h) => {
  for (let i = 0; i < n; i++) {
    const x = hash(i, seed) * w;
    const tall = h * (0.2 + hash(i, seed, 1) * 0.55);
    c.strokeStyle = hsl(hue, 55, l); c.fillStyle = hsl(hue + 12, 55, l + 4); c.lineWidth = 7;
    c.beginPath(); c.moveTo(x, h + 5);
    for (let j = 1; j <= 14; j++) {
      const y = h - (tall * j) / 14;
      const px = x + sin(j * 0.7 + i) * 18;
      c.lineTo(px, y);
    }
    c.stroke();
    for (let j = 2; j <= 14; j++) {
      const y = h - (tall * j) / 14;
      const px = x + sin(j * 0.7 + i) * 18;
      c.beginPath(); c.ellipse(px + (j % 2 ? 16 : -16), y, 19, 6, (j % 2 ? -1 : 1) * 0.6, 0, TAU); c.fill();
    }
  }
};
const hills = (seed, base, amp, color) => (c, w, h) => {
  c.fillStyle = color;
  c.beginPath(); c.moveTo(0, h);
  for (let x = 0; x <= w; x += 20) {
    const u = (x / w) * TAU;
    c.lineTo(x, h - base - amp * (0.5 * sin(u * 2 + seed) + 0.3 * sin(u * 5 + seed * 2) + 0.2 * sin(u * 9 + seed * 3)));
  }
  c.lineTo(w, h); c.fill();
};
const skyline = (seed, n, min, max, wall, win, density) => (c, w, h) => {
  for (let i = 0; i < n; i++) {
    const bw = (w / n) * (0.78 + hash(i, seed) * 0.6);
    const x = (i / n) * w;
    const bh = h * (min + hash(i, seed, 1) * (max - min));
    const g = c.createLinearGradient(0, h - bh, 0, h);
    g.addColorStop(0, wall[0]); g.addColorStop(1, wall[1]);
    c.fillStyle = g; c.fillRect(x, h - bh, bw, bh);
    if (hash(i, seed, 2) < 0.4) c.fillRect(x + bw * 0.4, h - bh - 34, 5, 34);
    if (hash(i, seed, 3) < 0.3) c.fillRect(x + bw * 0.2, h - bh - 16, bw * 0.5, 16);
    for (let a = 8; a < bw - 12; a += 17) {
      for (let b = 14; b < bh - 10; b += 23) {
        if (hash(a, b, seed * 100 + i) > density) continue;
        c.fillStyle = hsl(hash(a, b, i) < 0.75 ? win : win + 150, 85, 62, 0.35 + 0.5 * hash(b, a, i));
        c.fillRect(x + a, h - bh + b, 8, 11);
      }
    }
  }
};
const SIGNS = [['24시', 340], ['라멘', 24], ['노래방', 190], ['PC', 210], ['호텔', 300], ['약국', 130], ['맥주', 44], ['치킨', 12]];
const signs = (seed, n) => (c, w, h) => {
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const [text, hue] = SIGNS[Math.floor(hash(i, seed) * SIGNS.length)];
    const x = ((i + 0.3 + hash(i, seed, 1) * 0.4) / n) * w;
    const y = h * (0.3 + hash(i, seed, 2) * 0.4);
    const bw = 44;
    const bh = 36 * text.length + 20;
    c.shadowColor = hsl(hue, 100, 55); c.shadowBlur = 30;
    c.fillStyle = 'rgba(8,6,20,.85)'; c.strokeStyle = hsl(hue, 100, 64); c.lineWidth = 3.5;
    c.beginPath(); c.roundRect(x - bw / 2, y - bh / 2, bw, bh, 6); c.fill(); c.stroke();
    c.fillStyle = hsl(hue, 100, 80); c.font = '700 27px "Malgun Gothic", sans-serif';
    [...text].forEach((ch, k) => c.fillText(ch, x, y - bh / 2 + 28 + k * 36));
    c.shadowBlur = 0;
  }
};

const both = (...fns) => (c, w, h) => fns.forEach((f) => f(c, w, h));

/** 지역별 하늘(물) 색과 겹겹이 놓인 배경. par: 멀수록 작다, anchor: 땅에 붙는지 */
const SCENES = {
  vent: { sky: ['#01030b', '#030a1a', '#0a1020'], layers: () => [
    { img: tile(haze(3, 12, [215, 235, 16], 0.12)), par: 0.08 },
    { img: tile(chimneys(1, 7, ['#0c1830', '#060d1d', '#03070f'], false)), par: 0.22, anchor: true },
    { img: tile(chimneys(5, 5, ['#1b1a2c', '#0d0f1e', '#05060d'], true)), par: 0.48, anchor: true },
  ] },
  sea: { sky: ['#0a6fa6', '#05355f', '#031733'], layers: () => [
    { img: tile(haze(8, 14, [195, 210, 175], 0.12)), par: 0.08 },
    { img: tile(both(hills(2, 130, 80, '#06305a'), kelp(4, 16, 190, 20))), par: 0.25, anchor: true },
    { img: tile(both(hills(5, 60, 40, '#042444'), kelp(9, 22, 160, 17))), par: 0.52, anchor: true },
  ] },
  sewer: { sky: ['#07110f', '#0a1613', '#06100e'], layers: () => [
    { img: tile(sewerWall), par: 0.35, free: true },
  ] },
  alley: { sky: ['#0a0720', '#1b1038', '#3a1a4c'], layers: () => [
    { img: tile(both(stars(4, 120, 1.2), haze(6, 8, [285, 320, 250], 0.12))), par: 0.04 },
    { img: tile(skyline(3, 22, 0.3, 0.72, ['#1d1440', '#140d2c'], 265, 0.12)), par: 0.16, anchor: true },
    { img: tile(both(skyline(8, 11, 0.45, 0.95, ['#170f2e', '#0c0719'], 42, 0.2), signs(3, 7))), par: 0.42, anchor: true },
  ] },
  road: { sky: ['#1a1440', '#6b2a5c', '#e0704a'], layers: () => [
    { img: tile(both(stars(9, 60, 1), haze(2, 8, [330, 20, 280], 0.12))), par: 0.03 },
    { img: tile(hills(3, 210, 90, '#4a2358')), par: 0.1, anchor: true },
    { img: tile(skyline(5, 26, 0.18, 0.5, ['#3a1c50', '#28133c'], 38, 0.2)), par: 0.22, anchor: true },
    { img: tile(skyline(12, 14, 0.1, 0.34, ['#1d1032', '#130a22'], 46, 0.26)), par: 0.45, anchor: true },
  ] },
  city: { sky: ['#12050f', '#4a1020', '#c2431f'], layers: () => [
    { img: tile(haze(7, 16, [8, 24, 350], 0.16)), par: 0.05 },
    { img: tile(skyline(2, 34, 0.15, 0.46, ['#451522', '#2c0c18'], 26, 0.16)), par: 0.14, anchor: true },
    { img: tile(skyline(7, 22, 0.12, 0.4, ['#270b18', '#16060f'], 40, 0.22)), par: 0.32, anchor: true },
  ] },
  orbit: { sky: ['#000108', '#010617', '#03142e'], layers: () => [
    { img: tile(both(haze(4, 7, [230, 270, 200], 0.07), stars(1, 420, 1.3))), par: 0.03, free: true },
    { img: tile(stars(5, 60, 2.3)), par: 0.09, free: true },
  ] },
  solar: { sky: ['#030108', '#07030f', '#0b0410'], layers: () => [
    { img: tile(both(haze(9, 12, [25, 285, 340], 0.09), stars(2, 420, 1.2, 40))), par: 0.03, free: true },
    { img: tile(stars(6, 60, 2.2, 40)), par: 0.09, free: true },
  ] },
  cosmos: { sky: ['#02000c', '#080217', '#04010f'], layers: () => [
    { img: tile(both(haze(12, 20, [280, 215, 330, 180], 0.13), stars(3, 260, 1.1))), par: 0.03, free: true },
    { img: tile(farGalaxies), par: 0.08, free: true },
  ] },
};

function sewerWall(c, w, h) {
  const bh = 45;
  const bw = 100;
  for (let j = 0; j < h / bh; j++) {
    for (let i = 0; i < w / bw; i++) {
      c.fillStyle = hsl(160, 26, 5.5 + hash(i, j, 3) * 3.5);
      c.fillRect(i * bw + (j % 2 ? bw / 2 : 0) + 2, j * bh + 2, bw - 4, bh - 4);
    }
  }
  for (const [y, r, hue] of [[170, 26, 24], [225, 13, 170], [640, 34, 160]]) {
    const g = c.createLinearGradient(0, y - r, 0, y + r);
    g.addColorStop(0, hsl(hue, 34, 7)); g.addColorStop(0.3, hsl(hue, 36, 24)); g.addColorStop(1, hsl(hue, 40, 4));
    c.fillStyle = g; c.fillRect(0, y - r, w, r * 2);
    for (let i = 0; i < 6; i++) { c.fillStyle = hsl(hue, 34, 15); c.fillRect(i * 300 + 90, y - r - 5, 16, r * 2 + 10); }
  }
  for (let i = 0; i < 5; i++) {
    const x = (i + 0.5) * (w / 5);
    const g = c.createRadialGradient(x, 430, 0, x, 430, 190);
    g.addColorStop(0, 'hsl(48 90% 60% / .22)'); g.addColorStop(1, 'hsl(48 90% 50% / 0)');
    c.fillStyle = g; c.fillRect(x - 190, 240, 380, 380);
    c.fillStyle = 'hsl(48 100% 76%)'; c.beginPath(); c.roundRect(x - 13, 420, 26, 14, 5); c.fill();
  }
}

function farGalaxies(c, w, h) {
  for (let i = 0; i < 26; i++) {
    c.save();
    c.translate(hash(i, 1) * w, hash(i, 2) * h);
    c.rotate(hash(i, 3) * TAU);
    c.scale(1, 0.25 + hash(i, 4) * 0.5);
    const r = 8 + hash(i, 5) ** 2 * 44;
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    const hue = [45, 210, 320, 260][i % 4];
    g.addColorStop(0, hsl(hue, 100, 88, 0.85)); g.addColorStop(0.25, hsl(hue, 90, 62, 0.35)); g.addColorStop(1, hsl(hue, 90, 50, 0));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.restore();
  }
}

let scene = { id: null, layers: [] };
function sceneFor(id) {
  if (scene.id !== id) scene = { id, sky: SCENES[id].sky, layers: SCENES[id].layers() };
  return scene;
}

/** 겹겹이 놓인 먼 배경 */
export function drawBackdrop(c, g) {
  const { w, h } = g.view;
  const { sky, layers } = sceneFor(g.region.id);
  const groundY = h / 2 - g.cam.y * g.cam.zoom;
  const grad = c.createLinearGradient(0, 0, 0, h);
  sky.forEach((color, i) => grad.addColorStop(i / (sky.length - 1), color));
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  if (g.region.id === 'sea') seaLight(c, g, w, h);
  const s = Math.max(h / TILE_H, w / TILE_W / 1.4);
  const tw = TILE_W * s;
  const th = TILE_H * s;
  for (const layer of layers) {
    const x0 = -((((g.scroll.x * layer.par) % tw) + tw) % tw);
    let y = 0;
    if (layer.anchor) y = lerp(h * 0.86, groundY, layer.par) - th + 4;
    const rows = layer.free ? [-1, 0, 1] : [0];
    if (layer.free) y = -((((g.scroll.y * layer.par) % th) + th) % th);
    for (const row of rows) {
      const py = y + row * th;
      if (py > h || py + th < 0) continue;
      for (let x = x0; x < w; x += tw) c.drawImage(layer.img, x, py, tw + 1, th + 1);
    }
    // 땅이 화면 아래로 내려가면 배경과 땅 사이가 벌어지므로 배경의 맨 아랫줄을 늘여 메운다
    const gap = Math.min(groundY, h) - (y + th);
    if (layer.anchor && gap > 0) for (let x = x0; x < w; x += tw) c.drawImage(layer.img, 0, TILE_H - 3, TILE_W, 2, x, y + th - 2, tw + 1, gap + 4);
  }
}

function seaLight(c, g, w, h) {
  const up = clamp(-g.cam.y / g.region.height, 0, 1);
  const v = c.createLinearGradient(0, 0, 0, h);
  v.addColorStop(0, `rgba(120,225,255,${0.06 + up * 0.36})`); v.addColorStop(1, 'rgba(0,10,40,.35)');
  c.fillStyle = v; c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) {
    const x = ((i + 0.5) / 7) * w + sin(g.time * 0.25 + i * 1.7) * 70;
    const ww = 40 + 50 * hash(i, 4);
    const ray = c.createLinearGradient(0, 0, 0, h * 0.85);
    ray.addColorStop(0, `rgba(150,235,255,${(0.05 + 0.09 * up) * (0.6 + 0.4 * sin(g.time * 0.7 + i * 2))})`); ray.addColorStop(1, 'rgba(120,220,255,0)');
    c.fillStyle = ray;
    c.beginPath(); c.moveTo(x - ww * 0.4, 0); c.lineTo(x + ww * 0.4, 0); c.lineTo(x + ww * 1.6 - 130, h * 0.85); c.lineTo(x - ww * 1.6 - 130, h * 0.85); c.fill();
  }
  c.globalCompositeOperation = 'source-over';
}

/** 태양계 궤도선, 지구처럼 화면에 놓이는 큰 배경 */
export function drawEarth(c, g) {
  const { w, h } = g.view;
  const gy = h / 2 - g.cam.y * g.cam.zoom;
  const R = Math.max(w, h) * 1.9;
  const cx = w / 2;
  const cy = gy + R;
  const air = c.createRadialGradient(cx, cy, R * 0.985, cx, cy, R * 1.075);
  air.addColorStop(0, 'hsl(200 100% 70% / .75)'); air.addColorStop(0.18, 'hsl(208 100% 56% / .36)'); air.addColorStop(1, 'hsl(215 100% 50% / 0)');
  c.fillStyle = air; c.beginPath(); c.arc(cx, cy, R * 1.075, 0, TAU); c.fill();
  c.save();
  c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.clip();
  const sea = c.createLinearGradient(0, gy, 0, gy + 330);
  sea.addColorStop(0, '#2f8fd6'); sea.addColorStop(0.35, '#0d3f7a'); sea.addColorStop(1, '#041a38');
  c.fillStyle = sea; c.fillRect(0, gy - 5, w, h);
  const spin = g.scroll.x * 0.25 + g.time * 5;
  for (let i = 0; i < 16; i++) {
    const span = w * 1.8;
    const x = ((((hash(i, 21) * span - spin) % span) + span) % span) - w * 0.4;
    const y = gy + (x - cx) ** 2 / (2 * R) + 26 + hash(i, 22) * 160;
    c.fillStyle = i % 2 ? 'hsl(128 38% 27% / .85)' : 'hsl(92 34% 32% / .85)';
    c.beginPath(); c.ellipse(x, y, 90 + hash(i, 23) * 170, 14 + hash(i, 24) * 30, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)';
    c.beginPath(); c.ellipse(x + 140, y - 12, 120 + hash(i, 25) * 120, 5 + hash(i, 26) * 9, 0.04, 0, TAU); c.fill();
    c.fillStyle = 'hsl(46 100% 74% / .85)';
    for (let j = 0; j < 7; j++) c.fillRect(x + (hash(i, j, 27) - 0.5) * 190, y + (hash(i, j, 28) - 0.5) * 26, 2.4, 2.4);
  }
  c.restore();
}

/** 화면에 보이는 크기가 알맞은 돌만 그린다. 내가 커질수록 작던 돌은 사라지고 큰 돌이 보인다 */
export function drawGround(c, g) {
  const { w, h } = g.view;
  const { cam } = g;
  const gy = h / 2 - cam.y * cam.zoom;
  if (gy > h + 60) return;
  const id = g.region.id;
  const LOOK = {
    vent: ['#1a1420', '#07060c', 14, 26], sea: ['#7d7458', '#1c3340', 42, 38], alley: ['#231a3a', '#0c0818', 262, 16], road: ['#2a2036', '#120c1c', 280, 14], city: ['#2b1220', '#12060e', 340, 16],
  }[id];
  const [top, bottom, hue, light] = LOOK;
  const paved = id === 'alley' || id === 'road' || id === 'city';
  if (!paved) {
    for (let k = 3; k < 13; k++) {
      const s = 2 ** k;
      const px = s * cam.zoom;
      if (px < 5 || px > 130) continue;
      const fade = clamp((px - 5) / 10, 0, 1) * clamp((130 - px) / 40, 0, 1);
      const gap = s * 2.1;
      const from = Math.floor((cam.x - w / 2 / cam.zoom) / gap) - 1;
      const to = Math.ceil((cam.x + w / 2 / cam.zoom) / gap) + 1;
      c.globalAlpha = fade;
      for (let i = from; i <= to; i++) {
        if (hash(i, k, 31) < 0.35) continue;
        const x = ((i + hash(i, k, 32)) * gap - cam.x) * cam.zoom + w / 2;
        const rw = px * (0.45 + hash(i, k, 33) * 0.7);
        const rh = px * (0.25 + hash(i, k, 34) * 0.5);
        const gr = c.createLinearGradient(0, gy - rh, 0, gy + 4);
        gr.addColorStop(0, hsl(hue, 34, light + hash(i, k, 35) * 8)); gr.addColorStop(1, bottom);
        c.fillStyle = gr;
        c.beginPath(); c.ellipse(x, gy + 3, rw, rh, 0, Math.PI, TAU); c.fill();
      }
    }
    c.globalAlpha = 1;
  }
  const g2 = c.createLinearGradient(0, gy, 0, gy + 150);
  g2.addColorStop(0, top); g2.addColorStop(1, bottom);
  c.fillStyle = g2;
  c.fillRect(0, gy, w, Math.max(0, h - gy) + 2);
  if (!paved) return;
  c.fillStyle = hsl(hue, 60, 62, 0.5);
  c.fillRect(0, gy, w, 2);
  const s = 2 ** Math.round(Math.log2(120 / cam.zoom));
  c.fillStyle = id === 'road' ? 'hsl(46 90% 62% / .7)' : hsl(hue, 40, 60, 0.28);
  for (let i = Math.floor((cam.x - w / 2 / cam.zoom) / s) - 1; i < (cam.x + w / 2 / cam.zoom) / s + 1; i++) {
    const x = (i * s - cam.x) * cam.zoom + w / 2;
    c.fillRect(x, gy + 34, s * cam.zoom * 0.55, 5);
  }
}

/** 하수구 벽돌 무늬 */
let brick = null;
export function brickPattern(c) {
  if (brick) return brick;
  const t = document.createElement('canvas');
  t.width = 200;
  t.height = 100;
  const b = t.getContext('2d');
  b.fillStyle = '#081512'; b.fillRect(0, 0, 200, 100);
  for (const [x, y, i] of [[0, 0, 1], [100, 0, 2], [-50, 50, 3], [50, 50, 4], [150, 50, 3]]) {
    const g = b.createLinearGradient(0, y, 0, y + 50);
    g.addColorStop(0, hsl(158, 28, 24 + i * 2)); g.addColorStop(1, hsl(162, 32, 13 + i));
    b.fillStyle = g; b.fillRect(x + 3, y + 3, 94, 44);
  }
  brick = c.createPattern(t, 'repeat');
  return brick;
}
