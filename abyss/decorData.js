/** 바다 장식 목록. 그림은 원화 요청문의 장식1~9 시트(원화/장식N_*.png)를 오려 assets/decor/{key}.webp 로 둔다.
 *  place: floor 바닥에 놓임, tall 바닥에서 자라며 흔들림, float 물속에 떠다님, rock 여러 크기로 다시 쓰는 지형 덩이
 *  upright: 비탈에서도 똑바로 서는 것(자라는 것, 기둥). 아니면 비탈을 따라 눕는다. tall 은 늘 upright
 *  size: 가장 긴 변의 실제 크기 범위(m). sway: 흔들리는 세기(0~1). deep: 깊은 바닥(화면 수심 400 m 아래)에만 */

const item = (key, name, place, size, extra = {}) => ({ key, name, place, size, sway: 0, deep: false, weight: 1, upright: place === 'tall', ...extra });
const ROCK = [0.0001, 400];
const STONE = 0.3;              // 바위는 어느 층에나 끼므로 덜 자주
const MAN = { weight: 0.45 };   // 사람 물건은 드문드문
const UP = { upright: true };

export const DECOR = [
  item('d1_01', '모래알 무더기', 'floor', [0.0002, 0.004]),
  item('d1_02', '조개 부스러기', 'floor', [0.0004, 0.01]),
  item('d1_03', '별모래', 'floor', [0.0003, 0.006]),
  item('d1_04', '규조 껍데기 무더기', 'floor', [0.0001, 0.002]),
  item('d1_05', '녹조 실 다발', 'tall', [0.0003, 0.02], { sway: 0.8 }),
  item('d1_06', '남조류 덤불', 'tall', [0.0001, 0.005], { sway: 0.4 }),
  item('d1_07', '작은 자갈', 'floor', [0.001, 0.02]),
  item('d1_08', '이끼벌레 덩이', 'floor', [0.0006, 0.015]),
  item('d1_09', '석회조류', 'tall', [0.001, 0.03], { sway: 0.1 }),
  item('d1_10', '바다눈 덩어리', 'float', [0.0001, 0.006]),

  item('d2_01', '조약돌 무리', 'floor', [0.03, 0.15]),
  item('d2_02', '소라 껍데기', 'floor', [0.03, 0.12]),
  item('d2_03', '가리비', 'floor', [0.04, 0.12]),
  item('d2_04', '불가사리', 'floor', [0.05, 0.25]),
  item('d2_05', '성게', 'floor', [0.04, 0.1]),
  item('d2_06', '따개비 덩이', 'floor', [0.03, 0.15]),
  item('d2_07', '굴 무리', 'floor', [0.08, 0.3]),
  item('d2_08', '항아리 해면', 'floor', [0.1, 0.6], UP),
  item('d2_09', '뇌산호', 'floor', [0.2, 1.5]),
  item('d2_10', '말미잘', 'tall', [0.03, 0.2], { sway: 0.25 }),

  item('d3_01', '다시마 숲 켈프', 'tall', [3, 30], { sway: 1 }),
  item('d3_02', '모자반', 'tall', [0.5, 4], { sway: 0.9 }),
  item('d3_03', '미역', 'tall', [0.4, 2], { sway: 0.9 }),
  item('d3_04', '잘피', 'tall', [0.3, 1.2], { sway: 1 }),
  item('d3_05', '감태', 'tall', [0.5, 2], { sway: 0.8 }),

  item('d4_01', '우뭇가사리', 'tall', [0.05, 0.3], { sway: 0.5 }),
  item('d4_02', '청각', 'tall', [0.1, 0.4], { sway: 0.4 }),
  item('d4_03', '파래', 'tall', [0.05, 0.3], { sway: 0.7 }),
  item('d4_04', '꼬시래기', 'tall', [0.1, 0.6], { sway: 0.8 }),
  item('d4_05', '부채산호', 'tall', [0.3, 2], { sway: 0.15 }),
  item('d4_06', '사슴뿔산호', 'floor', [0.2, 1.5], UP),
  item('d4_07', '바다조름', 'tall', [0.1, 0.5], { sway: 0.25 }),
  item('d4_08', '바다나리', 'tall', [0.2, 0.8], { sway: 0.35 }),
  item('d4_09', '해송', 'tall', [0.3, 2.5], { sway: 0.1 }),
  item('d4_10', '연산호', 'tall', [0.1, 0.8], { sway: 0.3 }),

  item('d5_01', '해로동굴해면', 'floor', [0.15, 0.5], { ...UP, deep: true }),
  item('d5_02', '채찍산호', 'tall', [0.5, 3], { deep: true, sway: 0.4 }),
  item('d5_03', '대나무산호', 'tall', [0.5, 3], { deep: true, sway: 0.1 }),
  item('d5_04', '접시해면', 'floor', [0.3, 1.5], { ...UP, deep: true }),
  item('d5_05', '관해면 무리', 'floor', [0.3, 2], { ...UP, deep: true }),
  item('d5_06', '망간 덩이 무리', 'floor', [0.05, 0.3], { deep: true }),
  item('d5_07', '고래 뼈', 'floor', [8, 25], { deep: true }),
  item('d5_08', '열수 굴뚝', 'floor', [3, 40], { ...UP, deep: true }),
  item('d5_09', '베개 용암', 'floor', [2, 10], { deep: true }),
  item('d5_10', '심해 바다나리', 'tall', [0.3, 1.2], { deep: true, sway: 0.3 }),

  item('d6_01', '둥근 바위', 'rock', ROCK, { weight: STONE }),
  item('d6_02', '모난 바위', 'rock', ROCK, { weight: STONE }),
  item('d6_03', '납작 바위', 'rock', ROCK, { weight: STONE }),
  item('d6_04', '바위 무더기', 'rock', ROCK, { weight: STONE }),
  item('d6_05', '바위 기둥', 'rock', ROCK, { ...UP, weight: STONE * 0.6 }),
  item('d6_06', '아치 바위', 'rock', ROCK, { weight: STONE * 0.4 }),
  item('d6_07', '절벽 바위', 'rock', ROCK, { ...UP, weight: STONE * 0.6 }),
  item('d6_08', '뾰족 바위탑', 'rock', ROCK, { ...UP, weight: STONE * 0.5 }),
  item('d6_09', '해산 봉우리', 'rock', [20, 400], { ...UP, weight: STONE * 0.5 }),
  item('d6_10', '현무암 기둥 무리', 'rock', ROCK, { ...UP, weight: STONE * 0.4 }),

  item('d7_01', '큰 바다눈 덩이', 'float', [0.005, 0.05]),
  item('d7_02', '떠다니는 모자반 덩이', 'float', [0.3, 2]),
  item('d7_03', '떨어진 다시마 잎', 'float', [0.5, 3]),
  item('d7_04', '유목 토막', 'float', [0.5, 4]),
  item('d7_05', '낙엽', 'float', [0.05, 0.15]),
  item('d7_06', '해초 조각', 'float', [0.03, 0.3]),
  item('d7_07', '코코넛 열매', 'float', [0.15, 0.25]),
  item('d7_08', '해초 실 덩이', 'float', [0.01, 0.1]),

  item('d8_01', '유리병', 'floor', [0.25, 0.35], MAN),
  item('d8_02', '깡통', 'floor', [0.11, 0.13], MAN),
  item('d8_03', '고무장화', 'floor', [0.3, 0.4], MAN),
  item('d8_04', '플라스틱 양동이', 'floor', [0.3, 0.4], MAN),
  item('d8_05', '타이어', 'floor', [0.6, 0.75], MAN),
  item('d8_06', '밧줄 토막', 'floor', [0.4, 1], MAN),
  item('d8_07', '그물 조각', 'floor', [1, 4], MAN),
  item('d8_08', '쇠사슬', 'floor', [1, 5], MAN),
  item('d8_09', '닻', 'floor', [0.8, 2.5], MAN),
  item('d8_10', '등대 부표', 'floor', [1.5, 3], { ...MAN, ...UP }),

  item('d9_01', '가라앉은 나무배', 'floor', [3, 5], MAN),
  item('d9_02', '화물 컨테이너', 'floor', [6, 12.2], MAN),
  item('d9_03', '녹슨 자동차', 'floor', [4, 4.8], MAN),
  item('d9_04', '경비행기 잔해', 'floor', [7, 10], MAN),
  item('d9_05', '녹슨 대포', 'floor', [2, 3], MAN),
  item('d9_06', '해저 파이프 토막', 'floor', [5, 15], MAN),
];
