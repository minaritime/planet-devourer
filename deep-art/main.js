import { buildMesh, deform } from './rig.js';
import { createPainter } from './gl.js';
import { BUILD, createFish, isBiting, poseOf, startLunge, stepFish } from './fish.js';
import { drawBack, drawFront } from './backdrop.js';
import { STAGE_COUNT, loadStage } from './stageArt.js';

const VIEW_H = 1000;
const WORLD_H = 1500;
const PREY_COUNT = 9;
const BITE_REACH = { lunge: 105, swim: 60 };
const IDLE_AFTER = 5;
const KAIJU_SCALE = 0.44;
const STAGE_LENGTH = 760;     // ?stage=N 으로 단계 원화를 쓸 때 화면에서의 몸길이
const GIANT_FROM = 16;        // 이 단계부터 묵직하게 움직인다
const WATER = [0.085, 0.165, 0.185];
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const $ = (id) => document.getElementById(id);

const loadImage = (src) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error(`그림을 불러오지 못했습니다: ${src}`));
  image.src = src;
});

/** 투명한 곳의 색까지 그대로 읽어야 가장자리가 밝게 번지지 않는다 */
async function loadArt(src) {
  const response = await fetch(src);
  if (!response.ok) throw new Error(`그림을 불러오지 못했습니다: ${src}`);
  return createImageBitmap(await response.blob(), { premultiplyAlpha: 'none' });
}

async function loadCreature(name) {
  const [response, image] = await Promise.all([fetch(`assets/${name}.json`), loadArt(`assets/${name}.webp`)]);
  if (!response.ok) throw new Error(`뼈대 정보를 불러오지 못했습니다: ${name}`);
  return { rig: await response.json(), image };
}

