/**
 * 네 발 괴수의 걸음새(12/24, 사용자 요청: 걷기, 달리기, 점프를 나눔). 네발짐승의 걸음 자료(Hildebrand 걸음 그림, 악어의 갤럽)를 따른다.
 * 걷기: 왼뒷발, 왼앞발, 오른뒷발, 오른앞발 차례의 네 박자 걸음. 발이 주기의 72% 동안 땅에 닿아 늘 세 발 이상이 땅을 딛는다.
 * 달리기: 갤럽. 뒷발 둘이 잇달아 땅을 차고 앞발 둘이 잇달아 받는다. 발이 30%만 닿아 네 발이 모두 뜨는 순간이 두 번 있다.
 * 속도로만 나눈다(사용자 결정): 느리면 걷고 빠르면 달린다. 그 사이는 섞는다.
 * offs: 각 발이 땅에 닿는 때(주기의 몫), len: 보폭(몸 반지름 기준), lift: 발을 드는 높이.
 */
export const WALK = { duty: 0.72, len: 0.7, lift: 0.15, offs: { LH: 0, LF: 0.25, RH: 0.5, RF: 0.75 } };
export const RUN = { duty: 0.3, len: 1.2, lift: 0.28, offs: { LH: 0, RH: 0.1, LF: 0.5, RF: 0.6 } };

/** 이 빠르기(그림의 speed, 0~1)부터 달리기가 섞이기 시작해 RUN_FULL 에서 다 달린다 */
const RUN_FROM = 0.38;
const RUN_FULL = 0.62;
/** 이보다 느리면 거의 서 있는 것으로 보고 발을 딛은 채 둔다 */
const STILL = 0.1;

const ease = (q) => q * q * (3 - 2 * q);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/** 달리기가 섞인 정도 0~1 */
export const runAmount = (speed) => ease(clamp01((speed - RUN_FROM) / (RUN_FULL - RUN_FROM)));

/** 움직이는 정도 0~1(서 있으면 0) */
export const moveAmount = (speed) => clamp01(speed / STILL);

/** 초당 걸음 수. 걷기는 천천히, 달리기는 빠르게. 빠를수록 조금씩 더 빠르다 */
export function gaitHz(speed) {
  const walk = 0.8 + speed * 0.9;
  const run = 1.7 + speed * 0.9;
  return walk + (run - walk) * runAmount(speed);
}
