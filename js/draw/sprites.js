import { CREATURES } from '../data/creatures.js';
import { createPen } from './pen.js';
import { seaArt } from './sea.js';
import { sewerArt } from './sewer.js';
import { sewerArt2 } from './sewer2.js';
import { sewerArt3 } from './sewer3.js';
import { cityArt } from './city.js';
import { bigStructuresArt } from './bigStructures.js';
import { roadArt } from './road.js';
import { townArt } from './town.js';
import { roadArt2 } from './road2.js';
import { townArt2 } from './town2.js';
import { alleyTopArt } from './alleyTop.js';
import { alleyTopArt2 } from './alleyTop2.js';
import { warArt } from './warArt.js';

const ART = { ...seaArt, ...sewerArt, ...sewerArt2, ...sewerArt3, ...cityArt, ...roadArt, ...roadArt2, ...townArt, ...townArt2, ...bigStructuresArt, ...warArt };
/** 위에서 내려다보는 지역(뒷골목)의 그림 */
const TOP_ART = { ...alleyTopArt, ...alleyTopArt2 };
const FRAMES = 10;
const CAR_HUES = [205, 350, 48, 150];
const SMALL_PX = 66;
const LARGE_PX = 180;
/** 자세(입 벌림, 웅크림 등 0~1)는 이 칸 수로 나눠 그려 둔다 */
const POSE_STEPS = 4;

/** 그린 그림을 색 상태와 움직임 프레임별로 보관한다. 지역이 바뀌면 비운다 */
let cache = new Map();
export const clearSprites = () => { cache = new Map(); };
export const hasArt = (type, top = false) => typeof (top ? TOP_ART : ART)[type] === 'function';

/** 그림이 아직 없는 물건: 둥근 몸 하나로 대신 그린다(그림 파일이 빠져도 게임이 멈추지 않게) */
function placeholder(p) {
  p.body((c) => c.arc(0, 0, 1, 0, Math.PI * 2));
}

/** 움직이지 않는 물건은 한 장만 그린다. anim 을 적으면 불빛 등이 움직인다 */
export const frameCount = (type) => (CREATURES[type].move === 'static' && !CREATURES[type].anim ? 1 : FRAMES);

/** pose 를 주면(0~1) 그림 함수가 다섯째 값으로 받는다. 안 주면 undefined 로 평소 모습 */
export function sprite(type, mode, phase, { large = false, variant = 0, top = false, pose } = {}) {
  const def = CREATURES[type];
  const frames = frameCount(type);
  const frame = Math.floor((((phase % 1) + 1) % 1) * frames);
  const step = pose === undefined ? -1 : Math.round(Math.min(1, Math.max(0, pose)) * POSE_STEPS);
  const key = `${type}|${mode}|${frame}|${large ? 1 : 0}|${variant}|${top ? 1 : 0}|${step}`;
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
  const draw = (top ? TOP_ART : ART)[type] ?? (top ? ART[type] : null) ?? placeholder;
  draw(createPen(c, { hue, mode, scale: px }), c, frame / frames, variant, step < 0 ? undefined : step / POSE_STEPS);
  const made = { canvas, half: side / 2 / px };
  cache.set(key, made);
  return made;
}
