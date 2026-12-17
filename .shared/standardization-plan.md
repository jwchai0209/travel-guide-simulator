# 게임 스트링과 리소스 규격화 계획

목표는 도시가 늘어도 같은 방식으로 제작하는 것이다.
스트링과 리소스를 코드에서 분리한다.
식별자는 영문 소문자와 하이픈으로 쓴다.
표시 이름은 스트링 파일에서 관리한다.

## 확인한 현재 상태

2026년 12월 17일 아침에 저장소를 확인했다.
데이터는 이미 `src/data` 아래에 JSON 파일 10개로 나뉘어 있다.
대상은 도시와 구역과 장소와 숙소와 손님과 이벤트와 리뷰와 항공편과 교통과 지도 구역이다.
각 JSON 옆에 TypeScript 파일이 함께 있다.
그래서 처음부터 새로 만드는 작업이 아니다.
기존 구조에 식별자와 검증 규칙을 입히는 작업이다.

문제가 확인된 곳은 아래와 같다.

- 저장소 맨 위에 이미지 파일 2장이 따로 있다.
- `assets` 폴더 바로 아래에 언덕 전망 카페 파일이 따로 있다.
- 미니게임 폴더와 미니게임 리소스 폴더는 장소 이름이 한글 폴더명이다.
- 지도 좌표는 1000 곱하기 640 기준이고 지도 이미지는 1792 곱하기 1344이다.
- 세션 43에서 미니게임 리소스 적용이 부분 완료로 끝났다.

## 먼저 정할 결정 4가지

추천안은 아래와 같다.
이견이 없으면 추천안대로 진행한다.

1. 식별자는 영문 소문자와 하이픈으로 쓴다.
2. 스트링 분리는 화면 문구부터 하고 데이터 문구는 다음 순서로 한다.
3. 한글 폴더명은 이름 변경 세션에서 한 번에 바꾼다.
4. 좌표는 0에서 1 사이 값으로 쓰고 기준 이미지 크기를 함께 기록한다.

## 식별자 규칙

식별자는 한 번 정하면 바꾸지 않는다.
표시 이름이 바뀌어도 식별자는 그대로 둔다.
파일명과 폴더명에는 식별자만 쓴다.
한글은 표시 이름에만 쓴다.

구역 식별자는 아래와 같다.

| 표시 이름 | 식별자 |
| --- | --- |
| 항구 | harbor |
| 구도심 | oldtown |
| 해변 | beach |
| 언덕 | hill |

장소 식별자 초안은 아래와 같다.

| 표시 이름 | 식별자 |
| --- | --- |
| 미항 수산시장 | fish-market |
| 등대 전망대 | lighthouse-observatory |
| 파도 해변 산책로 | wave-beach-walk |
| 구도심 카페거리 | oldtown-cafe-street |
| 미항 역사박물관 | history-museum |
| 항구 유람선 선착장 | harbor-cruise-pier |
| 새벽 어시장 투어 | dawn-fish-market-tour |
| 언덕 전망 카페 | hill-view-cafe |
| 전통시장 먹거리 골목 | traditional-market-food-alley |
| 해안 자전거길 | coastal-bike-road |
| 어린이 해양체험관 | kids-marine-center |
| 미항 야시장 | night-market |
| 항구 해산물 식당거리 | harbor-seafood-street |
| 요트 선착장 | yacht-pier |
| 구도심 골목 투어 | oldtown-alley-tour |
| 해변 카페 | beach-cafe |
| 전망 열차 | view-train |
| 어촌 마을 산책 | fishing-village-walk |
| 소금 창고 갤러리 | salt-warehouse-gallery |
| 밤바다 산책로 | night-sea-walk |

숙소 식별자는 구역과 종류를 붙여서 쓴다.
예를 들면 `harbor-guesthouse`와 `beach-resort`이다.
손님과 이벤트와 미니게임도 같은 규칙을 쓴다.

## 스트링 규격

