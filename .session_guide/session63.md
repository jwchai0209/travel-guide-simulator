# 세션63 가이드

## 목표

스프라이트 방향표를 게임 코드에 적용한다.
세션62 해산물 찾기 연결이 끝난 뒤 따로 진행한다.
사용자가 2026년 12월 20일에 방향표는 다음 세션에서 따로 적용하자고 정했다.

## 작업 항목

아래 방향표 75건을 코드의 리소스 표에 등록한다.
방향은 시트가 바라보는 방향이다.
캐릭터와 탈것이 이동할 때 이동 방향과 시트 방향의 좌우 성분이 반대이면 좌우 반전한다.
정면과 남은 좌우 성분이 없으므로 반전하지 않는다.
이동이 주로 위아래 방향이면 반전 여부를 바꾸지 않는다.
방향표에 없는 시트는 기존 동작을 유지하고 보고서에 목록을 적는다.
문자열은 문자열 파일에 넣는다.
사운드 작업은 하지 않는다.

## 방향표

| 리소스 | 방향 |
|---|---|
| assets/sprite/couple-f-01/walk.png | 남서 |
| assets/sprite/couple-f-02/walk.png | 남서 |
| assets/sprite/couple-f-03/walk.png | 남서 |
| assets/sprite/couple-f-04/walk.png | 남서 |
| assets/sprite/couple-lean-01/walk.png | 동 |
| assets/sprite/couple-m-01/walk.png | 서 |
| assets/sprite/couple-m-02/walk.png | 남 |
| assets/sprite/couple-m-03/walk.png | 서 |
| assets/sprite/couple-m-04/walk.png | 남서 |
| assets/sprite/existing-couple-f/walk.png | 남 |
| assets/sprite/existing-couple-m/walk.png | 동 |
| assets/sprite/existing-dad/walk.png | 남서 |
| assets/sprite/existing-kid/walk.png | 남서 |
| assets/sprite/existing-mom/walk.png | 남서 |
| assets/sprite/existing-solo-f/walk.png | 남동 |
| assets/sprite/existing-solo-m/walk.png | 정면 |
| assets/sprite/family-dad-01/walk.png | 서 |
| assets/sprite/family-dad-02/walk.png | 남서 |
| assets/sprite/family-dad-03/walk.png | 남서 |
| assets/sprite/family-dad-04/walk.png | 남서 |
| assets/sprite/family-kid-01/walk.png | 동 |
| assets/sprite/family-kid-02/walk.png | 남 |
| assets/sprite/family-kid-03/walk.png | 서 |
| assets/sprite/family-kid-04/walk.png | 서 |
| assets/sprite/family-mom-01/walk.png | 남서 |
| assets/sprite/family-mom-02/walk.png | 남서 |
| assets/sprite/family-mom-03/walk.png | 남서 |
| assets/sprite/family-mom-04/walk.png | 남서 |
| assets/sprite/fickle-01/walk.png | 남동 |
| assets/sprite/fickle-02/walk.png | 정면 |
| assets/sprite/fickle-03/walk.png | 서 |
| assets/sprite/fickle-04/walk.png | 서 |
| assets/sprite/guest-new-01/walk.png | 서 |
| assets/sprite/guest-new-02/walk.png | 서 |
| assets/sprite/guest-new-03/walk.png | 정면 |
| assets/sprite/guest-new-04/walk.png | 남서 |
| assets/sprite/guest-new-05/walk.png | 서 |
| assets/sprite/guest-new-06/walk.png | 남서 |
| assets/sprite/guest-new-07/walk.png | 남서 |
| assets/sprite/guest-new-08/walk.png | 남 |
| assets/sprite/mystery-01/walk.png | 남서 |
| assets/sprite/mystery-02/walk.png | 서 |
| assets/sprite/mystery-03/walk.png | 남동 |
| assets/sprite/mystery-04/walk.png | 남서 |
| assets/sprite/npc-adult-01/walk.png | 서 |
| assets/sprite/npc-adult-02/walk.png | 남서 |
| assets/sprite/npc-adult-03/walk.png | 서 |
| assets/sprite/npc-elderly-01/walk.png | 남 |
| assets/sprite/npc-elderly-02/walk.png | 남서 |
| assets/sprite/npc-elderly-03/walk.png | 서 |
| assets/sprite/npc-job-01/walk.png | 서 |
| assets/sprite/npc-job-02/walk.png | 남 |
| assets/sprite/npc-job-03/walk.png | 남 |
| assets/sprite/npc-merchant-01/walk.png | 남서 |
| assets/sprite/npc-merchant-02/walk.png | 서 |
| assets/sprite/npc-merchant-03/walk.png | 남서 |
| assets/sprite/npc-passerby-01/walk.png | 남서 |
| assets/sprite/npc-passerby-02/walk.png | 서 |
| assets/sprite/npc-passerby-03/walk.png | 남서 |
| assets/sprite/npc-taxi-01/walk.png | 서 |
| assets/sprite/npc-taxi-02/walk.png | 서 |
| assets/sprite/npc-taxi-03/walk.png | 정면 |
| assets/sprite/solo-f-01/walk.png | 남서 |
| assets/sprite/solo-f-02/walk.png | 남서 |
| assets/sprite/solo-f-03/walk.png | 남서 |
| assets/sprite/solo-f-04/walk.png | 서 |
| assets/sprite/solo-m-01/walk.png | 남동 |
| assets/sprite/solo-m-02/walk.png | 남 |
| assets/sprite/solo-m-03/walk.png | 남 |
| assets/sprite/solo-m-04/walk.png | 남서 |
| assets/sprite/vehicle-plane/move.png | 동 |
| assets/sprite/vehicle-train/move.png | 동 |
| assets/sprite/vehicle-taxi/move.png | 동 |
| assets/sprite/vehicle-bus/move.png | 동 |
| assets/sprite/vehicle-boat/move.png | 동 |

## 보고

완료 항목을 보고서에 적는다.
부분 항목을 보고서에 적는다.
미검증 항목을 보고서에 적는다.
빌드와 린트 결과를 보고서에 적는다.
화면에서 실제 이동 방향과 바라보는 방향이 맞는지는 미검증으로 분리한다.
