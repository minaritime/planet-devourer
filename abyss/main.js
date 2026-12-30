/** 심연 모드: 미생물에서 시작해 먹고 진화하며 해구의 침몰선까지 */
import { isBiting, startLunge } from '../deep-art/fish.js';
import { STAGE_COUNT, loadFinal, loadStage } from '../deep-art/stageArt.js';
import { FINAL_STAGE, STAGES, VIEW_BL } from './data.js';
import { clamp, darkness, shownDepth, startX } from './world.js';
import { backOff, findKiller, findMeal, freezeNear, isPasser, nextPassAt, sendPasser, stepCreatures, stunHit, tendPopulation } from './creatures.js';
import { INK, ROAR, becomeStage, bitten, canEvolve, createPlayer, fed, hurt, stepPlayer } from './player.js';
import { biteHumans, createHumans, stepHumans } from './humans.js';
import { createShip, stepShip } from './ship.js';
import { VIEW_H, createRenderer } from './render.js';
import { createHud } from './hud.js';
import { clearSave, loadSave, writeSave } from './save.js';
import { loadAbyssArt } from './art.js';

const SAVE_EVERY = 5;
const CAMERA = { follow: 2.6, zoom: 1.5, look: 0.14, sky: 0.22 };   // look: 바라보는 쪽으로 화면 크기의 이만큼 앞서 본다
const KEY_AIM = 3;               // 방향 키로 갈 때 몸길이 이만큼 앞을 노린다
const MOVE_KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const HARM_KEPT_AFTER_DEATH = 0.5;
const rand = (a, b) => a + Math.random() * (b - a);
const $ = (id) => document.getElementById(id);
const testing = new URLSearchParams(location.search).has('test');

/** 내 진화 원화(단계 번호)와 바다 생물 원화(이름)를 한 표로, 사람과 배 그림은 따로 */
async function loadArts() {
  const [stages, final, abyss] = await Promise.all([
    Promise.all(Array.from({ length: STAGE_COUNT }, (_, i) => loadStage(i + 1))), loadFinal(), loadAbyssArt(testing && new URLSearchParams(location.search).has('fakedecor')),
  ]);
  const rigs = new Map([...stages.map((art, i) => [i + 1, art]), [FINAL_STAGE, final], ...abyss.rigs]);
  return { rigs, flats: abyss.flats, decor: abyss.decor };
}

function cameraFor(player, view) {
  const ppm = VIEW_H / (VIEW_BL * player.size);
  return { x: player.x, y: player.y, ppm, w: view.w / ppm, h: VIEW_H / ppm };
}

