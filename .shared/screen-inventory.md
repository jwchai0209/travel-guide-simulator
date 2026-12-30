# 화면 문구와 간격과 리소스 현황

이 문서는 scripts/build-screen-inventory.mjs 가 만든다. 손으로 고치지 않는다. 다시 만들려면 npm run screen-doc 을 실행한다.
기준은 src/strings/ko 와 src/styles 와 assets 폴더이다.

## 1. 화면별 문구

| 화면 | 문구 수 | 글자 수 | 키 묶음 | 주요 파일 |
|---|---:|---:|---|---|
| 제목 | 17 | 230 | ui.start ui.app ui.save ui.error | src/App.tsx src/CityReel.tsx |
| 사무실 | 11 | 83 | ui.office | src/OfficeScreen.tsx |
| 손님 등장과 의뢰서 | 32 | 486 | ui.guest ui.proposal | src/App.tsx src/TicketCard.tsx |
| 도시 고르기 | 13 | 150 | ui.city | src/App.tsx |
| 일정 설계 | 186 | 3825 | ui.planner ui.warn ui.budget ui.daypart ui.area ui.tag | src/PlannerScreen.tsx src/DayTimeline.tsx src/PuzzleMap.tsx |
| 가이드 진행 | 130 | 2388 | ui.guide ui.map ui.hud ui.event ui.scene ui.notice | src/GuideScreen.tsx src/GuideMapWalk.tsx src/ScenePage.tsx |
| 정산 | 31 | 574 | ui.summary | src/SummaryScreen.tsx |
| 비교 | 6 | 121 | ui.compare | src/CompareScreen.tsx |
| 공통 | 6 | 23 | ui.common ui.gauge | src/Gauge.tsx |
| 개발용 시험 화면 | 60 | 1001 | ui.test | src/TestPage.tsx |
| 분류 안 됨 | 101 | 1344 | ui.frame ui.cue ui.talk ui.rush ui.talkdlg ui.hint ui.growth ui.flow ui.prefbar ui.dock | |
| 미니게임 (minigame.json) | 110 | 2209 | minigame | src/MiniGame.tsx src/SeafoodFind.tsx src/GuideScreen.tsx |
| 대화 (dialogue.json) | 436 | 7769 | dialogue | src/GuideScreen.tsx |

합계는 ui 593개와 minigame 110개와 dialogue 436개이다.

### 긴 문구 상위 10

좁은 화면에서 줄바꿈과 잘림을 점검할 대상이다.

| 키 | 글자 수 |
|---|---:|
| minigame.tracking.rule | 156 |
| ui.planner.table_hint | 131 |
| ui.planner.lodging_total_note | 124 |
| ui.notice.flight_departure | 115 |
| minigame.balance.rule | 115 |
| ui.notice.flight_arrival | 107 |
| ui.planner.map_hint | 105 |
| ui.planner.last_day_note | 102 |
| ui.planner.map_legend | 96 |
| ui.planner.highlight_hint | 95 |

## 2. 간격과 스타일

