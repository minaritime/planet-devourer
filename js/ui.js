import { SPECIES, SPECIES_IDS } from './data/species.js';
import { REGIONS } from './data/regions.js';
import { CREATURES } from './data/creatures.js';
import { TIERS } from './data/balance.js';
import { drawPlayer, chainLength, CHAIN_NODES } from './draw/player.js';
import { formatSize, sizeParts } from './util.js';
import { WAR_SPECIES, CONTINENTS } from './data/war.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
};
const PREVIEW_SCALE = [0.25, 0.22, 0.2, 0.17, 0.16];
const LEAVE_MS = 520;

/** 화면 글자와 단추. 게임 규칙은 모르고, 눌린 것을 on 으로 알린다 */
export function createUi(store, on, { unlockAll = false } = {}) {
  let previews = [];
  let toastTimer = 0;
  let shown = {};

  const dots = (n) => el('u', {}, ...[1, 2, 3, 4, 5].map((i) => el('s', { className: i <= n ? 'on' : '' })));

  function startButtons(id, slot) {
    const go = el('div', { className: 'go' });
    if (slot) {
      const region = REGIONS[slot.region];
      const where = slot.war ? `나라 ${CONTINENTS[0].nations[Math.min(slot.war.nation, CONTINENTS[0].nations.length - 1)].name}` : `${region.name} ${formatSize(region.sizes[slot.tier])}`;
      go.append(el('button', { type: 'button', className: 'main', onclick: () => on.start(id, slot) }, '이어하기', el('small', { textContent: where })));
    }
    if (slot?.reached > 0 || unlockAll) {
      go.append(el('button', { type: 'button', textContent: '지역 고르기', onclick: () => openRegions(id, unlockAll ? REGIONS.length - 1 : slot.reached) }));
    }
    go.append(el('button', { type: 'button', className: slot ? '' : 'main', textContent: slot ? '처음부터' : '시작', onclick: () => on.start(id, { region: 0 }) }));
    return go;
  }

  function kindPanel(id) {
    const s = SPECIES[id];
    const slot = store.slot(id);
    const canvas = el('canvas');
    const panel = el('section', { className: 'kind' }, canvas, el('div', { className: 'about' },
      el('h2', { textContent: s.name }),
      el('p', { className: 'skill' }, el('b', { textContent: s.ability.name }), s.ability.desc),
      el('p', { className: 'trait', textContent: s.trait }),
      el('div', { className: 'meters' }, ...Object.entries(s.stats).map(([name, n]) => el('span', {}, name, dots(n)))),
      startButtons(id, slot)));
    panel.style.setProperty('--hue', s.hue);
    panel.setAttribute('aria-label', s.name);
    previews.push({ id, canvas, region: slot?.war ? { form: 4, sub: 0 } : REGIONS[slot?.region ?? 0], grow: slot ? 0.6 : 0.3 });
    return panel;
  }

  function openRegions(id, reached) {
    const items = REGIONS.map((r, i) => el('li', {},
      el('button', { type: 'button', disabled: i > reached, onclick: () => { $('regions').close(); on.start(id, { region: i }); } },
        r.name, el('small', { textContent: formatSize(r.sizes[0]) }))));
    // 도시 다음의 나라: 도시를 끝냈거나 나라까지 간 미생물만
    const slot = store.slot(id);
    if (WAR_SPECIES.includes(id)) {
      const open = unlockAll || slot?.warAt !== undefined || !!slot?.done;
      items.push(el('li', {}, el('button', { type: 'button', disabled: !open, onclick: () => { $('regions').close(); on.start(id, { war: { nation: slot?.warAt ?? 0 } }); } },
        '나라', el('small', { textContent: CONTINENTS[0].name }))));
    }
    $('regionList').replaceChildren(...items);
    $('regions').style.setProperty('--hue', SPECIES[id].hue);
    $('regions').showModal();
  }

  function drawPreviews(time) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    previews.forEach((pv, k) => {
      const w = pv.canvas.clientWidth;
      const h = pv.canvas.clientHeight;
      if (!w || !h) return;
      if (pv.canvas.width !== Math.round(w * dpr) || pv.canvas.height !== Math.round(h * dpr)) {
        pv.canvas.width = Math.round(w * dpr);
        pv.canvas.height = Math.round(h * dpr);
      }
      const c = pv.canvas.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);
      const { form, sub } = pv.region;
      const long = pv.id === 'flagellate';
      const r = Math.min(w, h) * PREVIEW_SCALE[form] * (long && form > 0 ? 0.72 : 1);
      const len = chainLength(form) * 0.56;
      const chain = Array.from({ length: CHAIN_NODES }, (_, i) => {
        const u = i / (CHAIN_NODES - 1);
        return [-u * len, Math.sin(u * 6 - time * 2.6) * 0.55 * u];
      });
      c.translate(w / 2 + (long ? r * len * 0.36 : 0), h / 2 + Math.sin(time * 1.1 + k * 2) * h * 0.025);
      c.scale(r, r);
      drawPlayer(c, pv.id, form, { fine: true, t: time + k * 3, ang: Math.sin(time * 0.6 + k) * 0.16, speed: 0.12, mouth: 0.25 + 0.25 * Math.sin(time * 1.3 + k), grow: pv.grow, sub, chain });
    });
  }

  const setText = (id, value) => {
    if (shown[id] === value) return;
    shown = { ...shown, [id]: value };
    $(id).textContent = value;
  };

  $('resume').onclick = () => $('pause').close();
  $('pause').addEventListener('close', () => on.resume());
  $('mute').onclick = () => on.mute();
  $('toTitle').onclick = () => on.quit();
  $('endTitle').onclick = () => on.quit();
  $('regionsClose').onclick = () => $('regions').close();
  $('pauseBtn').onclick = () => on.pause();
  $('abilityBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); on.ability(); });

  return {
    drawPreviews,
    showTitle() {
      previews = [];
      $('species').replaceChildren(...SPECIES_IDS.map(kindPanel));
      $('title').hidden = false;
      $('title').classList.remove('leaving');
      $('hud').hidden = true;
      $('ending').hidden = true;
      $('banner').classList.remove('show');
    },
    hideTitle() {
      document.activeElement?.blur();
      $('title').classList.add('leaving');
      setTimeout(() => {
        if (!$('title').classList.contains('leaving')) return;
        $('title').hidden = true;
        previews = [];
      }, LEAVE_MS);
    },
    hideHud() { $('hud').hidden = true; },
    startHud(spec) {
      shown = {};
      document.documentElement.style.setProperty('--hue', spec.hue);
      $('hud').hidden = false;
      $('hearts').replaceChildren();
      $('abilityName').textContent = spec.ability.name;
    },
    updateHud(g) {
      const [num, unit] = sizeParts(g.meters());
      setText('place', g.region.name);
      setText('sizeNum', num);
      setText('sizeUnit', unit);
      [...$('bar').children].forEach((seg, i) => seg.style.setProperty('--fill', i < g.tier ? 1 : i === g.tier ? g.growth.toFixed(3) : 0));
      // 지역마다 최대 체력이 다르므로 칸 수가 바뀌면 다시 만든다
      const max = g.maxHp();
      if ($('hearts').children.length !== max) $('hearts').replaceChildren(...Array.from({ length: max }, () => el('li')));
      [...$('hearts').children].forEach((li, i) => li.classList.toggle('lost', i >= g.player.hp));
      const ready = Math.max(0, Math.min(1, 1 - g.player.cool / g.spec.ability.cooldown));
      $('abilityBtn').style.setProperty('--ready', ready.toFixed(3));
      $('abilityBtn').classList.toggle('ready', ready >= 1);
      $('alert').hidden = !g.region.alert || g.alert < 0.5;
      [...$('alert').querySelectorAll('i')].forEach((seg, i) => seg.classList.toggle('on', g.alert >= i + 1));
    },
    banner(big, small = '') {
      const b = $('banner');
      b.replaceChildren(el('b', { textContent: big }), el('span', { textContent: small }));
      b.classList.remove('show');
      void b.offsetWidth; // 같은 움직임을 처음부터 다시 재생
      b.classList.add('show');
    },
    hideBanner() { $('banner').classList.remove('show'); },
    toast(text) {
      const t = $('toast');
      t.textContent = text;
      t.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
    },
    /** 이번 단계에서 새로 먹을 수 있는 것 */
    preyText(region, tier) {
      const names = tier >= TIERS ? [CREATURES[region.owner].name] : region.tiers[tier].map((e) => CREATURES[e.t].name);
      return `${names.join(', ')} 사냥 가능`;
    },
    openPause() { if (!$('pause').open) $('pause').showModal(); },
    closePause() { if ($('pause').open) $('pause').close(); },
    setMuted(m) { $('mute').textContent = m ? '소리 켜기' : '소리 끄기'; },
    showEnding(spec, stats) {
      $('hud').hidden = true;
      $('endName').textContent = spec.finalName;
      $('endLine').textContent = spec.ending;
      const rows = [
        ['먹은 수', stats.eaten.toLocaleString('ko-KR')],
        ['걸린 시간', `${Math.floor(stats.seconds / 60)}분 ${Math.floor(stats.seconds % 60)}초`],
        ['쓰러진 횟수', String(stats.deaths)],
        ['먹어 본 종류', String(stats.seen.length)],
      ];
      $('endStats').replaceChildren(...rows.map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v }))));
      $('ending').hidden = false;
    },
  };
}