function start(arts) {
  const renderer = createRenderer({ back: $('back'), fish: $('fish'), front: $('front') }, arts.rigs, arts.flats, arts.decor);
  const hud = createHud();
  const input = { pointer: null, keys: new Set() };
  let s = null;

  function newWorld(save) {
    const player = createPlayer({ stage: save?.stage ?? 1, x: save?.x ?? startX(save?.stage ?? 1), y: save?.y, food: save?.food ?? 0 });
    const world = {
      time: 0, player, creatures: [], humans: createHumans(save?.harm ?? 0), ship: createShip(save?.done ?? false),
      cam: cameraFor(player, renderer.view()), bits: [], inks: [], roars: [], hurtFlash: 0, evolveFlash: 0,
      mouths: new Map(), mouth: { x: player.x, y: player.y }, bossMouth: null, paused: false, over: null, savedAt: 0, passAt: nextPassAt(0, true),
    };
    return { ...world, creatures: tendPopulation([], player, world.cam, true) };
  }

  const save = () => writeSave(s);
  const announce = (player) => {
    const info = STAGES[player.stage - 1];
    hud.banner(player.stage > STAGE_COUNT ? `최종 진화 · ${info.name}` : `${player.stage}단계 · ${info.name}`, info.gain);
  };

  function evolve(stage) {
    s = { ...s, player: becomeStage(s.player, stage), evolveFlash: 1 };
    announce(s.player);
    save();
  }

  function scraps(x, y, size, count = 12) {
    const bits = Array.from({ length: count }, () => ({
      x, y, vx: rand(-1, 1) * size * 1.5, vy: rand(-1, 0.6) * size * 1.2, r: size * rand(0.04, 0.1), life: rand(0.7, 1.5), spin: rand(0, 6),
    }));
    s = { ...s, bits: [...s.bits, ...bits] };
  }

  function gameOver(reason) {
    s = { ...s, paused: true, over: reason };
    $('overText').textContent = reason;
    $('over').showModal();
  }

  /** 한 단계 전(최종이면 30단계)으로 돌아가 같은 자리 둘레에서 다시 */
  function revive() {
    const stage = s.player.stage > STAGE_COUNT ? STAGE_COUNT : Math.max(1, s.player.stage - 1);
    const done = s.player.stage > STAGE_COUNT ? false : s.ship.done;
    const harm = s.humans.harm * HARM_KEPT_AFTER_DEATH;
    s = newWorld({ stage, food: 0, x: s.player.x, y: undefined, harm, done });
    save();
    announce(s.player);
  }

  function aim() {
    const { player } = s;
    const dir = [...input.keys].reduce((d, k) => (MOVE_KEYS[k] ? [d[0] + MOVE_KEYS[k][0], d[1] + MOVE_KEYS[k][1]] : d), [0, 0]);
    if (dir[0] || dir[1]) {
      const n = Math.hypot(...dir);
      return { x: player.x + (dir[0] / n) * player.size * KEY_AIM, y: player.y + (dir[1] / n) * player.size * KEY_AIM };
    }
    return input.pointer ? renderer.toWorld(s.cam, input.pointer.x, input.pointer.y) : player;
  }

  function lunge() {
    if (!s || s.paused || !s.player.ab.dash) return;
    s = { ...s, player: startLunge(s.player) };
  }

  function ink() {
    const { player } = s;
    if (s.paused || !player.ab.ink || player.inkCool > 0) return;
    const hide = player.ab.inkDark ? INK.darkHide : INK.hide;
    s = {
      ...s, player: { ...player, inkCool: INK.cool },
      inks: [...s.inks, { x: player.x, y: player.y, r: player.size * INK.radius, life: INK.life, total: INK.life }],
      creatures: s.creatures.map((c) => (c.mode === 'hunt' ? { ...c, mode: 'rest', modeLeft: hide } : c)),
    };
  }

  function roar() {
    const { player } = s;
    if (s.paused || !player.ab.roar || player.roarCool > 0) return;
    const reach = player.size * ROAR.reach;
    s = {
      ...s, player: { ...player, roarCool: ROAR.cool }, roars: [...s.roars, { x: player.x, y: player.y, reach, life: 1 }],
      creatures: freezeNear(s.creatures, player, reach, ROAR.freeze),
    };
  }

  /** 입 끝 가까이 먹이가 있으면 입을 벌린다 */
  function eagerness() {
    const { player, mouth } = s;
    const near = s.creatures.reduce((best, c) => (c.size <= player.size * player.ab.eat
      ? Math.min(best, Math.hypot(c.x - mouth.x, c.y - mouth.y)) : best), Infinity);
    return clamp(1.5 - near / (player.size * 0.6), 0, 1);
  }

  function eat() {
    const biting = isBiting(s.player);
    const meal = findMeal(s.creatures, s.mouth, s.player, biting);
    if (meal) {
      scraps(meal.x, meal.y, meal.size);
      s = { ...s, player: fed(s.player, meal.size), creatures: s.creatures.filter((c) => c !== meal) };
    }
    const chomp = biteHumans(s.humans, s.mouth, s.player, biting);
    s = { ...s, humans: chomp.humans };
    if (chomp.eaten) {
      scraps(s.mouth.x, s.mouth.y, chomp.eaten);
      s = { ...s, player: fed(s.player, chomp.eaten) };
    }
    if (biting && s.player.ab.stun) s = { ...s, creatures: stunHit(s.creatures, s.mouth, s.player, 2) };
    if (canEvolve(s.player)) evolve(s.player.stage + 1);
  }

  /** 맞은 횟수만큼 다치고, 다 버티지 못하면 게임 오버 */
  function takeHits(count, reason) {
    for (let i = 0; i < count; i++) {
      const result = hurt(s.player, s.time);
      if (result.player === s.player) return;
      s = { ...s, player: result.player, hurtFlash: 1 };
      if (result.dead) { gameOver(reason); return; }
    }
  }

  /** 때가 되면 거인 하나가 화면을 가로지른다(한 번에 하나) */
  function sendGiant() {
    if (s.time < s.passAt) return;
    const passer = s.creatures.some(isPasser) ? null : sendPasser(s.player, s.cam);
    s = { ...s, creatures: passer ? [...s.creatures, passer] : s.creatures, passAt: nextPassAt(s.time) };
  }

  function moveCamera(dt) {
    const view = renderer.view();
    const { player, cam } = s;
    const goal = VIEW_H / (VIEW_BL * player.size);
    const ppm = Math.exp(Math.log(cam.ppm) + (Math.log(goal) - Math.log(cam.ppm)) * (1 - Math.exp(-CAMERA.zoom * dt)));
    const h = VIEW_H / ppm;
    const ease = 1 - Math.exp(-CAMERA.follow * dt);
    const w = view.w / ppm;
    const x = cam.x + (player.x + player.face * Math.cos(player.pitch) * w * CAMERA.look - cam.x) * ease;
    const y = Math.max(h * (0.5 - CAMERA.sky), cam.y + (player.y + Math.sin(player.pitch) * h * CAMERA.look - cam.y) * ease);
    s = { ...s, cam: { x, y, ppm, w, h } };
  }

  function decay(dt) {
    s = {
      ...s,
      bits: s.bits.filter((b) => b.life > 0).map((b) => ({ ...b, x: b.x + b.vx * dt, y: b.y + b.vy * dt, vx: b.vx * (1 - 2 * dt), vy: b.vy * (1 - 2 * dt), life: b.life - dt })),
      inks: s.inks.map((k) => ({ ...k, life: k.life - dt })).filter((k) => k.life > 0),
      roars: s.roars.map((r) => ({ ...r, life: r.life - dt })).filter((r) => r.life > 0),
      hurtFlash: Math.max(0, s.hurtFlash - dt * 2.5), evolveFlash: Math.max(0, s.evolveFlash - dt * 1.4),
    };
  }

  function update(dt) {
    s = { ...s, time: s.time + dt };
    const { player } = s;
    const hidden = s.inks.some((k) => Math.hypot(k.x - player.x, k.y - player.y) < k.r * 0.8);
    const dark = darkness(shownDepth(Math.max(0, player.y)));
    const sight = clamp(1 - 0.45 * dark + 0.06 * player.ab.glow, 0.5, 1.2);
    const lure = { x: s.mouth.x + player.side * player.size * 0.25, y: s.mouth.y - player.size * 0.15 };
    s = { ...s, player: stepPlayer(player, aim(), eagerness(), s.time, dt) };
    const sea = stepCreatures(s.creatures, s.player, { dt, time: s.time, hidden, sight, lure, mouths: s.mouths });
    for (const meal of sea.eaten) scraps(meal.x, meal.y, meal.size, 8);
    s = { ...s, creatures: tendPopulation(sea.creatures, s.player, s.cam) };
    sendGiant();
    eat();
    const people = stepHumans(s.humans, s.player, s.cam, s.time, dt);
    s = { ...s, humans: people.humans };
    takeHits(people.hits, '인간의 공격에 쓰러졌습니다');
    if (s.over) return;
    const wreck = stepShip(s.ship, s.player, s.mouth, s.bossMouth, isBiting(s.player), s.time, dt);
    s = { ...s, ship: wreck.ship };
    if (wreck.hit) takeHits(1, '침몰선의 주인에게 쓰러졌습니다');
    if (wreck.devoured && !s.over) { scraps(s.mouth.x, s.mouth.y, s.player.size, 30); evolve(FINAL_STAGE); }
    const killer = !s.over && findKiller(s.creatures, s.mouths, s.player);
    if (killer && isPasser(killer)) { gameOver(`${killer.type.name}에게 먹혔습니다`); return; }
    if (killer) {
      const result = bitten(s.player, s.time, killer);
      s = { ...s, player: result.player, hurtFlash: result.player === s.player ? s.hurtFlash : 1, creatures: s.creatures.map((c) => (c === killer ? backOff(c) : c)) };
      if (result.dead) { gameOver(`${killer.type.name}에게 먹혔습니다`); return; }
    }
    decay(dt);
    moveCamera(dt);
    if (s.time - s.savedAt > SAVE_EVERY) { save(); s = { ...s, savedAt: s.time }; }
  }

  function render() {
    const drawn = renderer.draw(s);
    s = { ...s, mouths: drawn.mouths, mouth: drawn.mouth, bossMouth: drawn.bossMouth };
    hud.update(s);
  }

  function begin(saved) {
    s = newWorld(saved);
    $('start').hidden = true;
    $('hud').hidden = false;
    announce(s.player);
    save();
  }

  addEventListener('resize', () => {
    renderer.resize();
    if (!s) return;
    s = { ...s, cam: { ...s.cam, w: renderer.view().w / s.cam.ppm } };
    render();
  });
  addEventListener('pointermove', (e) => { input.pointer = { x: e.clientX, y: e.clientY }; });
  $('front').addEventListener('pointerdown', (e) => { input.pointer = { x: e.clientX, y: e.clientY }; lunge(); });
  addEventListener('keydown', (e) => {
    if (!s) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      if (s.over) return;
      if ($('pause').open) $('pause').close();
      else { s = { ...s, paused: true }; $('pause').showModal(); }
      return;
    }
    if (MOVE_KEYS[e.code]) { input.keys.add(e.code); e.preventDefault(); }
    if (e.code === 'Space') { lunge(); e.preventDefault(); }
    if (e.code === 'KeyE') ink();
    if (e.code === 'KeyR') roar();
  });
  addEventListener('keyup', (e) => input.keys.delete(e.code));
  addEventListener('blur', () => input.keys.clear());
  $('skillDash').addEventListener('click', lunge);
  $('skillInk').addEventListener('click', ink);
  $('skillRoar').addEventListener('click', roar);
  $('again').addEventListener('click', () => { $('over').close(); revive(); });
  $('over').addEventListener('cancel', (e) => e.preventDefault());
  $('resume').addEventListener('click', () => { $('pause').close(); s = { ...s, paused: false }; });
  $('pause').addEventListener('cancel', (e) => e.preventDefault());
  $('pause').addEventListener('close', () => { if (s && !s.over) s = { ...s, paused: false }; });
  $('restart').addEventListener('click', () => { clearSave(); $('pause').close(); begin(null); });

  const saved = loadSave();
  $('continue').hidden = !saved;
  $('continue').addEventListener('click', () => begin(saved));
  $('fresh').addEventListener('click', () => { clearSave(); begin(null); });
  $('loading').hidden = true;
  $('menu').hidden = false;

  let last = performance.now();
  // 다음 프레임을 먼저 걸어 두어, 한 프레임에서 오류가 나도 게임이 멈추지 않는다
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    if (s && !s.paused) { update(dt); render(); }
  };
  requestAnimationFrame(frame);

  if (testing) {
    window.__abyss = {
      get state() { return s; },
      set(patch) { s = { ...s, ...patch }; },
      begin, update, render, evolve, revive,
      stage(n) { s = newWorld({ stage: n, food: 0, x: startX(n), y: undefined, harm: s?.humans.harm ?? 0, done: false }); },
    };
  }
}

try {
  start(await loadArts());
} catch (error) {
  $('loading').textContent = `불러오지 못했습니다: ${error.message}`;
}