스타일은 src/styles 의 공통과 일정 설계와 가이드 진행 세 파일과 src/office.css 이다. 1420줄이다. 변수 51개를 정의했고 var() 사용은 596번이다. 색 글자값(#...)은 94종이다.
간격과 크기는 대부분 CSS 안에 값이 그대로 적혀 있다. 표로 뺀 것은 변수로 정의된 값뿐이다.

| 항목 | 많이 쓰는 값 (횟수) |
|---|---|
| padding | 8px (43), 6px (37), 10px (33), 4px (28), 12px (13), 2px (11), 14px (8), 16px (5), 3px (4), 9px (3), 24px (3), 18px (2) |
| margin | 8px (25), 4px (19), 6px (14), 2px (8), -3px (5), 10px (4), 3px (3), -14px (1), 14px (1), 26px (1), -26px (1), -2px (1) |
| gap | 6px (52), 8px (38), 4px (23), 10px (22), 2px (16), 12px (13), 7px (1), 16px (1), 14px (1), 3px (1), 1px (1) |
| font-size | 11px (5), 13px (3), 15px (2), 12px (2), 14px (1), 9px (1), 24px (1), 20px (1), 26px (1), 38px (1), 17px (1) |
| border-radius | 10px (30), 8px (20), 12px (20), 6px (16), 999px (10), 4px (3), 14px (3), 99px (2), 7px (2), 5px (1) |

서로 다른 px 값의 종류는 padding 17종, margin 13종, gap 11종, font-size 11종, border-radius 10종이다.
값의 종류가 많을수록 화면마다 간격이 조금씩 달라 보인다. 간격 단계(예: 4와 8와 12와 16와 24)를 표로 정하고 변수로 바꾸면 줄일 수 있다. 이 작업은 하지 않았다. 사용자의 결정이 필요하다.

### 화면 크기 분기(media query)

- (max-width: 599px)
- (max-width: 899px)
- (max-width: 1199px)
- (min-width: 900px)
- (prefers-reduced-motion: reduce)
- (max-width: 699px)
- (max-height: 460px)
- (min-width: 640px)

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
| --trust-a | 360deg |

## 3. 리소스 현황

빌드에 들어가는 그림은 src/assets 아래이다. assets 폴더는 원본과 작업 중인 그림이고 배포에 들어가지 않는다.

### src/assets

파일 264개이고 54.4MB이다.

| 폴더 | 파일 수 | 크기(MB) | 형식 |
|---|---:|---:|---|
| characters | 21 | 25.7 | webp 21 |
| minigame | 109 | 11.7 | webp 109 |
| comparison | 4 | 6.5 | png 2, webp 2 |
| map | 2 | 3.5 | webp 1, svg 1 |
| dialogue | 76 | 3.4 | webp 76 |
| office | 15 | 2.8 |  1, webp 14 |
| ui | 34 | 0.4 | png 31, webp 3 |
| places | 3 | 0.3 |  1, mp4 1, webp 1 |

### assets

파일 1032개이고 294.1MB이다.

| 폴더 | 파일 수 | 크기(MB) | 형식 |
|---|---:|---:|---|
| character | 90 | 105.5 | webp 90 |
| mihang | 65 | 71.7 | webp 65 |
| office | 14 | 25.3 | png 14 |
| dialogue | 76 | 19.8 | png 76 |
| map | 65 | 16.6 | webp 2, png 63 |
| minigame | 129 | 13.9 | webp 123, png 6 |
| (바로 아래) | 3 | 7.6 | webp 1, mp4 1, md 1 |
| comparison | 2 | 6.2 | png 1, webp 1 |
| lodging | 4 | 5.6 | png 4 |
| npc | 4 | 4.2 | png 4 |
| minigame-resources | 138 | 3.6 | png 55, svg 82, json 1 |
| transport | 4 | 3.6 | png 4 |
| sprite | 288 | 3.2 | png 288 |
| sprite-reference | 74 | 2.7 | png 74 |
| place | 2 | 2.1 | mp4 1, webp 1 |
| concept | 2 | 1.3 | webp 2 |
| ui | 37 | 0.4 | png 31, webp 3, svg 3 |
| redraw-test | 25 | 0.3 | json 1, png 15, webp 9 |
| korean-city | 6 | 0.2 | webp 6 |
| redraw | 4 | 0.1 | json 1, webp 2, png 1 |

### 저장소 루트의 그림 파일

루트에 놓인 그림은 참고 이미지이다. 위치를 assets 아래로 옮길지 정해야 한다.

- media-generation-city-mihang-pixel-flat-0-e76134de-265e-42ae-b075-ddb984624e84.webp (0.5MB)
- media-generation-mihang-pixel-flat-hybrid-sampl-0-d1f30b09-19d8-4fcd-a04b-acc3324fb7c8.webp (0.4MB)

