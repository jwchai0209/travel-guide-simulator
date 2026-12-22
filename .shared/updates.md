# 공유 지침 변경 기록

이 파일은 Claude Code와 Codex와 agy가 함께 읽는 공유 기록이다. 옛 항목의 Muse 언급은 기록이라 고치지 않았다.
지침이 바뀌면 날짜와 내용을 이 파일에 쌓는다.
작업 시작 시 이 파일을 먼저 읽는다.
최신 기록이 아래에 있다.

## 2026-12-13

공유 기록 방식을 시작했다.
장소 카드 아트 지침은 assets 폴더의 place-card-art-guide.md 에 있다.
기준 그림은 언덕 전망 카페 그림이다.
장소 카드는 짧은 루프 영상으로 만든다.
구역별 강조색은 항구 바다색, 구도심 붉은색, 해변 초록, 언덕 주황이다.
같은 인물과 같은 옷의 반복 등장은 금지한다.
시간대 느낌은 장소 성격에 맞춘다.

## 2026-12-15

Codex는 작업을 마칠 때마다 .report 폴더에 보고서를 쓰고, 커밋한 뒤 원격 저장소에 푸시한다.

## 2026-12-20

협업 규약을 .shared/workflow-protocol.md 로 정했다.
이 규약은 프로젝트 내용이 없는 공용 문서이다. 다른 저장소와 신규 저장소도 같은 문서를 쓴다.
Claude Code가 세션 지시서와 Codex 작업서의 초안을 .drafts 폴더에 쓴다.
Muse는 초안을 검수하고 보고서를 확인하고 대시보드를 갱신한다. Muse의 지침은 MUSE.md 에 있다.
사용자가 승인하면 초안을 .session_guide 또는 .codex_task 로 옮긴다. 승인 전에는 실행 폴더에 올리지 않는다.
Muse는 더 이상 세션 지시서를 올리지 않는다. 2026-12-11의 세션 가이드 규칙을 이 항목으로 바꾼다.
공유 기록 반영은 Claude Code가 한다. Muse는 내용을 확인한다.
2026-12-15의 Codex 커밋 규칙을 이 항목으로 바꾼다. Codex는 커밋과 푸시를 하지 않는다. 워크플로 단계가 한다.
Codex가 이미지 리소스를 만든다. PixelLab MCP를 쓸 수 있다. 정지 이미지를 Muse가 먼저 만든다는 규칙은 없어졌다.
Codex 워크플로는 모두 같은 concurrency 그룹을 쓴다.
Codex QA 워크플로는 Session Run 완료 신호로도 시작한다. 기본 토큰 푸시는 push 트리거를 시작하지 않기 때문이다.

## 2026-12-20 추가

대시보드는 저장소 안의 정적 페이지로 정했다. 스크립트가 .report 의 보고서를 읽어 자동으로 생성한다.
Muse는 대시보드를 손으로 갱신하지 않고 생성된 결과를 확인한다. 위 항목의 대시보드 갱신 문장을 이 항목으로 바꾼다.
루핑 이미지 금지 규칙은 없어졌다. Codex가 PixelLab으로 루핑 이미지도 다시 만든다. 품질을 확인해 보고서에 적는다.
루트 workflows 폴더의 사본을 삭제했다. 워크플로 파일은 .github/workflows 에만 둔다.
.codex_task 의 중복 작업서 minigame-images.md 를 삭제했다.

## 2026-12-21

대시보드를 만들었다. 개발 현황을 보는 내부 대시보드이고 배포하지 않는다.
위치는 .dashboard 이고 스크립트는 scripts/build-dashboard.mjs 이다. npm run dashboard 로 실행한다.
세션 보고서와 작업 보고서만 보여준다. QA 보고서는 넣지 않는다.
대시보드 전용 워크플로는 만들지 않았다. 보고서를 쓰는 쪽이 같은 커밋에서 대시보드를 다시 만든다.
Claude Code 는 CLAUDE.md 의 규칙대로 커밋 전에 실행한다. Codex 작업은 워크플로의 커밋 단계가 실행한다.

## 2026-12-21 추가

대시보드를 GitHub Pages로 따로 띄운다. 게임 배포(Vercel)와 섞지 않는다.
워크플로는 .github/workflows/dashboard-pages.yml 이다. .dashboard 의 index.html 만 올린다.
.dashboard 가 바뀌어 푸시되거나 Session Run 과 Codex Task 와 Claude Task 가 성공하면 갱신한다. 수동 실행도 된다.
올라가는 페이지의 보고서 링크는 GitHub 저장소의 .report 파일로 연결한다. 검색 엔진 제외 표시를 넣는다.
주소는 https://jwchai0209.github.io/travel-guide-simulator/ 이다.

