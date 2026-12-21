import { CREATURES } from '../data/creatures.js';
import { createPen } from './pen.js';
import { seaArt } from './sea.js';
import { sewerArt } from './sewer.js';
import { cityArt } from './city.js';
import { spaceArt } from './space.js';

const ART = { ...seaArt, ...sewerArt, ...cityArt, ...spaceArt };
const FRAMES = 10;
const MOVING_STATIC = new Set(['tower', 'stall']);
const CAR_HUES = [205, 350, 48, 150];
const SMALL_PX = 66;
const LARGE_PX = 180;

/** 그린 그림을 색 상태와 움직임 프레임별로 보관한다. 지역이 바뀌면 비운다 */
let cache = new Map();
export const clearSprites = () => { cache = new Map(); };
export const hasArt = (type) => typeof ART[type] === 'function';

export const frameCount = (type) => (CREATURES[type].move === 'static' && !MOVING_STATIC.has(type) ? 1 : FRAMES);

export function sprite(type, mode, phase, { large = false, variant = 0 } = {}) {
  const def = CREATURES[type];
  const frames = frameCount(type);
  const frame = Math.floor((((phase % 1) + 1) % 1) * frames);
  const key = `${type}|${mode}|${frame}|${large ? 1 : 0}|${variant}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const px = large ? LARGE_PX : SMALL_PX;
  const side = Math.ceil(px * ((def.ext ?? 1.5) + 0.35) * 2);
  const canvas = document.createElement('canvas');
  canvas.width = side;
  canvas.height = side;
  const c = canvas.getContext('2d');
  c.translate(side / 2, side / 2);
  c.scale(px, px);
  const hue = type === 'car' ? CAR_HUES[variant] : def.hue;
  ART[type](createPen(c, { hue, mode, scale: px }), c, frame / frames, variant);
  const made = { canvas, half: side / 2 / px };
  cache.set(key, made);
  return made;
}
