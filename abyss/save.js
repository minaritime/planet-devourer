/** 이어 하기 저장: 단계, 영양분, 자리, 해친 몫, 침몰선을 끝냈는지 */
import { FINAL_STAGE, NEED, WORLD } from './data.js';

const KEY = 'planet-devourer-abyss-v1';
const isNum = (v, a, b) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;

/** 저장이 없거나 망가졌으면 null */
export function loadSave() {
  let raw = null;
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const ok = Number.isInteger(raw.stage) && isNum(raw.stage, 1, FINAL_STAGE) && isNum(raw.food, 0, NEED)
    && isNum(raw.x, 0, WORLD.w) && isNum(raw.y, 0, 10000) && isNum(raw.harm, 0, 100) && typeof raw.done === 'boolean';
  return ok ? { stage: raw.stage, food: raw.food, x: raw.x, y: raw.y, harm: raw.harm, done: raw.done } : null;
}

/** 저장 공간을 못 쓰는 브라우저(사생활 보호 창 등)에서는 false */
export function writeSave({ player, humans, ship }) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ stage: player.stage, food: player.food, x: player.x, y: player.y, harm: humans.harm, done: ship.done }));
    return true;
  } catch {
    return false;
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // 저장 공간을 못 쓰면 지울 것도 없다
  }
}
