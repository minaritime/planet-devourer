/** 한 장면 그리기: 뒤 배경(2D) → 생물(WebGL, 원화를 휜다) → 앞 화면(2D, 어둠과 빛) */
import { GROUND_STEPS, createPainter } from '../deep-art/gl.js';
import { buildMesh, deform } from '../deep-art/rig.js';
import { poseOf } from '../deep-art/fish.js';
import { SHIP, WORLD } from './data.js';
import { floorAt, shownDepth } from './world.js';
import { drawScenery, screenOf, waterColor } from './scenery.js';
import { drawBits, drawDarkness, drawFlash, drawInk, drawRipples, drawRoars, drawWeapons, drawWounds } from './overlay.js';
import { shipPose } from './ship.js';
import { GIANT_LOOK, createBackdrop, stepBackdrop } from './backdrop.js';
import { dangerOf, drawDanger } from './danger.js';
import { createDecor } from './decor.js';

export const VIEW_H = 1000;
const DETAIL = { other: 0.45, hero: 1 };
const BIG_FOG = 0.28;          // 나보다 훨씬 큰 것은 물에 흐리게
const LIGHT = { body: 1.6, glowing: 1.3, lure: 0.9, torch: 7, rsub: 28, search: 90, sub: 60 };

/** 빛이 없는 곳의 생물도 약하게 비치는 테두리 */
const bodyPoints = (mesh) => mesh.points.flatMap((p, i) => (
  (p.part === 'lower' || p.part === 'upper') && Math.abs(p.y - p.mid) < p.half * 0.55 ? [i] : []));

