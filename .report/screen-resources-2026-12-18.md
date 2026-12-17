# 미항 가이드 데스크 리소스 · 2026-12-18

Git 추가 기록상 최신 작업인 `.codex_task/screen-resources-2026-12-18.md`와 화면설계 명세에 따라 `assets/ui/`에 34종을 제작했다. 날짜는 작업서와 한국 시간 기준이다. 로컬 main과 origin/main은 374fa27로 일치했다. .git 쓰기 권한 요청이 거절되고 원격 DNS 조회도 실패해 서버 최신 여부는 확인하지 못했다. 사용자 지시에 따라 커밋과 푸시는 생략했다.

## 검수

- 직접 확인한 파일은 아래 전부다. 투명 PNG 31개와 무손실 WebP 3개를 다시 디코딩해 크기를 대조하고 아래 축소본에서 여백, 테두리, 기호와 글자 유무를 확인했다.
- 미확인 파일과 대체 이미지 사용은 없다. 리소스 전용 작업으로 게임 코드 변경, 빌드, 린트, 실제 화면 적용 검수는 하지 않았다.
- 미리보기는 표 순서대로 왼쪽부터 한 줄에 6개씩 배치했다.

![저장 파일 검수본](screen-resources-2026-12-18.png)

## 적용 기준

- 항공권은 flights 데이터의 네 등급에 대응한다. 본문은 x 40–700, y 68–220에 놓는다.
- 패널은 가로와 세로로 반복한다. 버튼은 상하좌우 각각 32px을 고정하고 중앙을 채우는 9분할 방식이다.
- 도장 6종은 내부가 투명하고 스티커 6종은 크림색 테두리가 있다. 배지 등급 문자열은 중심 (128, 110)에 별도로 그린다.
- 명세에 번호가 없는 의뢰서, 영수증, 핀은 임시로 RES-UI-09부터 11까지 배정했다. 핀은 기본 원, 선택 마름모, 필수 별, 완료 체크로 구분한다.

## 파일 목록

| 파일 | 가로 × 세로(px) | 바이트 |
|---|---:|---:|
| RES-UI-04-business.png | 960 × 272 | 7954 |
| RES-UI-04-economy1.png | 960 × 272 | 8522 |
| RES-UI-04-economy2.png | 960 × 272 | 8457 |
| RES-UI-04-economy3.png | 960 × 272 | 8594 |
| RES-UI-05-paper.webp | 128 × 128 | 7164 |
| RES-UI-05-linen.webp | 128 × 128 | 8432 |
| RES-UI-05-navy.webp | 128 × 128 | 7800 |
| RES-UI-06-active.png | 320 × 112 | 2913 |
| RES-UI-06-disabled.png | 320 × 112 | 2950 |
| RES-UI-06-complete.png | 320 × 112 | 2928 |
| RES-UI-07-stamp-flight.png | 200 × 200 | 15029 |
| RES-UI-07-stamp-port.png | 200 × 200 | 16124 |
| RES-UI-07-stamp-hills.png | 200 × 200 | 16040 |
| RES-UI-07-stamp-sea.png | 200 × 200 | 18111 |
| RES-UI-07-stamp-tour.png | 200 × 200 | 14119 |
| RES-UI-07-stamp-heart.png | 200 × 200 | 15902 |
| RES-UI-07-sticker-sail.png | 200 × 200 | 14583 |
| RES-UI-07-sticker-camera.png | 200 × 200 | 14706 |
| RES-UI-07-sticker-cafe.png | 200 × 200 | 14503 |
| RES-UI-07-sticker-star.png | 200 × 200 | 15549 |
| RES-UI-07-sticker-bag.png | 200 × 200 | 12406 |
| RES-UI-07-sticker-fish.png | 200 × 200 | 16640 |
| RES-UI-08-S.png | 256 × 256 | 25400 |
| RES-UI-08-A.png | 256 × 256 | 27098 |
| RES-UI-08-B.png | 256 × 256 | 27072 |
| RES-UI-08-C.png | 256 × 256 | 27263 |
| RES-UI-08-D.png | 256 × 256 | 27197 |
| RES-UI-08-F.png | 256 × 256 | 26596 |
| RES-UI-09-request.png | 768 × 1024 | 9167 |
| RES-UI-10-receipt.png | 768 × 1024 | 8528 |
| RES-UI-11-default.png | 128 × 160 | 8921 |
| RES-UI-11-selected.png | 128 × 160 | 8198 |
| RES-UI-11-required.png | 128 × 160 | 8728 |
| RES-UI-11-complete.png | 128 × 160 | 8401 |
