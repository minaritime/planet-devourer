import { SPECIES } from './data/species.js';
import { formatSize } from './util.js';
import { createGame } from './game/game.js';
import { createWar } from './game/war.js';
import { WAR_END } from './data/war.js';
import { createInput } from './game/input.js';
import { createSound } from './sound.js';
import { createStore } from './save.js';
import { createUi } from './ui.js';
import { render } from './draw/render.js';
import { renderWar } from './draw/war.js';

const MAX_DT = 1 / 30;
const AUTOSAVE_SEC = 5;
/** 화면이 아주 촘촘한 기기에서 무거워지지 않게 */
const MAX_DPR = 1.5;
/** 이보다 느리면(초당 약 45장 미만) 그리는 해상도를 한 단계 낮춘다 */
const SLOW_FRAME_SEC = 1 / 45;
const QUALITY_STEPS = [1, 0.8, 0.62];
const CHECK_FRAMES = 90;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
/** ?all 은 모든 지역 열기, ?test 는 자동 시험용 */
const params = new URLSearchParams(location.search);

let storage = null;
try { storage = window.localStorage; } catch { /* 저장소를 막은 브라우저. 저장할 때 알린다 */ }
const store = createStore(storage);
const sound = createSound();

let game = null;
let paused = false;
let dpr = 1;
let last = 0;
let saveT = 0;
let muted = store.muted();
let warned = false;
let quality = 0;
let pace = { frames: 0, sum: 0 };

function save() {
  if (!game || game.phase === 'end') return;
  store.saveSlot(game.spec.id, game.snapshot());
  if (store.failed && !warned) {
    warned = true;
    ui.toast('이 브라우저에서는 저장되지 않습니다');
  }
}

function setMuted(next) {
  muted = next;
  sound.setMuted(muted);
  store.setMuted(muted);
  ui.setMuted(muted);
}

function pause() {
  if (!game || paused || game.phase === 'end') return;
  paused = true;
  input.reset();
  save();
  sound.pause();
  ui.openPause();
}

function quit() {
  save();
  game = null;
  paused = false;
  sound.silence();
  ui.closePause();
  ui.showTitle();
}

/** 나라(마지막 전투)를 시작한다. 도시에서 넘어오거나 저장에서 이어 한다 */
function startWar(id, from) {
  game = createWar({ species: id, ...from }, { sound, on: (name, data) => events[name]?.(data) });
  paused = false;
  input.reset();
  ui.hideHud();
  resize();
  game.begin();
}

const events = {
  war() { startWar(game.spec.id, { stats: game.stats, war: { nation: 0 } }); },
  banner({ big, small }) { ui.banner(big, small); },
  region({ index, region }) {
    ui.banner(region.name, ui.preyText(region, game.tier));
    sound.region(index);
  },
  tier({ tier }) { ui.banner(formatSize(game.region.sizes[tier]), ui.preyText(game.region, tier)); },
  swallow() { ui.hideBanner(); },
  end() {
    store.saveSlot(game.spec.id, { ...game.snapshot(), done: true });
    sound.silence();
    ui.showEnding(game.mode === 'war' ? { ...game.spec, ...WAR_END } : game.spec, game.stats);
  },
  save,
};

const ui = createUi(store, {
  start(id, from) {
    sound.unlock();
    if (from.war) { startWar(id, from); ui.hideTitle(); return; }
    game = createGame({ species: id, ...from }, { sound, on: (name, data) => events[name]?.(data) });
    paused = false;
    input.reset();
    resize();
    ui.startHud(SPECIES[id]);
    game.begin();
    ui.hideTitle();
  },
  resume() {
    if (!paused) return;
    paused = false;
    input.reset();
    sound.unlock();
  },
  pause,
  quit,
  mute: () => setMuted(!muted),
  ability: () => { if (!paused) game?.useAbility(); },
}, { unlockAll: params.has('all') });

const input = createInput(canvas, {
  playing: () => !!game && !paused,
  ability: () => { if (!paused) game?.useAbility(); },
  pause,
  mute: () => { if (game) setMuted(!muted); },
  blur: () => { if (!params.has('test')) pause(); },
});

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1) * QUALITY_STEPS[quality];
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  game?.resize(w, h);
}

function watchPace(sec) {
  if (sec > 0.25) return; // 다른 창에 다녀온 틈은 세지 않는다
  pace = { frames: pace.frames + 1, sum: pace.sum + sec };
  if (pace.frames < CHECK_FRAMES) return;
  const slow = pace.sum / pace.frames > SLOW_FRAME_SEC;
  pace = { frames: 0, sum: 0 };
  if (!slow || quality >= QUALITY_STEPS.length - 1) return;
  quality += 1;
  resize();
}

function frame(now) {
  requestAnimationFrame(frame);
  const sec = (now - last) / 1000 || 0;
  const dt = Math.min(MAX_DT, sec);
  last = now;
  if (!document.getElementById('title').hidden) ui.drawPreviews(now / 1000);
  if (!game || paused) return;
  watchPace(sec);
  game.update(dt, input);
  if (game.phase === 'end') return;
  if (game.mode === 'war') renderWar(ctx, game, dpr);
  else { render(ctx, game, dpr); ui.updateHud(game); }
  saveT += dt;
  if (saveT < AUTOSAVE_SEC) return;
  saveT = 0;
  if (game.phase === 'play') save();
}

window.addEventListener('resize', resize);
window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

if (params.has('test')) window.__test = { get game() { return game; }, input };
setMuted(muted);
resize();
ui.showTitle();
requestAnimationFrame(frame);
