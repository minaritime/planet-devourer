import { TAU } from '../util.js';
import { SPECIES } from '../data/species.js';
import { createPen, hsl, curvePath } from './pen.js';
import { drawAmoeba } from './amoeba.js';
import { drawFlagellate } from './flagellate.js';
import { drawColony, drawClone } from './colony.js';

/** 편모충 몸줄기의 마디 수와 길이(반지름의 몇 배) */
export const CHAIN_NODES = 22;
export const chainLength = (form) => [2.6, 4, 6, 7, 9][form];

const DRAW = { amoeba: drawAmoeba, flagellate: drawFlagellate, colony: drawColony };

/**
 * 몸 반지름이 1인 좌표에서 주인공을 그린다.
 * @param {CanvasRenderingContext2D} c
 * @param {string} species
 * @param {number} form 큰 변신 단계(0~4)
 * @param {object} view 시간, 방향, 입 벌림 등 지금 모습
 */
export function drawPlayer(c, species, form, view) {
  const { hue } = SPECIES[species];
  const v = { sub: 0, grow: 0, mouth: 0, act: 0, speed: 0, bits: [], chain: [], ...view, hue, face: Math.cos(view.ang) >= 0 ? 1 : -1 };
  const p = createPen(c, { hue, live: true, fine: view.fine });
  c.save();
  if (species === 'amoeba' && form < 3) { c.rotate(v.ang); c.scale(1, v.face); }
  DRAW[species](p, v, form);
  c.restore();
}

export function drawMini(c, view) {
  const { hue } = SPECIES.colony;
  drawClone(createPen(c, { hue, live: true }), { grow: 0, speed: 0.4, bits: [], ...view, hue });
}

/** 변신할 때 몸을 감싸는 고치. k: 감싼 정도(0~1) */
export function drawCocoon(c, species, k, t) {
  const { hue } = SPECIES[species];
  const p = createPen(c, { hue, live: true });
  c.save();
  c.globalAlpha = Math.min(1, k * 2);
  p.body((x) => x.ellipse(0, 0, 1.25, 1.6, 0, 0, TAU), { r: 1.6, w: 0.08 });
  for (let i = 0; i < 13; i++) {
    const y = -1.35 + i * 0.225;
    const w = 1.24 * Math.sqrt(Math.max(0, 1 - (y / 1.6) ** 2));
    if (i / 13 > k) break;
    p.line((x) => { x.moveTo(-w, y); x.quadraticCurveTo(0, y + 0.4 * Math.sin(i * 1.3 + t), w, y - 0.12); }, { w: 0.06, color: hsl(hue + i * 5, 95, 74) });
  }
  const beat = 0.5 + 0.5 * Math.sin(t * 9);
  p.fill((x) => x.arc(0, 0, 0.3 + 0.18 * beat, 0, TAU), hsl(hue, 100, 88, 0.5 + 0.4 * beat));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + t;
    p.line((x) => curvePath(x, [[Math.cos(a) * 1.5, Math.sin(a) * 1.8], [Math.cos(a + 0.3) * 1.9, Math.sin(a + 0.3) * 2.2], [Math.cos(a + 0.5) * 2.5, Math.sin(a + 0.5) * 2.7]]), { w: 0.04, color: hsl(hue, 100, 74, 0.6) });
  }
  c.restore();
}