## 2026-12-21 리소스 미리보기

리소스를 만들거나 바꾼 작업은 끝에 반드시 사용자에게 보여준다. 사용자는 주로 폰으로 본다.
규칙은 공용 규약의 리소스 미리보기 항목과 AGENTS.md 와 CLAUDE.md 에 적었다.
미리보기는 .preview/작업명-날짜 폴더에 올린다. 한 파일은 2MB 이하이고 한 작업은 20MB 이하이다.
GitHub Pages가 이 폴더를 읽어 미리보기 페이지를 만든다. 대시보드 첫 화면에 링크가 있다.
주소는 https://jwchai0209.github.io/travel-guide-simulator/preview/ 이다.
scripts/build-preview.mjs 가 페이지를 만든다. 생성물은 커밋하지 않고 Pages 배포 단계에서 만든다.
.preview 가 푸시되거나 Codex Task 가 끝나면 Pages가 갱신된다.
미리보기가 없는 리소스 작업은 끝난 것으로 보지 않는다.
공용 규약의 변경은 loa-opinion 과 staff-schedule 에는 아직 적용하지 않았다.

## 2026-12-21 협동 모션

손님 협동 모션 기획을 승인했다. 기획은 .drafts/coop-motion-plan.md 에 있다.
범위는 가족과 커플이다. 가이드 접촉 모션은 뺀다. P0를 먼저 한다.
장면 엔진 시제품을 만들었다. 장면 데이터는 src/data/scenes.json 이고 컴포넌트는 src/ui/Scene.tsx 이다.
주소에 page=scene을 붙이면 시제품 페이지가 열린다. 게임 화면에는 아직 연결하지 않았다.
검증기가 장면의 시트와 동작을 확인한다.
가족 새로 그리기 시험을 .codex_task/character-redraw-pilot-2026-12-21.md 로 올렸다. 호출 상한은 60회이다.

## 2026-12-21 캐릭터 전체 새로 그리기

캐릭터 전체를 콘셉트만 유지하고 새로 그리기로 정했다. 칸 크기는 256이다.
규격은 .shared/character-redraw-spec.md 이다. 모든 배치 작업서가 이 규격을 따른다.
모든 인물과 탈것은 완전한 오른쪽(3시 방향) 옆모습이다. 비스듬한 방향은 완료로 보지 않는다.
이미지는 인물 한 명당 무손실 WebP 아틀라스 한 장과 좌표표 JSON이다. 게임은 그 판에 나오는 것만 불러온다. 불러오는 코드는 그림이 끝난 뒤 별도 세션에서 만든다.
탈것 다섯 개를 범위에 넣었다. existing 계열 7개와 특수 모션 시트는 범위에서 뺐다.
호출 상한은 전체 670회이다. 사전 시험을 먼저 하고 배치마다 미리보기를 보고 승인한 뒤 다음으로 간다.

## 2026-12-21 캐릭터 새로 그리기 일시 중단

사전 시험은 통과했다. 가족 배치는 PixelLab 잔량 39.80단위가 모자라 생성 없이 중단됐다. 추가 크레딧은 없고 다음 갱신일은 2027-01-18이다.
사용자가 2027-01-18 갱신까지 대기하기로 정했다. 그동안 새 그림 작업은 하지 않고 코드 쪽 작업을 먼저 한다.
.codex_task 에 가족 작업서와 사전 시험 작업서가 남아 있다. 이 폴더에 파일을 올리거나 지우면 코덱스가 가장 최근 작업서를 다시 실행하니 건드리지 않는다. 다시 실행하면 PixelLab 단위가 들거나 같은 이유로 멈춘다.
PixelLab 요금은 호출 수가 아니라 단위이다. v3 256 인물 한 명의 시작 자세가 9단위이다. 상한 기준은 갱신 뒤 비용표를 조사해 단위로 바꾼다.
승인된 내용은 그대로 유지한다. 호출 상한 670회와 변형 모두 새로 그리기와 existing 계열 제외와 무손실 WebP 아틀라스이다.

## 2026-12-21 마일스톤 승인

마일스톤 구성을 승인했다. 기준 문서는 .shared/milestones.md 이다. CLAUDE.md 의 마일스톤 표기를 이 문서를 가리키게 바꿨다.
테스트 페이지는 M4에 도달할 때 운영에서 뺀다.
미니게임 확정표 .shared/minigame-confirmed.md 를 현재 구현에 맞춰 다시 썼다.
구현된 시스템과 콘텐츠의 기획서는 .shared/game-design-spec.md 이다.

