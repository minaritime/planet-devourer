/** 진화 30단계 도감: 오린 원화가 칸마다 제자리에서 헤엄친다 */
import { buildMesh, deform } from './rig.js';
import { createPainter } from './gl.js';
import { STAGE_COUNT, loadFinal, loadStage } from './stageArt.js';

const params = new URLSearchParams(location.search);
const PICK = (params.get('pick') ?? '').split(',').map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= STAGE_COUNT + 1);
const FIXED_OPEN = params.has('open') ? Number(params.get('open')) : null;
const COLS = PICK.length ? Math.min(3, PICK.length) : 8;
const ROWS = PICK.length ? Math.ceil(PICK.length / COLS) : 4;
const JAW_BEAT = 1.1;       // 입을 여닫는 빠르기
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
  const models = stages.map(({ rig, image }) => ({ rig, ...painter.model(buildMesh(rig, 0.6), painter.texture(image)) }));
  let view = { w: 1778, h: VIEW_H };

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

  function render(time) {
    const cell = layout(view);
    drawCells(cell);
    painter.begin(view);
    models.forEach((model, i) => {
      const { rig } = model;
      const c = cell(i);
      const scale = Math.min((c.w * FILL) / rig.w, ((c.h - LABEL_H) * 0.8) / rig.h);
      const open = FIXED_OPEN ?? Math.max(-0.2, Math.sin(time * JAW_BEAT + i * 0.7));
      const pose = { phase: time * 3.2 + i, swim: 0.6, open, pitchAt: () => 0, faceAt: () => 1 };
      deform(rig, model.mesh, pose);
      const pivotX = rig.w * (1 - rig.pivot);
      const pivotY = rig.spine.reduce((best, k) => (Math.abs(k[0] - pivotX) < Math.abs(best[0] - pivotX) ? k : best))[1];
      const x = c.x + c.w / 2 + (pivotX - rig.w / 2) * scale;
      const y = c.y + (c.h - LABEL_H) / 2 + (pivotY - rig.h / 2) * scale;
      painter.draw(model, { x, y, scale, water: WATER });
    });
  }

  const frame = (now) => {
    render(now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  if (params.has('test')) window.__stages = { render };
}

try {
  const numbers = PICK.length ? PICK : Array.from({ length: STAGE_COUNT + 1 }, (_, i) => i + 1);
  start(await Promise.all(numbers.map((n) => (n > STAGE_COUNT ? loadFinal() : loadStage(n)))), numbers);
} catch (error) {
  $('error').textContent = error.message;
  $('error').hidden = false;
}