스트링은 미니게임과 다이얼로그와 UI 스트링으로 나눈다.
필요하면 더 나눈다.
이미지도 동일하게 나눈다.
이번 세션은 UI 스트링만 채운다.
미니게임 스트링과 다이얼로그 스트링은 이번 세션에서 채우지 않는다.
다만 폴더 구조는 세 분류가 모두 들어갈 수 있게 만든다.

파일 위치는 `src/strings/<언어>/<분류>.json`이다. 분류 파일은 `ui.json`과 `minigame.json`과 `dialogue.json`이다.
키는 분류 이름으로 시작한다. 코드는 `src/strings/index.ts`의 `t(키, 변수)`로 문구를 가져온다.

스트링은 언어별 파일로 나눈다.
키 이름은 화면과 용도를 알 수 있게 쓴다.
변수 자리는 이름으로 표시한다.
복수형과 조사 처리는 코드에서 하지 않는다.
문장 전체를 스트링으로 관리한다.

키 이름 예시는 아래와 같다.

- `ui.planner.title`
- `place.mihang.fish-market.name`
- `place.mihang.fish-market.description`
- `event.mihang.rainy-day.title`
- `review.mihang.good-food.text`

## 리소스 규격

리소스는 도시 식별자 아래에 모은다.
경로 예시는 아래와 같다.

- `assets/cities/mihang/map/map.webp`
- `assets/cities/mihang/places/fish-market/key.webp`
- `assets/cities/mihang/places/fish-market/still.webp`
- `assets/cities/mihang/places/fish-market/loop.mp4`
- `assets/cities/mihang/places/fish-market/icon.webp`
- `assets/cities/mihang/lodgings/harbor-guesthouse/key.webp`
- `assets/minigames/fish-market/gauge.svg`
- `assets/characters/father/winter-casual-standing.webp`

저장소 맨 위와 `assets` 바로 아래에는 파일을 두지 않는다.
파일이 없을 때는 대체 이미지를 쓴다.
대체 이미지를 쓴 사실은 검증 결과에 남긴다.

## 데이터 규격

장소 데이터 항목을 정한다.
숙소 데이터 항목을 정한다.
손님 데이터 항목을 정한다.
이벤트 데이터 항목을 정한다.
좌표는 0에서 1 사이 값으로 쓴다.
좌표 기준 이미지 크기를 함께 기록한다.
데이터에는 표시 이름 대신 스트링 키를 쓴다.
데이터에는 파일 경로 대신 리소스 식별자를 쓴다.

## 검증 규격

검증 스크립트는 `scripts/validate-content.ts`로 만든다.
빌드 전에 검사한다.
검사 항목은 아래와 같다.

- 중복 식별자가 있는가
- 빠진 스트링 키가 있는가
- 빠진 리소스 파일이 있는가
- 좌표가 0에서 1 사이인가
- 파일명과 폴더명에 한글이 있는가
- 정해진 폴더 밖에 이미지 파일이 있는가

검사에 실패하면 빌드를 멈춘다.
실패 항목은 파일 경로와 함께 출력한다.

## 적용 순서

세션 단위로 나눠서 적용한다.
한 세션에서 한 종류만 바꾼다.
문제가 생기면 그 세션만 되돌린다.

1. 식별자 표 확정과 검증 스크립트 제작을 한다.
2. 화면 문구를 스트링 파일로 분리한다.
3. 장소와 숙소와 손님 문구를 스트링 파일로 분리한다.
4. 이벤트와 리뷰 문구를 스트링 파일로 분리한다.
5. 지도와 장소와 숙소 리소스 경로를 바꾼다.
6. 미니게임 리소스 경로를 바꾼다.
7. 캐릭터 리소스 경로를 바꾼다.

파일 이름 변경은 클로드 코드 세션에서 한다.
바이너리 파일 이동을 사용자가 직접 하지 않는다.

## 순서에 대한 제안

식별자 표와 검증 스크립트는 다음 세션 전에 하는 것이 좋다.
미니게임 리소스를 게임에 적용하기 전에 경로가 확정되어야 한다.
경로가 확정되지 않으면 세션 43처럼 부분 완료가 반복될 수 있다.
나머지 스트링 분리는 미니게임 적용 뒤에 해도 된다.
다음 도시는 같은 규격으로 제작한다.
