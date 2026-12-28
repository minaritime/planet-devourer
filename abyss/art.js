/** 심연 모드 원화(abyss/assets, deep-art/tools/cut_abyss.py 로 오린 것) 불러오기 */
import { CREATURE_ARTS, HUMANS } from './data.js';
import { DECOR } from './decorData.js';
import { mipsOf } from './decor.js';
import { fakeDecor } from './decorFake.js';

const asset = (path) => new URL(`assets/${path}`, import.meta.url).href;
export const FLATS = [...Object.keys(HUMANS), 'ship'];

async function fetchOk(src) {
  const response = await fetch(src);
  if (!response.ok) throw new Error(`그림을 불러오지 못했습니다: ${src}`);
  return response;
}

/** 휘어 그릴 생물: 투명한 곳의 색까지 그대로 읽어야 가장자리가 밝게 번지지 않는다 */
async function loadRig(name) {
  const [rig, image] = await Promise.all([
    fetchOk(asset(`${name}.json`)).then((r) => r.json()),
    fetchOk(asset(`${name}.webp`)).then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none' })),
  ]);
  return { rig, image };
}

/** 휘지 않는 그림(사람, 배, 침몰선) */
async function loadFlat(name) {
  const image = await fetchOk(asset(`${name}.webp`)).then((r) => r.blob()).then((b) => createImageBitmap(b));
  return { image, w: image.width, h: image.height };
}

const decorArt = (image) => ({ w: image.width, h: image.height, mips: mipsOf(image) });

/** 바다 장식: 오려 둔 그림 목록(assets/decor/list.json)에 있는 것만. 목록이 아직 없으면 장식 없이 간다 */
async function loadDecor(fake) {
  if (fake) return new Map(fakeDecor().map(([key, image]) => [key, decorArt(image)]));
  const response = await fetch(asset('decor/list.json'));
  if (!response.ok) return new Map();
  const keys = (await response.json()).filter((key) => DECOR.some((d) => d.key === key));
  const loaded = await Promise.all(keys.map(async (key) => {
    const image = await fetchOk(asset(`decor/${key}.webp`)).then((r) => r.blob()).then((b) => createImageBitmap(b));
    return [key, decorArt(image)];
  }));
  return new Map(loaded);
}

export async function loadAbyssArt(fakeDecorArt = false) {
  const [rigs, flats, decor] = await Promise.all([
    Promise.all([...CREATURE_ARTS, 'g2'].map(async (name) => [name, await loadRig(name)])),
    Promise.all(FLATS.map(async (name) => [name, await loadFlat(name)])),
    loadDecor(fakeDecorArt),
  ]);
  return { rigs: new Map(rigs), flats: new Map(flats), decor };
}