export function createRenderer(layers, arts, flats, decorArts) {
  const back = layers.back.getContext('2d');
  const front = layers.front.getContext('2d');
  const shade = document.createElement('canvas');
  const painter = createPainter(layers.fish);
  const decor = createDecor(decorArts);
  const textures = new Map([...arts].map(([key, art]) => [key, painter.texture(art.image)]));
  const cache = new Map();
  const modelOf = (key, detail) => {
    const id = `${key}:${detail}`;
    if (!cache.has(id)) {
      const { rig } = arts.get(key);
      const mesh = buildMesh(rig, detail);
      cache.set(id, { rig, ...painter.model({ ...mesh, bodyIndex: bodyPoints(mesh), rigW: rig.w }, textures.get(key)) });
    }
    return cache.get(id);
  };
  // 처음 보일 때 짓느라 끊기지 않게 모든 모양을 미리 지어 둔다(진화 그림은 주인공용, 나머지는 먹이용)
  for (const key of arts.keys()) modelOf(key, typeof key === 'number' ? DETAIL.hero : DETAIL.other);
  let view = { w: 1778, h: VIEW_H };
  let last = null;
  let shift = { x: 0, y: 0 };
  let backdrop = createBackdrop();

  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    for (const layer of Object.values(layers)) {
      layer.width = Math.round(innerWidth * ratio);
      layer.height = Math.round(innerHeight * ratio);
    }
    view = { w: (VIEW_H * innerWidth) / innerHeight, h: VIEW_H };
    for (const c of [back, front]) c.setTransform(layers.back.height / VIEW_H, 0, 0, layers.back.height / VIEW_H, 0, 0);
  }

  const visible = (cam, fish) => Math.abs(fish.x - cam.x) < cam.w / 2 + fish.size && Math.abs(fish.y - cam.y) < cam.h / 2 + fish.size;

  /** 한 마리를 휘어 그리고 입 끝 자리(m)를 돌려준다 */
  function paint(model, fish, cam, toScreen, look) {
    const tip = deform(model.rig, model.mesh, poseOf(fish));
    const k = fish.size / model.rig.w;
    const [x, y] = toScreen(fish.x, fish.y);
    const water = waterColor(shownDepth(Math.max(0, fish.y))).map((v) => v / 255);
    painter.draw(model, { x, y, scale: k * cam.ppm, water, ...look });
    return { at: [x, y], scale: k * cam.ppm, mouth: { x: fish.x + tip[0] * k, y: fish.y + tip[1] * k } };
  }

  /** 화면 가로 칸마다 바닥 높이(화면 높이 비) */
  const groundLine = (cam, toScreen) => Float32Array.from({ length: GROUND_STEPS }, (_, k) => {
    const x = cam.x + (((k + 0.5) / GROUND_STEPS) - 0.5) * cam.w;
    return toScreen(x, floorAt(Math.min(WORLD.w, Math.max(0, x))))[1] / view.h;
  });

  /** 멀리 지나가는 배경 거인(화면 단위, 물빛에 흐리게). 바닥 너머에 있으니 바닥 선 아래는 가려진다 */
  function paintGiant(giant, cam, toScreen) {
    const model = modelOf(giant.art, DETAIL.other);
    deform(model.rig, model.mesh, poseOf(giant));
    const water = waterColor(shownDepth(Math.max(0, cam.y))).map((v) => v / 255);
    painter.ground(groundLine(cam, toScreen));
    painter.draw(model, { x: giant.x + view.w / 2, y: giant.y + view.h / 2, scale: giant.size / model.rig.w, water, ...GIANT_LOOK });
    painter.ground(null);
  }

  function lightsOf(state, toScreen, ppm, heroMouth) {
    const { player, creatures, humans, ship } = state;
    const light = (x, y, r, a = 1) => { const [sx, sy] = toScreen(x, y); return { x: sx, y: sy, r: r * ppm, a }; };
    const list = [light(player.x, player.y, player.size * (LIGHT.body + player.ab.glow), 1)];
    if (player.ab.lure) list.push(light(heroMouth.x + player.side * player.size * 0.25, heroMouth.y - player.size * 0.15, player.size * LIGHT.lure * player.ab.lure, 0.9));
    for (const c of creatures) if (c.type.glow && visible(state.cam, c)) list.push(light(c.x, c.y, c.size * LIGHT.glowing, 0.75));
    for (const u of humans.units) {
      if (u.sink >= 0 || !(u.def.light || u.kind === 'submarine')) continue;
      const [x, y] = toScreen(u.x, u.def.surface ? 0 : u.y);
      if (u.kind === 'search') list.push({ cone: true, x, y, angle: Math.atan2(player.y - u.y, player.x - u.x), len: LIGHT.search * ppm, spread: 0.22, a: 0.85 });
      else list.push({ cone: true, x, y, angle: u.dir > 0 ? 0.25 : Math.PI - 0.25, len: (LIGHT[u.kind === 'diver' ? 'torch' : u.kind === 'rsub' ? 'rsub' : 'sub']) * ppm, spread: 0.35, a: 0.8 });
    }
    for (const b of humans.blasts) list.push(light(b.x, b.y, b.r * 1.6, b.life));
    if (ship.boss) list.push(light(ship.boss.x, ship.boss.y, ship.boss.size * 0.9, 0.5));
    const { wall } = shipPose();
    if (ship.wall <= 0) list.push(light(wall.x, wall.y, SHIP.height * 0.5, 0.35));
    else if (player.ab.breaker) list.push(light(wall.x, wall.y, SHIP.height * 0.7, 0.25 + 0.2 * Math.sin(state.time * 2.2)));
    return list;
  }

  /** 한 장면. 생물들의 입 끝(m)을 돌려준다: { mouths(id → 자리), mouth(나), bossMouth } */
  function draw(state) {
    const { cam, player, creatures, ship, time } = state;
    const toScreen = screenOf(cam, view);
    if (last) shift = { x: shift.x + (cam.x - last.x) * cam.ppm, y: shift.y + (cam.y - last.y) * cam.ppm };
    last = { x: cam.x, y: cam.y };
    back.clearRect(0, 0, view.w, view.h);
    drawScenery(back, { cam, view, time, ship, humans: state.humans, shift, flats, decor });
    painter.begin(view);
    backdrop = stepBackdrop(backdrop, { time, stage: player.stage, shift, view });
    if (backdrop.giant) paintGiant(backdrop.giant, cam, toScreen);
    const mouths = new Map();
    const shown = creatures.filter((c) => visible(cam, c)).sort((a, b) => b.size - a.size);
    for (const c of shown) {
      const fog = c.size > player.size * 4 ? BIG_FOG : 0.06;
      mouths.set(c.id, paint(modelOf(c.type.art, DETAIL.other), c, cam, toScreen, { fog, light: c.freeze > 0 ? 0.75 : 1 }).mouth);
    }
    const bossMouth = ship.boss && visible(cam, ship.boss)
      ? paint(modelOf(SHIP.boss.art, DETAIL.other), ship.boss, cam, toScreen, { light: 1 + ship.boss.flash }).mouth : null;
    const heroModel = modelOf(player.art, DETAIL.hero);
    const hero = paint(heroModel, player, cam, toScreen, { light: 1 + (player.safe > 0 ? 0.25 : 0) });
    front.clearRect(0, 0, view.w, view.h);
    drawBits(front, state.bits, toScreen, cam.ppm);
    drawWeapons(front, state.humans, toScreen, cam.ppm);
    drawWounds(front, player, heroModel.mesh, hero.at, hero.scale);
    drawInk(front, state.inks, toScreen, cam.ppm);
    drawDarkness(front, shade, { cam, view, lights: lightsOf(state, toScreen, cam.ppm, hero.mouth) });
    if (player.ab.lateral) drawRipples(front, shown, player, toScreen, cam.ppm, time);
    drawRoars(front, state.roars, toScreen, cam.ppm);
    drawDanger(front, view, dangerOf(state, mouths), time);
    drawFlash(front, view, 'rgba(120,20,20,A)', state.hurtFlash * 0.35);
    drawFlash(front, view, 'rgba(225,235,230,A)', state.evolveFlash * 0.6);
    return { mouths, mouth: hero.mouth, bossMouth };
  }

  /** 화면 점(CSS 픽셀)을 바다 자리(m)로 */
  const toWorld = (cam, px, py) => {
    const unit = VIEW_H / innerHeight;
    return { x: cam.x + (px * unit - view.w / 2) / cam.ppm, y: cam.y + (py * unit - view.h / 2) / cam.ppm };
  };

  resize();
  return { resize, draw, toWorld, view: () => view };
}
