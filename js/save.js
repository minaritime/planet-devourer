import { REGIONS } from './data/regions.js';
import { SPECIES_IDS } from './data/species.js';
import { TIERS } from './data/balance.js';

const KEY = 'planet-devourer-v1';
const LAST = REGIONS.length - 1;
/** 지역을 줄이기 전의 지역 수. 그때 저장한 번호도 읽을 수 있어야 한다 */
const OLD_REGION_COUNT = 9;
/** 저장할 수 있는 나라 번호의 범위 */
const WAR_NATIONS = 30;

const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const count = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);

/** 저장된 값은 믿지 않고 하나씩 확인해서 쓸 수 있는 것만 돌려준다 */
export function readSlot(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!isInt(raw.region, 0, OLD_REGION_COUNT - 1) || !isInt(raw.tier, 0, TIERS)) return null;
  const s = raw.stats ?? {};
  // 없어진 지역(지구 궤도, 태양계, 우주)까지 갔던 저장은 마지막 지역의 주인 앞으로 옮긴다
  const moved = raw.region > LAST;
  const region = Math.min(raw.region, LAST);
  return {
    region,
    tier: moved ? TIERS : raw.tier,
    growth: !moved && Number.isFinite(raw.growth) ? Math.min(0.99, Math.max(0, raw.growth)) : 0,
    reached: isInt(raw.reached, 0, OLD_REGION_COUNT - 1) ? Math.max(Math.min(raw.reached, LAST), region) : region,
    done: raw.done === true,
    // 나라(도시 다음 전투)까지 갔으면 몇 번째 나라인지
    war: isInt(raw.war?.nation, 0, WAR_NATIONS - 1) ? { nation: raw.war.nation } : undefined,
    // 가 본 가장 먼 나라. 다른 지역을 다시 해도 지워지지 않는다
    warAt: isInt(raw.warAt, 0, WAR_NATIONS - 1) ? raw.warAt : isInt(raw.war?.nation, 0, WAR_NATIONS - 1) ? raw.war.nation : undefined,
    stats: { eaten: count(s.eaten), deaths: count(s.deaths), seconds: count(s.seconds), seen: Array.isArray(s.seen) ? s.seen.filter((x) => typeof x === 'string').slice(0, 200) : [] },
  };
}

export function createStore(storage) {
  let failed = false;
  const read = () => {
    try { return JSON.parse(storage.getItem(KEY)) ?? {}; } catch { return {}; }
  };
  const write = (data) => {
    // 저장소를 막아 둔 브라우저에서도 게임은 계속되어야 한다. 대신 화면에서 알릴 수 있게 표시한다
    try { storage.setItem(KEY, JSON.stringify(data)); failed = false; } catch { failed = true; }
  };
  return {
    get failed() { return failed; },
    slot: (id) => (SPECIES_IDS.includes(id) ? readSlot(read().slots?.[id]) : null),
    saveSlot(id, snap) {
      const data = read();
      const prev = readSlot(data.slots?.[id]);
      const reached = Math.max(prev?.reached ?? 0, snap.region);
      const warAt = Math.max(prev?.warAt ?? -1, snap.war?.nation ?? -1);
      const slot = { ...snap, reached, done: prev?.done === true || snap.done === true, ...(warAt >= 0 ? { warAt } : {}) };
      write({ ...data, slots: { ...data.slots, [id]: slot } });
    },
    muted: () => read().muted === true,
    setMuted(muted) { write({ ...read(), muted }); },
  };
}
