# 미항 장소 루프 및 숙소 일러스트 제작

로컬 main과 origin/main의 58a732e에서 가장 최근에 추가된 작업은 .codex_task/looping-remake-2026-12-19.md다. 원격 갱신은 Git 쓰기 제한과 승인 실패, DNS 오류로 확인하지 못했다. 사용자 지시에 따라 루프를 직접 제작하고 커밋과 푸시는 생략했다.

## 결과와 검수

- assets/mihang/ 아래 64개 파일을 기존 그림의 크롭 없이 새로 그렸다. 화면 명세의 4대3 장소 그림을 기준으로 320×240 픽셀을 선택했다.
- 장소 ID별 fixed는 고정 카메라에서 구름과 새, 물결 등이 움직인다. moving은 전경과 배경이 다른 속도로 좌우 왕복한다. 일부 시장과 카페는 유사한 점포 구도를 공유한다.
- 숙소는 구역과 유형별로 morning, noon, evening의 건물과 주변 배치를 고정하고 하늘과 조명, 색온도를 바꿨다.
- libwebp로 전부 디코딩했다. 루프 40개는 각각 서로 다른 80프레임, 125ms 간격, 총 10초, 무한 반복을 확인했다. 숙소 24개는 각 1프레임이다.
- 리소스 제작 범위로 게임 코드는 변경하지 않았다. 현재 PlaceArt는 MP4와 WebM으로 선택 재생하므로 애니메이션 WebP를 사용하려면 별도 연결이 필요하다. 실제 기기에서 전체 화면 표시와 재생은 확인하지 않았다.
- npm run validate 통과. 기존 지도 좌표와 리소스 경로 경고가 있다. npm run build는 tsc 부재, npm run lint는 oxlint 부재로 실행을 마치지 못했다.

## 파일별 크기

| 파일명 | 바이트 | 프레임 |
|---|---:|---:|
| beach-cafe-fixed.webp | 291,894 | 80 |
| beach-cafe-moving.webp | 296,202 | 80 |
| beach-pension-evening.webp | 4,078 | 1 |
| beach-pension-morning.webp | 3,982 | 1 |
| beach-pension-noon.webp | 3,988 | 1 |
| beach-resort-evening.webp | 3,648 | 1 |
| beach-resort-morning.webp | 3,516 | 1 |
| beach-resort-noon.webp | 3,532 | 1 |
| coastal-bike-path-fixed.webp | 343,424 | 80 |
| coastal-bike-path-moving.webp | 343,130 | 80 |
| dawn-fish-tour-fixed.webp | 267,748 | 80 |
| dawn-fish-tour-moving.webp | 273,530 | 80 |
| fish-market-fixed.webp | 269,354 | 80 |
| fish-market-moving.webp | 275,962 | 80 |
| fishing-village-walk-fixed.webp | 298,594 | 80 |
| fishing-village-walk-moving.webp | 298,304 | 80 |
| harbor-cruise-fixed.webp | 307,906 | 80 |
| harbor-cruise-moving.webp | 306,666 | 80 |
| hill-pension-evening.webp | 3,876 | 1 |
| hill-pension-morning.webp | 3,800 | 1 |
| hill-pension-noon.webp | 3,808 | 1 |
| hill-resort-evening.webp | 3,526 | 1 |
| hill-resort-morning.webp | 3,400 | 1 |
| hill-resort-noon.webp | 3,406 | 1 |
| hill-view-cafe-fixed.webp | 280,650 | 80 |
| hill-view-cafe-moving.webp | 286,610 | 80 |
| history-museum-fixed.webp | 276,344 | 80 |
| history-museum-moving.webp | 277,398 | 80 |
| kids-ocean-center-fixed.webp | 278,962 | 80 |
| kids-ocean-center-moving.webp | 279,522 | 80 |
| lighthouse-fixed.webp | 293,052 | 80 |
| lighthouse-moving.webp | 293,322 | 80 |
| night-market-fixed.webp | 318,084 | 80 |
| night-market-moving.webp | 321,594 | 80 |
| night-sea-promenade-fixed.webp | 332,806 | 80 |
| night-sea-promenade-moving.webp | 332,566 | 80 |
| old-town-alley-tour-fixed.webp | 278,960 | 80 |
| old-town-alley-tour-moving.webp | 281,070 | 80 |
| old-town-cafe-street-fixed.webp | 262,676 | 80 |
| old-town-cafe-street-moving.webp | 266,132 | 80 |
| oldtown-guesthouse-evening.webp | 3,860 | 1 |
| oldtown-guesthouse-morning.webp | 3,758 | 1 |
| oldtown-guesthouse-noon.webp | 3,746 | 1 |
| oldtown-hotel-evening.webp | 3,212 | 1 |
| oldtown-hotel-morning.webp | 3,066 | 1 |
| oldtown-hotel-noon.webp | 3,074 | 1 |
| port-guesthouse-evening.webp | 3,852 | 1 |
| port-guesthouse-morning.webp | 3,748 | 1 |
| port-guesthouse-noon.webp | 3,768 | 1 |
| port-hotel-evening.webp | 3,028 | 1 |
| port-hotel-morning.webp | 2,892 | 1 |
| port-hotel-noon.webp | 2,876 | 1 |
| salt-warehouse-gallery-fixed.webp | 290,432 | 80 |
| salt-warehouse-gallery-moving.webp | 287,366 | 80 |
| scenic-train-fixed.webp | 252,142 | 80 |
| scenic-train-moving.webp | 251,130 | 80 |
| seafood-street-fixed.webp | 323,056 | 80 |
| seafood-street-moving.webp | 323,182 | 80 |
| traditional-market-food-alley-fixed.webp | 310,652 | 80 |
| traditional-market-food-alley-moving.webp | 315,538 | 80 |
| wave-beach-promenade-fixed.webp | 339,484 | 80 |
| wave-beach-promenade-moving.webp | 339,832 | 80 |
| yacht-pier-fixed.webp | 323,464 | 80 |
| yacht-pier-moving.webp | 321,922 | 80 |
