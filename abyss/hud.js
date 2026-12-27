/** 화면 위 글자와 막대: 바뀐 것만 고친다 */
import { ALERT, NEED, NOTICE_FROM, STAGES, STAGE_COUNT } from './data.js';
import { alertOf, levelOf } from './humans.js';
import { INK, ROAR, maxHits } from './player.js';
import { shownDepth, zoneOf } from './world.js';

const $ = (id) => document.getElementById(id);
const BANNER_TIME = 3800;

export function createHud() {
  const shown = new Map();
  const set = (id, key, value) => {
    const k = `${id}.${key}`;
    if (shown.get(k) === value) return;
    shown.set(k, value);
    if (key === 'text') $(id).textContent = value;
    else if (key === 'hidden') $(id).hidden = value;
    else $(id).style.setProperty(key, value);
  };
  let bannerTimer = 0;

  function hits(player) {
    const max = maxHits(player.ab);
    const key = `${player.hits}/${max}`;
    if (shown.get('hits') === key) return;
    shown.set('hits', key);
    const list = $('hits');
    list.replaceChildren(...Array.from({ length: max }, (_, i) => {
      const li = document.createElement('li');
      if (i >= player.hits) li.className = 'lost';
      return li;
    }));
    list.setAttribute('aria-label', `버틸 수 있는 횟수 ${player.hits}`);
  }

  function update({ player, humans, cam }) {
    const camTop = cam.y - cam.h / 2;
    const info = STAGES[player.stage - 1];
    set('stageNum', 'text', player.stage > STAGE_COUNT ? '최종' : `${player.stage}단계`);
    set('stageName', 'text', info.name);
    set('food', '--fill', player.stage >= STAGE_COUNT ? '1' : (player.food / NEED).toFixed(3));
    const depth = shownDepth(Math.max(0, player.y));
    set('zone', 'text', zoneOf(depth));
    // 수면이 보일 때는 몸 크기에 맞춰 눌러 둔 수심 숫자가 어색해 보여 숨긴다
    set('depth', 'hidden', camTop < 0);
    set('depth', 'text', `${Math.round(depth).toLocaleString('ko-KR')} m`);
    const watched = player.stage >= NOTICE_FROM;
    set('hitsBox', 'hidden', !watched && player.hits >= maxHits(player.ab));
    hits(player);
    set('alert', 'hidden', !watched);
    if (watched) {
      set('alertName', 'text', ALERT[levelOf(humans)].name);
      set('alertBar', '--fill', (alertOf(humans) / 100).toFixed(3));
      set('alert', '--level', String(levelOf(humans)));
    }
    set('skillDash', 'hidden', !player.ab.dash);
    set('skillInk', 'hidden', !player.ab.ink);
    set('skillRoar', 'hidden', !player.ab.roar);
    set('skillInk', '--cool', (player.inkCool / INK.cool).toFixed(3));
    set('skillRoar', '--cool', (player.roarCool / ROAR.cool).toFixed(3));
  }

  function banner(title, line) {
    $('bannerTitle').textContent = title;
    $('bannerLine').textContent = line;
    $('banner').classList.add('on');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => $('banner').classList.remove('on'), BANNER_TIME);
  }

  return { update, banner };
}
