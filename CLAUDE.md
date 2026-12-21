# 행성 포식자

심해 미생물에서 은하를 삼키는 포식자까지 자라는 2D 성장 게임. 빌드 없이 도는 순수 JS 모듈 + canvas, 그림과 소리 모두 코드로 만든다.

- 배포: https://minaritime.github.io/planet-devourer/ (공개 저장소 `minaritime/planet-devourer`, main 루트). 이 폴더에 `.git`을 만들지 말고 임시 폴더에 clone 해서 덮어쓴 뒤 push.
- 시험용 주소: `?all` 모든 지역 열기, `?test` 자동 시험용(`window.__test`), `tests/gallery.html` 그림 모음(`?mode=danger`, `?view=players`)
- 테스트: `npm test`

## 고칠 곳
| 바꿀 것 | 파일 |
|---|---|
| 지역별 크기, 먹이, 주인, 위협 | `js/data/regions.js` |
| 먹이의 이름, 빠르기, 무기 | `js/data/creatures.js` |
| 성장 속도, 이동 속도, 먹이 수 | `js/data/balance.js` |
| 3종의 능력, 체력, 속도, 엔딩 글 | `js/data/species.js` |
| 지역 장치(물기둥, 해류, 물살, 가로등, 중력, 열기, 블랙홀) | `js/game/mechanics.js` |

## 규칙
- 지금 단계까지의 먹이는 먹고, 다음 단계의 먹이는 위협이다. 붉은 테두리 = 위험, 어둡게 = 아직 못 먹는 물건.
- 한 단계마다 몸이 1.7배. 실제 크기 비율이 아니라 보기 좋은 비율이고, 화면의 숫자만 실제 단위다.
- 지역의 주인은 4단계를 다 채워야 먹을 수 있고, 먹으면 다음 지역으로 간다. 큰 변신은 5번(form 0~4).
- 편모충의 돌진은 큰 상대를 죽이지 않고 쫓아내기만 한다(사용자 결정). 같은 상대를 연달아 겁주면 효과가 짧아진다.
- 사람도 먹이다(사용자 결정). 피는 그리지 않고 빛 알갱이로 흩어진다.
- 저장: localStorage `planet-devourer-v1`, 미생물마다 한 칸, 단계가 오를 때와 5초마다.
