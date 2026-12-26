/** 진화 30단계 도감: 오린 원화가 칸마다 제자리에서 헤엄친다 */
import { buildMesh, deform } from './rig.js';
import { createPainter } from './gl.js';
import { STAGE_COUNT, loadStage } from './stageArt.js';

const COLS = 6;
const ROWS = 5;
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

function start(stages) {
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
    for (let i = 0; i < STAGE_COUNT; i++) {
      const c = cell(i);
      back.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
      front.fillText(`${i + 1}단계`, c.x + c.w / 2, c.y + c.h - 12);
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
      const pose = { phase: time * 3.2 + i, swim: 0.6, open: 0, pitchAt: () => 0, faceAt: () => 1 };
      deform(rig, model.mesh, pose);
      const pivotX = rig.w * (1 - rig.pivot);
      const pivotY = rig.spine[Math.round(rig.pivot * (rig.spine.length - 1))][1];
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
  if (new URLSearchParams(location.search).has('test')) window.__stages = { render };
}

try {
  start(await Promise.all(Array.from({ length: STAGE_COUNT }, (_, i) => loadStage(i + 1))));
} catch (error) {
  $('error').textContent = error.message;
  $('error').hidden = false;
}
