/** 난이도와 성장 속도를 바꿀 때 고치는 값 */
export const TIERS = 4;
/** 지역에 들어갈 때 내 몸의 반지름(월드 단위) */
export const BASE_R = 30;
/** 한 단계마다 몸이 커지는 배수 */
export const TIER_SCALE = 1.7;
/** 단계 안에서 서서히 커지는 양. 나머지는 단계가 오를 때 한 번에 커진다 */
export const IN_TIER_GROWTH = 0.25;
/** 단계마다 채워야 하는 먹이 점수 */
export const TIER_NEED = [28, 34, 40, 44];
/** 지금 단계보다 몇 단계 낮은 먹이인지에 따른 점수 */
export const FOOD_POINTS = [1, 0.4, 0.15, 0.05];
/** 기본 이동 빠르기: 초당 내 반지름의 몇 배 */
export const PLAYER_SPEED = 7.6;
export const HURT_SAFE_SEC = 1.6;
/** 먹이를 이만큼 먹을 때마다 체력 하나 회복 */
export const HEAL_EVERY = 9;
export const POPULATION = 52;
export const MAX_HUNTERS = 5;
export const tierRadius = (tier) => BASE_R * TIER_SCALE ** tier;
