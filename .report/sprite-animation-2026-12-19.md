# 스프라이트 애니메이션 제작 보류

Git 추가 기록 37e92fd의 작업 지시서 `.codex_task/sprite-animation-2026-12-19.md` 기준이다. HEAD와 로컬 origin/main이 일치한다. Git 메타데이터 쓰기 제한과 원격 DNS 오류로 최신 원격 상태는 확인하지 못했다.

PNG 74장 모두 256×256 RGB이며 알파 채널이 없다. 출력 시 투명 배경을 지정하고 검증해야 한다.

## 진행 결과

현재 세션에서 codex mcp list에 등록된 서버가 없고 PixelLab 도구와 PIXELLAB_API_TOKEN 환경 변수도 확인되지 않았다. 모든 대상은 이 공통 사유로 제출 전에 보류됐다. 생성 요청 0건, 생성 사용량 0회, 저장 결과 0개다. 계정 잔액은 조회하지 못했다.

이번 실행은 GITHUB_WORKFLOW_REF 기준 .github/workflows/codex-task.yml이다. 두 워크플로의 표시 이름이 Codex Task로 같다. .github/workflows/codex-task-pixellab.yml에서 PIXELLAB_API_TOKEN 시크릿 주입 및 MCP 등록을 확인한 뒤 해당 파일로 재실행한다. 인물별로 한 장씩 제출하고 전체 걷기를 완료한 뒤 말하기·기쁨·실망을 진행한다. 결과 경로는 assets/sprite/<파일명에서 확장자를 뺀 이름>/이다.

## 미실행 대상

| 레퍼런스 | 대기 동작 |
|---|---|
| couple-f-01.png | 걷기·말하기·기쁨·실망 |
| couple-f-02.png | 걷기·말하기·기쁨·실망 |
| couple-f-03.png | 걷기·말하기·기쁨·실망 |
| couple-f-04.png | 걷기·말하기·기쁨·실망 |
| couple-m-01.png | 걷기·말하기·기쁨·실망 |
| couple-m-02.png | 걷기·말하기·기쁨·실망 |
| couple-m-03.png | 걷기·말하기·기쁨·실망 |
| couple-m-04.png | 걷기·말하기·기쁨·실망 |
| existing-couple-f.png | 걷기·말하기·기쁨·실망 |
| existing-couple-m.png | 걷기·말하기·기쁨·실망 |
| existing-dad.png | 걷기·말하기·기쁨·실망 |
| existing-kid.png | 걷기·말하기·기쁨·실망 |
| existing-mom.png | 걷기·말하기·기쁨·실망 |
| existing-solo-f.png | 걷기·말하기·기쁨·실망 |
| existing-solo-m.png | 걷기·말하기·기쁨·실망 |
| family-dad-01.png | 걷기·말하기·기쁨·실망 |
| family-dad-02.png | 걷기·말하기·기쁨·실망 |
| family-dad-03.png | 걷기·말하기·기쁨·실망 |
| family-dad-04.png | 걷기·말하기·기쁨·실망 |
| family-kid-01.png | 걷기·말하기·기쁨·실망 |
| family-kid-02.png | 걷기·말하기·기쁨·실망 |
| family-kid-03.png | 걷기·말하기·기쁨·실망 |
| family-kid-04.png | 걷기·말하기·기쁨·실망 |
| family-mom-01.png | 걷기·말하기·기쁨·실망 |
| family-mom-02.png | 걷기·말하기·기쁨·실망 |
| family-mom-03.png | 걷기·말하기·기쁨·실망 |
| family-mom-04.png | 걷기·말하기·기쁨·실망 |
| fickle-01.png | 걷기·말하기·기쁨·실망 |
| fickle-02.png | 걷기·말하기·기쁨·실망 |
| fickle-03.png | 걷기·말하기·기쁨·실망 |
| fickle-04.png | 걷기·말하기·기쁨·실망 |
| guest-new-01.png | 걷기·말하기·기쁨·실망 |
| guest-new-02.png | 걷기·말하기·기쁨·실망 |
| guest-new-03.png | 걷기·말하기·기쁨·실망 |
| guest-new-04.png | 걷기·말하기·기쁨·실망 |
| guest-new-05.png | 걷기·말하기·기쁨·실망 |
| guest-new-06.png | 걷기·말하기·기쁨·실망 |
| guest-new-07.png | 걷기·말하기·기쁨·실망 |
| guest-new-08.png | 걷기·말하기·기쁨·실망 |
| mystery-01.png | 걷기·말하기·기쁨·실망 |
| mystery-02.png | 걷기·말하기·기쁨·실망 |
| mystery-03.png | 걷기·말하기·기쁨·실망 |
| mystery-04.png | 걷기·말하기·기쁨·실망 |
| npc-adult-01.png | 걷기·말하기·기쁨·실망 |
| npc-adult-02.png | 걷기·말하기·기쁨·실망 |
| npc-adult-03.png | 걷기·말하기·기쁨·실망 |
| npc-elderly-01.png | 걷기·말하기·기쁨·실망 |
| npc-elderly-02.png | 걷기·말하기·기쁨·실망 |
| npc-elderly-03.png | 걷기·말하기·기쁨·실망 |
| npc-job-01.png | 걷기·말하기·기쁨·실망 |
| npc-job-02.png | 걷기·말하기·기쁨·실망 |
| npc-job-03.png | 걷기·말하기·기쁨·실망 |
| npc-merchant-01.png | 걷기·말하기·기쁨·실망 |
| npc-merchant-02.png | 걷기·말하기·기쁨·실망 |
| npc-merchant-03.png | 걷기·말하기·기쁨·실망 |
| npc-passerby-01.png | 걷기·말하기·기쁨·실망 |
| npc-passerby-02.png | 걷기·말하기·기쁨·실망 |
| npc-passerby-03.png | 걷기·말하기·기쁨·실망 |
| npc-taxi-01.png | 걷기·말하기·기쁨·실망 |
| npc-taxi-02.png | 걷기·말하기·기쁨·실망 |
| npc-taxi-03.png | 걷기·말하기·기쁨·실망 |
| solo-f-01.png | 걷기·말하기·기쁨·실망 |
| solo-f-02.png | 걷기·말하기·기쁨·실망 |
| solo-f-03.png | 걷기·말하기·기쁨·실망 |
| solo-f-04.png | 걷기·말하기·기쁨·실망 |
| solo-m-01.png | 걷기·말하기·기쁨·실망 |
| solo-m-02.png | 걷기·말하기·기쁨·실망 |
| solo-m-03.png | 걷기·말하기·기쁨·실망 |
| solo-m-04.png | 걷기·말하기·기쁨·실망 |
| vehicle-boat.png | 이동 |
| vehicle-bus.png | 이동 |
| vehicle-plane.png | 이륙·비행·착륙 |
| vehicle-taxi.png | 이동 |
| vehicle-train.png | 이동 |