function start(kaiju, prey, images, stage) {
  const layers = { back: $('back'), fish: $('fish'), front: $('front') };
  const back = layers.back.getContext('2d');
  const front = layers.front.getContext('2d');
  const painter = createPainter(layers.fish);
  const kaijuArt = painter.texture(kaiju.image);
  const model = ({ rig }, texture, detail) => ({ rig, ...painter.model(buildMesh(rig, detail), texture) });
  const models = { hero: model(kaiju, kaijuArt, 1), shade: model(kaiju, kaijuArt, 0.5), prey: model(prey, painter.texture(prey.image), 0.45) };
  let view = { w: 1778, h: VIEW_H };
  let world = { w: 2345, h: WORLD_H };

  const resize = () => {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    for (const layer of Object.values(layers)) {
      layer.width = Math.round(innerWidth * ratio);
      layer.height = Math.round(innerHeight * ratio);
    }
    view = { w: (VIEW_H * innerWidth) / innerHeight, h: VIEW_H };
    const h = Math.max(WORLD_H, (view.w * 1.15 * images.sea.height) / images.sea.width);
    world = { w: (h * images.sea.width) / images.sea.height, h };
    for (const c of [back, front]) c.setTransform(layers.back.height / VIEW_H, 0, 0, layers.back.height / VIEW_H, 0, 0);
  };
  resize();
  addEventListener('resize', resize);

  const newPrey = (x = rand(0, world.w)) => createFish({
    x, y: rand(200, world.h - 330), scale: rand(0.16, 0.3), speed: rand(110, 170), goal: null, side: Math.random() < 0.5 ? 1 : -1,
  });
  const newShade = (i) => createFish({ x: rand(0, world.w), y: rand(250, 700), scale: 0.17 + i * 0.05, speed: 60, goal: null, build: BUILD.giant });
  const state = {
    time: 0, cam: { x: 0, y: 0 }, bits: [], pointer: null, seen: -99, mouth: { x: 0, y: 0 }, paused: false,
    hero: createFish({
      x: world.w / 2, y: world.h * 0.47, speed: 400,
      scale: stage ? STAGE_LENGTH / kaiju.rig.w : KAIJU_SCALE,
      build: !stage || stage >= GIANT_FROM ? BUILD.giant : BUILD.small,
    }),
    prey: Array.from({ length: PREY_COUNT }, () => newPrey()), shades: [0, 1].map(newShade),
  };

  addEventListener('pointermove', (e) => { state.pointer = { x: e.clientX, y: e.clientY }; state.seen = state.time; });
  addEventListener('pointerdown', (e) => {
    state.pointer = { x: e.clientX, y: e.clientY };
    state.seen = state.time;
    state.hero = startLunge(state.hero);
  });

  const wander = (fish) => (fish.goal && Math.hypot(fish.goal.x - fish.x, fish.goal.y - fish.y) > 70 ? fish.goal
    : { x: rand(150, world.w - 150), y: rand(180, world.h - 340) });
  const nearest = () => state.prey.reduce((best, p) => {
    const d = Math.hypot(p.x - state.mouth.x, p.y - state.mouth.y);
    return d < best.d ? { p, d } : best;
  }, { p: null, d: Infinity });

  function moveHero(dt) {
    const { p, d } = nearest();
    const ahead = p && (p.x - state.hero.x) * state.hero.side > 0;
    const idle = !state.pointer || state.time - state.seen > IDLE_AFTER;
    const unit = VIEW_H / innerHeight;
    const target = !idle ? { x: state.pointer.x * unit + state.cam.x, y: state.pointer.y * unit + state.cam.y } : p ?? state.hero;
    if (idle && ahead && d < 250) state.hero = startLunge(state.hero);
    const moved = stepFish(state.hero, target, ahead ? clamp(1.5 - d / 210, 0, 1) : 0, state.time, dt);
    state.hero = { ...moved, x: clamp(moved.x, 60, world.w - 60), y: clamp(moved.y, 170, world.h - 260) };
  }

  function movePrey(dt) {
    state.prey = state.prey.map((fish) => {
      const dx = fish.x - state.mouth.x;
      const dy = fish.y - state.mouth.y;
      const near = Math.hypot(dx, dy);
      const scared = near < 270;
      const goal = scared ? null : wander(fish);
      const target = scared ? { x: clamp(fish.x + (dx / near) * 300, 40, world.w - 40), y: clamp(fish.y + (dy / near) * 300, 120, world.h - 250) } : goal;
      return { ...stepFish({ ...fish, speed: fish.speed * (scared ? 1.9 : 1) }, target, 0, state.time, dt), speed: fish.speed, goal };
    });
    state.shades = state.shades.map((fish) => {
      const goal = wander(fish);
      return { ...stepFish(fish, goal, 0, state.time, dt), goal };
    });
  }

  function eat() {
    const { p, d } = nearest();
    const reach = isBiting(state.hero) ? BITE_REACH.lunge : BITE_REACH.swim;
    if (!p || d > reach || state.hero.gulp > 0) return;
    const scraps = Array.from({ length: 14 }, () => ({ x: p.x, y: p.y, vx: rand(-90, 90) + state.hero.vx * 0.3, vy: rand(-80, 60), r: rand(1.5, 5), life: rand(0.7, 1.6), spin: rand(0, 6) }));
    state.bits = [...state.bits, ...scraps];
    state.hero = { ...state.hero, gulp: 0.28 };
    state.prey = state.prey.map((k) => (k === p ? newPrey(state.hero.x > world.w / 2 ? -80 : world.w + 80) : k));
  }

  function update(dt) {
    state.time += dt;
    moveHero(dt);
    movePrey(dt);
    eat();
    state.bits = state.bits.filter((b) => b.life > 0).map((b) => ({ ...b, x: b.x + b.vx * dt, y: b.y + b.vy * dt, vx: b.vx * (1 - 2 * dt), vy: b.vy * (1 - 2 * dt) + 12 * dt, life: b.life - dt }));
    const ease = 1 - Math.exp(-2.4 * dt);
    const goX = clamp(state.hero.x + state.hero.vx * 0.35 - view.w / 2, 0, world.w - view.w);
    const goY = clamp(state.hero.y - view.h / 2, 0, world.h - view.h);
    state.cam = { x: state.cam.x + (goX - state.cam.x) * ease, y: state.cam.y + (goY - state.cam.y) * ease };
  }

  const paint = (model, fish, look, parallax = 1) => {
    const tip = deform(model.rig, model.mesh, poseOf(fish));
    painter.draw(model, { x: fish.x - state.cam.x * parallax, y: fish.y - state.cam.y * parallax, scale: fish.scale, water: WATER, ...look });
    return { x: fish.x + tip[0] * fish.scale, y: fish.y + tip[1] * fish.scale };
  };

  function render() {
    drawBack(back, images, world, state.cam, view, state.time);
    painter.begin(view);
    for (const fish of state.shades) paint(models.shade, fish, { fog: 0.86, light: 0.8, alpha: 0.75 }, 0.75);
    for (const fish of state.prey) paint(models.prey, fish, { fog: 0.15, light: 0.95 });
    state.mouth = paint(models.hero, state.hero, { light: 1 });
    front.clearRect(0, 0, view.w, view.h);
    for (const b of state.bits) {
      front.fillStyle = `rgba(168,186,188,${Math.min(1, b.life) * 0.85})`;
      front.beginPath();
      front.ellipse(b.x - state.cam.x, b.y - state.cam.y, b.r, b.r * 0.55, b.spin + b.life, 0, Math.PI * 2);
      front.fill();
    }
    drawFront(front, images, world, state.cam, view, state.time);
  }

  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    if (!state.paused) { update(dt); render(); }
    requestAnimationFrame(frame);
  };
  state.cam = { x: clamp(state.hero.x - view.w / 2, 0, world.w - view.w), y: clamp(state.hero.y - view.h / 2, 0, world.h - view.h) };
  render();
  requestAnimationFrame(frame);
  if (new URLSearchParams(location.search).has('test')) window.__art = { state, update, render };
}

try {
  const asked = Number(new URLSearchParams(location.search).get('stage'));
  const stage = Number.isInteger(asked) && asked >= 1 && asked <= STAGE_COUNT ? asked : 0;
  const hero = stage ? loadStage(stage) : loadCreature('kaiju');
  const [kaiju, prey, sea, rocks] = await Promise.all([hero, loadCreature('prey'), loadImage('assets/sea.webp'), loadImage('assets/rocks.webp')]);
  start(kaiju, prey, { sea, rocks }, stage);
} catch (error) {
  console.error(error);
  $('error').textContent = error.message;
  $('error').hidden = false;
}
