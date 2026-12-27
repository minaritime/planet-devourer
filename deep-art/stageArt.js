/** 단계별 진화 원화(tools/cut_stages.py 로 오린 것) 불러오기 */
export const STAGE_COUNT = 30;

const pad = (n) => String(n).padStart(2, '0');
/** 다른 폴더의 화면(abyss/)에서 불러도 이 파일 옆 assets 를 찾게 한다 */
const asset = (path) => new URL(`assets/${path}`, import.meta.url).href;

/** 투명한 곳의 색까지 그대로 읽어야 가장자리가 밝게 번지지 않는다 */
async function loadArt(src) {
  const response = await fetch(src);
  if (!response.ok) throw new Error(`그림을 불러오지 못했습니다: ${src}`);
  return createImageBitmap(await response.blob(), { premultiplyAlpha: 'none' });
}

async function loadRig(base, label) {
  const [response, image] = await Promise.all([fetch(`${base}.json`), loadArt(`${base}.webp`)]);
  if (!response.ok) throw new Error(`뼈대 정보를 불러오지 못했습니다: ${label}`);
  return { rig: await response.json(), image };
}

export function loadStage(stage) {
  if (!Number.isInteger(stage) || stage < 1 || stage > STAGE_COUNT) throw new Error(`없는 단계입니다: ${stage}`);
  return loadRig(asset(`stages/${pad(stage)}`), `${stage}단계`);
}

/** 침몰선 속 생명체를 먹은 뒤의 최종 모습(갑옷 바다룡) */
export const loadFinal = () => loadRig(asset('kaiju'), '최종 모습');
