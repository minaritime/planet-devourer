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
/** 맞은 뒤 다시 맞지 않는 시간 */
export const HURT_SAFE_SEC = 1;
/** 단계가 오르면 최대 체력의 이만큼을 채운다 */
export const TIER_UP_HEAL = 0.5;
/** 유도 미사일에 맞으면 잃는 체력. 보통 총알은 1 */
export const MISSILE_DMG = 3;
/** 포탄이 터진 범위 안에 있으면 잃는 체력 */
export const SHELL_DMG = 2;
/** 먹이를 이만큼 먹을 때마다 체력 하나 회복 */
export const HEAL_EVERY = 9;
export const POPULATION = 52;
export const MAX_HUNTERS = 5;
/** 끝까지 못 먹는 포식자의 수: 내 단계 0, 1, 2 이상 */
export const PREDATOR_COUNT = [1, 2, 3];
/** 전투기가 화면에 들어오기 몇 초 전부터 경고를 보이는지 */
export const JET_WARN_SEC = 1.5;
/** 전투기가 연달아 들어올 때 최소 간격(초). 실제 간격은 이것의 1~2배 */
export const JET_GAP_SEC = 2.5;
export const tierRadius = (tier) => BASE_R * TIER_SCALE ** tier;
