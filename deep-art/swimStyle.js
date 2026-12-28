/**
 * 헤엄 방식. 물고기 헤엄 연구의 값을 따른다.
 * - 몸 물결의 옆 진폭(몸길이 비)은 머리 0.02, 몸길이 20% 지점에서 가장 작고(0.01), 꼬리 0.1.
 *   보통 물고기(아준참치형)는 2차식, 장어형은 꼬리에서 머리로 지수로 줄어든다.
 * - 물결 한 개의 길이는 장어형이 몸길이의 약 0.6, 보통 물고기 약 0.85, 짧고 굵은 물고기 약 1.05.
 * - 갓 깬 치어는 장어형으로 헤엄친다. 편모는 세포 몸은 그대로 두고 꼬리 실만 빠르게 친다.
 * 옆으로 흔들리는 것은 화면 깊이 방향이라, 마디가 꺾인 만큼 짧아 보이고 빛이 바뀐다(rig.js).
 * inPlane 은 그 꺾임을 화면 안 물결로도 조금 보여 주는 몫.
 * 고래는 꼬리를 위아래로 치므로 옆에서 보면 꺾임이 모두 화면 안에 보인다. 앞몸은 거의 굳어 있고 꼬리자루와 꼬리만 크게 움직인다.
 */
const quad = (head, low, tail) => {
  const a2 = (low - head - 0.2 * (tail - head)) / (0.04 - 0.2);
  const a1 = tail - head - a2;
  return { at: (s) => head + a1 * s + a2 * s * s, slope: (s) => a1 + 2 * a2 * s };
};
const expo = (tail, rate) => ({
  at: (s) => tail * Math.exp(rate * (s - 1)),
  slope: (s) => tail * rate * Math.exp(rate * (s - 1)),
});

const STYLES = {
  cell: { name: 'cell', lambda: 1, env: quad(0, 0, 0), inPlane: 0, beat: 0.6 },
  flagellum: { name: 'flagellum', lambda: 0.55, env: quad(0, 0, 0), inPlane: 0, beat: 2.4, from: 0.5, whip: 0.55 },
  anguilliform: { name: 'anguilliform', lambda: 0.6, env: expo(0.1, 1.1), inPlane: 0.55, beat: 1 },
  subcarangiform: { name: 'subcarangiform', lambda: 0.85, env: quad(0.02, 0.008, 0.1), inPlane: 0.3, beat: 1 },
  carangiform: { name: 'carangiform', lambda: 1.05, env: quad(0.015, 0.004, 0.09), inPlane: 0.22, beat: 1 },
  cetacean: { name: 'cetacean', lambda: 1.3, env: expo(0.09, 4), inPlane: 1, beat: 1 },
};
const LARVAE = [4, 5, 6];
const SLENDER = 5.8;   // 이보다 가늘고 길면 장어형
const STOUT = 3.6;     // 이보다 짧고 굵으면 꼬리만 치는 형

const cache = new WeakMap();

/** 뼈대(rig)에 맞는 헤엄 방식. rig.swim 이 있으면 그것, rig.stage 가 없으면(최종 괴수, 먹이) 몸 비율로 고른다 */
export function swimStyle(rig) {
  if (cache.has(rig)) return cache.get(rig);
  const aspect = rig.w / rig.h;
  const style = STYLES[rig.swim] ?? (rig.stage === 1 ? STYLES.cell
    : rig.stage === 2 || rig.stage === 3 ? STYLES.flagellum
      : LARVAE.includes(rig.stage) || aspect >= SLENDER ? STYLES.anguilliform
        : aspect <= STOUT ? STYLES.carangiform : STYLES.subcarangiform);
  cache.set(rig, style);
  return style;
}
