# 화면 문구와 간격과 리소스 현황

이 문서는 scripts/build-screen-inventory.mjs 가 만든다. 손으로 고치지 않는다. 다시 만들려면 npm run screen-doc 을 실행한다.
기준은 src/strings/ko 와 src/styles 와 assets 폴더이다.

## 1. 화면별 문구

| 화면 | 문구 수 | 글자 수 | 키 묶음 | 주요 파일 |
|---|---:|---:|---|---|
| 제목 | 18 | 244 | ui.start ui.app ui.save ui.error | src/App.tsx src/CityReel.tsx |
| 사무실 | 12 | 88 | ui.office | src/OfficeScreen.tsx |
| 손님 등장과 의뢰서 | 32 | 538 | ui.guest ui.proposal | src/App.tsx src/TicketCard.tsx |
| 도시 고르기 | 13 | 150 | ui.city | src/App.tsx |
| 일정 설계 | 182 | 3688 | ui.planner ui.warn ui.budget ui.daypart ui.area ui.tag | src/PlannerScreen.tsx src/DayTimeline.tsx src/PuzzleMap.tsx |
| 가이드 진행 | 119 | 2349 | ui.guide ui.map ui.hud ui.event ui.scene ui.notice | src/GuideScreen.tsx src/GuideMapWalk.tsx src/ScenePage.tsx |
| 정산 | 30 | 570 | ui.summary | src/SummaryScreen.tsx |
| 비교 | 7 | 127 | ui.compare | src/CompareScreen.tsx |
| 공통 | 6 | 23 | ui.common ui.gauge | src/Gauge.tsx |
| 개발용 시험 화면 | 55 | 960 | ui.test | src/TestPage.tsx |
| 분류 안 됨 | 56 | 811 | ui.hint ui.growth ui.flow ui.talk | |
| 미니게임 (minigame.json) | 100 | 1629 | minigame | src/MiniGame.tsx src/SeafoodFind.tsx src/GuideScreen.tsx |
| 대화 (dialogue.json) | 98 | 2296 | dialogue | src/GuideScreen.tsx |

합계는 ui 530개와 minigame 100개와 dialogue 98개이다.

### 긴 문구 상위 10

좁은 화면에서 줄바꿈과 잘림을 점검할 대상이다.

| 키 | 글자 수 |
|---|---:|
| ui.planner.lodging_total_note | 124 |
| ui.planner.map_hint | 123 |
| ui.planner.table_hint | 118 |
| ui.notice.flight_departure | 115 |
| ui.notice.flight_arrival | 107 |
| ui.planner.last_day_note | 102 |
| ui.planner.map_legend | 96 |
| ui.planner.map_lodging_legend | 90 |
| ui.guide.status_satisfaction | 83 |
| ui.notice.overlap | 79 |

## 2. 간격과 스타일