## 2026-12-22 결정과 변경

한 판 길이 목표를 5분으로 정했다. CLAUDE.md 와 플레이테스트 문서에 반영했다.
점수는 0 아래로 내려가지 않는다. 최저점은 balance.json 의 settlement.minScore 이다.
미니게임은 손님 체력이 최소 비율 이상일 때만 발동한다. 값은 balance.json 의 minigames.minStaminaRatio 이다.
태그 식별자를 영문으로 바꿨다. 옛 저장은 쓰지 않는다.
화면 배치 수치와 방향표를 src/data/layout.json 과 spriteFacing.json 으로 옮겼다.
후보 도시는 .shared/candidate-cities.md 로 관리한다.
마일스톤에 M3.7a와 M3.10과 M3.11과 M3.12를 추가했다. 기획 초안은 .drafts 에 있다.

## 2026-12-22 두 번째 변경

미니게임 발동 체력 조건을 없앴다. 장소 도착 시 체력 비율이 낮으면 점수에 불이익 계수를 곱한다. 값은 balance.json 의 minigames.fullRatio 와 minFactor 이다. 위 한 줄(최소 비율 이상일 때만 발동)은 이 변경으로 대체되었다.
한 판 5분은 일정 설계를 포함한 전체 시간이다.
저장 버전 1은 읽을 때 한글 태그를 영문으로 바꿔 버전 2로 올린다. 옛 저장도 이어하기가 된다.
평판은 한 판 한 판의 기록이다. 평판으로 경험치를 주고 업적과 잇는다. 기획은 .drafts/growth-system-plan.md 이다.
후보 도시 10곳과 산골 마을 장소 후보를 .shared/candidate-cities.md 에 옮겼다.
화면 문구와 간격과 리소스 현황은 .shared/screen-inventory.md 이다. npm run screen-doc 으로 만든다.

## 2026-12-22 세 번째 변경

Muse 검수를 뺐다. 사용자가 정했다. 기획 초안은 Claude Code가 쓰고 사용자가 승인한다. CLAUDE.md 의 해당 두 줄을 고쳤다. MUSE.md 와 AGENTS.md 와 .shared/workflow-protocol.md 에 Muse 검수 단계가 남아 있다. 이 문서들은 아직 고치지 않았다.
성장 기획을 크게 바꿨다. 가이드비는 인당 고정비에 등급별 팁이다. 아이템은 횟수제이고 사용자가 고른다. 최대 레벨 30. 사무실과 적금과 업적 수집을 넣었다.
계정은 구글 로그인만 하고 Firebase를 쓴다. 게스트 플레이는 만들지 않는다.
이벤트 대화는 줄 수를 늘릴 수 있는 구조로 바꿨다.

## 2026-12-22 네 번째 변경

Muse를 없앴다. 사용자가 정했다. MUSE.md 와 템플릿의 MUSE.md 를 지웠고 규약과 초안과 CLAUDE.md 에서 Muse 문장을 뺐다. 위 옛 항목은 기록이라 남겼다.
(철회됨. 아래 다섯 번째 변경) Gemini를 이미지 리소스 담당으로 넣었다. .gemini_task 에 작업서를 올리면 Gemini Task 워크플로가 그림을 만든다. 같은 concurrency 그룹을 쓴다. 형식은 .shared/gemini-task-format.md 이다. 시크릿 GEMINI_API_KEY 가 필요하다.
사무실은 사무실 단계별 전체 배경과 영역별 그림을 따로 둔다. 파일 이름은 src/data/office.json 이다.
미니게임은 횟수 제한이 없다. 체력 비율 단계로 점수 계수(1배와 0.8배와 0.5배)를 곱하고 체력 0 이하는 점수가 없다.
스타일은 src/styles 의 세 파일로 나뉘었다.

## 2026-12-22 다섯 번째 변경

Gemini 슬롯을 철회했다. 한도 때문에 쓰지 못한다고 사용자가 정했다. 워크플로와 스크립트와 형식 문서를 지웠다. 이미지 리소스는 기존처럼 Codex가 만든다.
원본 그림(assets)을 게임용 폴더(src/assets)로 자동 반영하는 Asset Sync 워크플로를 넣었다. 규칙은 src/data/assetSync.json 이고 스크립트는 scripts/sync-assets.mjs 이다. 어떤 모델이 만든 그림이든 같다. assets 에 푸시하거나 Codex 작업이 끝나면 돈다. png 와 jpg 는 webp 로 바꾸고 폭을 줄인다. 손으로는 npm run sync-assets 이다.
