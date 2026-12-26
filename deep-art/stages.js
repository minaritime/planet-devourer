/** 진화 30단계 도감: 오린 원화가 칸마다 제자리에서 헤엄친다 */
import { buildMesh, deform } from './rig.js';
import { createPainter } from './gl.js';
import { BUILD, createFish, poseOf, startLunge, stepFish } from './fish.js';
import { STAGE_COUNT, loadFinal, loadStage } from './stageArt.js';

const params = new URLSearchParams(location.search);
const PICK = (params.get('pick') ?? '').split(',').map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= STAGE_COUNT + 1);
const FIXED_OPEN = params.has('open') ? Number(params.get('open')) : null;
const COLS = PICK.length ? Math.min(3, PICK.length) : 8;
const ROWS = PICK.length ? Math.ceil(PICK.length / COLS) : 4;
const ROAM = { x: 520, y: 160, every: [1.6, 4.2], lunge: 0.22 };  // 칸마다 보이지 않는 바다에서 돌아다니는 범위와 덮치기 확률
const GIANT_FROM = 16;
const VIEW_H = 1000;
const FILL = 0.84;            // 칸 너비 중 그림이 차지하는 몫
const LABEL_H = 34;
const WATER = [0.085, 0.165, 0.185];
const $ = (id) => document.getElementById(id);

function layout(view) {
  const cw = view.w / COLS;
  const ch = view.h / ROWS;
  return (i) => ({ x: (i % COLS) * cw, y: Math.floor(i / COLS) * ch, w: cw, h: ch });
}

function start(stages, numbers) {
  const layers = { back: $('back'), fish: $('fish'), front: $('front') };
  const back = layers.back.getContext('2d');
  const front = layers.front.getContext('2d');
  const painter = createPainter(layers.fish);
  const models = stages.map(({ rig, image }) => ({ rig, ...painter.model(buildMesh(rig, 1), painter.texture(image)) }));
  let view = { w: 1778, h: VIEW_H };
  const rand = (a, b) => a + Math.random() * (b - a);
  const roam = () => ({ x: rand(-ROAM.x, ROAM.x), y: rand(-ROAM.y, ROAM.y), at: rand(...ROAM.every) });
  let fishes = numbers.map((n, i) => ({
    fish: createFish({ speed: 320, phase: i * 1.7, build: n >= GIANT_FROM ? BUILD.giant : BUILD.small }),
    goal: roam(),
  }));
  let clock = 0;

  /** 칸의 물고기를 정해진 곳으로 헤엄치게 하고, 가끔 새 곳을 고르거나 덮친다 */
  function swimAll(dt) {
    clock += dt;
    fishes = fishes.map(({ fish, goal }) => {
      const due = goal.at <= 0;
      const next = due ? roam() : { ...goal, at: goal.at - dt };
      const ready = due && Math.random() < ROAM.lunge ? startLunge(fish) : fish;
      return { fish: stepFish(ready, next, 0, clock, dt), goal: next };
    });
  }

  const resize = () => {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    for (const layer of Object.values(layers)) {
      layer.width = Math.round(innerWidth * ratio);
      layer.height = Math.round(innerHeight * ratio);
    }
    view = { w: (VIEW_H * innerWidth) / innerHeight, h: VIEW_H };
    for (const c of [back, front]) c.setTransform(layers.back.height / VIEW_H, 0, 0, layers.back.height / VIEW_H, 0, 0);
  };
  resize();
  addEventListener('resize', resize);

  function drawCells(cell) {
    const sky = back.createLinearGradient(0, 0, 0, view.h);
    sky.addColorStop(0, '#17303a');
    sky.addColorStop(1, '#081014');
    back.fillStyle = sky;
    back.fillRect(0, 0, view.w, view.h);
    back.strokeStyle = 'rgba(160,190,200,.12)';
    back.lineWidth = 1;
    front.clearRect(0, 0, view.w, view.h);
    front.font = "600 20px 'Malgun Gothic', sans-serif";
    front.textAlign = 'center';
    front.fillStyle = 'rgba(214,222,220,.85)';
    for (let i = 0; i < models.length; i++) {
      const c = cell(i);
      back.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
      front.fillText(numbers[i] <= STAGE_COUNT ? `${numbers[i]}단계` : '최종', c.x + c.w / 2, c.y + c.h - 12);
    }
  }

  function render() {
    const cell = layout(view);
    drawCells(cell);
    painter.begin(view);
    models.forEach((model, i) => {
      const { rig } = model;
      const c = cell(i);
      const scale = Math.min((c.w * FILL) / rig.w, ((c.h - LABEL_H) * 0.8) / rig.h);
      const { fish } = fishes[i];
      const pose = { ...poseOf(fish), ...(FIXED_OPEN === null ? {} : { open: FIXED_OPEN }) };
      deform(rig, model.mesh, pose);
      const pivotX = rig.w * (1 - rig.pivot);
      const pivotY = rig.spine.reduce((best, k) => (Math.abs(k[0] - pivotX) < Math.abs(best[0] - pivotX) ? k : best))[1];
      const x = c.x + c.w / 2 + (pivotX - rig.w / 2) * scale * fish.face;
      const y = c.y + (c.h - LABEL_H) / 2 + (pivotY - rig.h / 2) * scale;
      painter.draw(model, { x, y, scale, water: WATER });
    });
  }

  let last = performance.now();
  const frame = (now) => {
    if (FIXED_OPEN === null) swimAll(Math.min(0.04, (now - last) / 1000));
    last = now;
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  if (params.has('test')) window.__stages = { render, swimAll, fishes: () => fishes };
}

try {
  const numbers = PICK.length ? PICK : Array.from({ length: STAGE_COUNT + 1 }, (_, i) => i + 1);
  start(await Promise.all(numbers.map((n) => (n > STAGE_COUNT ? loadFinal() : loadStage(n)))), numbers);
} catch (error) {
  $('error').textContent = error.message;
  $('error').hidden = false;
}