스타일은 src/styles 의 공통과 일정 설계와 가이드 진행 세 파일과 src/office.css 이다. 1177줄이다. 변수 50개를 정의했고 var() 사용은 508번이다. 색 글자값(#...)은 69종이다.
간격과 크기는 대부분 CSS 안에 값이 그대로 적혀 있다. 표로 뺀 것은 변수로 정의된 값뿐이다.

| 항목 | 많이 쓰는 값 (횟수) |
|---|---|
| padding | 8px (28), 6px (25), 10px (20), 4px (15), 12px (10), 2px (8), 14px (6), 16px (5), 9px (3), 3px (2), 24px (2), 18px (2) |
| margin | 8px (23), 4px (16), 6px (10), 2px (7), -3px (4), 3px (3), 10px (3), -14px (1), 14px (1), 26px (1), -26px (1) |
| gap | 6px (37), 8px (29), 10px (19), 4px (18), 2px (14), 12px (12), 7px (1), 16px (1), 14px (1), 3px (1) |
| font-size | 11px (5), 13px (3), 15px (2), 12px (2), 14px (1), 9px (1), 24px (1), 20px (1), 26px (1), 38px (1), 17px (1), 19px (1) |
| border-radius | 10px (20), 6px (16), 8px (14), 12px (10), 4px (3), 99px (2), 7px (2), 999px (1), 5px (1), 14px (1) |

서로 다른 px 값의 종류는 padding 16종, margin 11종, gap 10종, font-size 12종, border-radius 10종이다.
값의 종류가 많을수록 화면마다 간격이 조금씩 달라 보인다. 간격 단계(예: 4와 8와 12와 16와 24)를 표로 정하고 변수로 바꾸면 줄일 수 있다. 이 작업은 하지 않았다. 사용자의 결정이 필요하다.

### 화면 크기 분기(media query)

- (max-width: 599px)
- (max-width: 899px)
- (max-width: 1199px)
- (min-width: 900px)
- (prefers-reduced-motion: reduce)
- (max-width: 699px)

### 변수로 정의된 값

| 변수 | 값 |
|---|---|
| --dialog-width | 400px |
| --dialog-pad | 10px |
| --dialog-gap | 6px |
| --sea-900 | #0a3247 |
| --sea-800 | #0d3b4c |
| --sea-700 | #14607a |
| --sea-600 | #1b7f8e |
| --sea-500 | #2e7d94 |
| --sea-ring | #1d5a70 |
| --sea-300 | #bfe3ec |
| --cream | #fdf6e9 |
| --cream-2 | #f3e9d2 |
| --cream-3 | #e8ddc8 |
| --orange | #f4a259 |
| --orange-2 | #e76f51 |
| --orange-ink | #3a2408 |
| --green | #5b8e7d |
| --olive | #8a9a5b |
| --red | #bc4b51 |
| --red-2 | #7d3c4a |
| --ink | #21323a |
| --ink-soft | #5a6b72 |
| --night | #061f2c |
| --glass | rgba(8, 42, 56, 0.55) |
| --glass-line | rgba(253, 246, 233, 0.25) |
| --glass-soft | rgba(253, 246, 233, 0.14) |
| --button-shadow | rgba(58, 36, 8, 0.5) |
| --drop-shadow | rgba(0, 0, 0, 0.35) |
| --float-shadow | rgba(0, 0, 0, 0.4) |
| --chip-shade | rgba(0, 0, 0, 0.22) |
| --cream-faint | rgba(253, 246, 233, 0.08) |
| --art-label | rgba(10, 50, 71, 0.75) |
| --warn-amber | #9a5a12 |
| --clock-face | var(--sea-900) |
| --clock-line | var(--sea-500) |
| --clock-day | var(--sea-300) |
| --clock-travel | #6f8c99 |
| --clock-plane | #3b5361 |
| --radius | 14px |
| --radius-sm | 12px |
| --font | 'Pretendard', 'Noto Sans KR', 'Malgun Gothic', 'Apple SD Gothic Neo', system-ui, sans-serif |
| --tone | var(--sea-500) |
| --tone-a | var(--sea-500) |
| --tone-b | var(--sea-700) |
| --sprite-unit | 288px |
| --u | min(var(--sprite-unit), calc(var(--party-fit, 92vw) * 1.2 / var(--sum, 1))) |
| --party-fit | 80vw |
| --guide-top-offset | 56px |
| --guide-bottom-offset | 170px |
| --topbar-h | 58px |

## 3. 리소스 현황

빌드에 들어가는 그림은 src/assets 아래이다. assets 폴더는 원본과 작업 중인 그림이고 배포에 들어가지 않는다.

### src/assets

파일 79개이고 39.3MB이다.

| 폴더 | 파일 수 | 크기(MB) | 형식 |
|---|---:|---:|---|
| characters | 21 | 25.7 | webp 21 |
| comparison | 4 | 6.5 | png 2, webp 2 |
| map | 2 | 3.5 | webp 1, svg 1 |
| office | 15 | 2.8 |  1, webp 14 |
| ui | 34 | 0.4 | png 31, webp 3 |
| places | 3 | 0.3 |  1, mp4 1, webp 1 |

### assets

파일 847개이고 262.5MB이다.

| 폴더 | 파일 수 | 크기(MB) | 형식 |
|---|---:|---:|---|
| character | 90 | 105.5 | webp 90 |
| mihang | 65 | 71.7 | webp 65 |
| office | 14 | 25.3 | png 14 |
| map | 65 | 16.6 | webp 2, png 63 |
| (바로 아래) | 3 | 7.6 | webp 1, mp4 1, md 1 |
| comparison | 2 | 6.2 | png 1, webp 1 |
| lodging | 4 | 5.6 | png 4 |
| npc | 4 | 4.2 | png 4 |
| minigame-resources | 138 | 3.6 | png 55, svg 82, json 1 |
| transport | 4 | 3.6 | png 4 |
| sprite | 288 | 3.2 | png 288 |
| sprite-reference | 74 | 2.7 | png 74 |
| place | 2 | 2.1 | mp4 1, webp 1 |
| minigame | 20 | 2.1 | webp 20 |
| concept | 2 | 1.3 | webp 2 |
| ui | 37 | 0.4 | png 31, webp 3, svg 3 |
| redraw-test | 25 | 0.3 | json 1, png 15, webp 9 |
| korean-city | 6 | 0.2 | webp 6 |
| redraw | 4 | 0.1 | json 1, webp 2, png 1 |

### 저장소 루트의 그림 파일

루트에 놓인 그림은 참고 이미지이다. 위치를 assets 아래로 옮길지 정해야 한다.

- media-generation-city-mihang-pixel-flat-0-e76134de-265e-42ae-b075-ddb984624e84.webp (0.5MB)
- media-generation-mihang-pixel-flat-hybrid-sampl-0-d1f30b09-19d8-4fcd-a04b-acc3324fb7c8.webp (0.4MB)

