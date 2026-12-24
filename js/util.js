export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
/** 프레임 속도와 상관없이 같은 빠르기로 목표에 다가간다 */
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
/** 비율({ 이름: 무게 })에 따라 하나를 고른다 */
export function pickWeighted(mix) {
  const all = Object.entries(mix);
  let roll = Math.random() * all.reduce((sum, [, w]) => sum + w, 0);
  for (const [name, w] of all) { roll -= w; if (roll <= 0) return name; }
  return all[0][0];
}
export const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };

export function angleDiff(from, to) {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/** 같은 자리는 언제나 같은 값이 나오는 무작위. 끝없는 배경과 미로에 쓴다 */
export function hash(x, y = 0, seed = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const LIGHT_YEAR = 9.46e15;
const MAN = 1e4;
const EOK = 1e8;
const JO = 1e12;

function round(n) {
  const digits = n >= 100 ? 0 : n >= 10 ? 1 : 2;
  return Number(n.toFixed(digits)).toLocaleString('ko-KR', { maximumFractionDigits: 2 });
}

/** 미터 값을 [숫자, 단위]로 나눈다 */
export function sizeParts(m) {
  if (m < 1e-4) return [Number((m * 1e3).toFixed(3)).toString(), 'mm'];
  if (m < 1e-2) return [round(m * 1e3), 'mm'];
  if (m < 1) return [round(m * 1e2), 'cm'];
  if (m < 1e3) return [round(m), 'm'];
  if (m >= LIGHT_YEAR * 0.1) {
    const ly = m / LIGHT_YEAR;
    return ly >= MAN ? [round(ly / MAN), '만 광년'] : [round(ly), '광년'];
  }
  const km = m / 1e3;
  if (km < MAN) return [round(km), 'km'];
  if (km < EOK) return [round(km / MAN), '만 km'];
  if (km < JO) return [round(km / EOK), '억 km'];
  return [round(km / JO), '조 km'];
}
export const formatSize = (m) => {
  const [n, unit] = sizeParts(m);
  return /^[만억조]/.test(unit) ? n + unit : `${n} ${unit}`;
};
