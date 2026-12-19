# 미항 장소 루프와 숙소 이미지 재제작

95abee1에서 추가된 .codex_task/looping-imagegen-retry-2026-12-19.md를 수행했다. Git FETCH_HEAD 쓰기 제한과 자동 승인 거절로 원격 갱신을 확인하지 못해 로컬 main과 origin/main이 일치하는 체크아웃을 사용했다. 사용자 지시에 따라 커밋과 푸시는 생략했다.

## 결과

assets/mihang 아래 기존 64개 WebP를 교체했다. 총 약 70 MiB이며 모두 320×240이다. 장소 배경 20장과 숙소 24장, 투명 갈매기 한 장을 이미지 생성으로 제작했다. 언덕 카페를 화풍 기준으로 사용했다. 기존 그림을 잘라 쓰거나 코드로 도형을 그리지 않았다. 패키지 설치 자동 승인이 거절되어 시스템 libpng와 libwebp를 이용해 축소, 레이어 합성 및 인코딩을 진행했다.

- fixed는 고정된 배경 위로 갈매기 세 마리가 서로 다른 높이에서 지나간다. moving은 갈매기 이동과 함께 화면이 좌우로 최대 18픽셀 이동한다. 양쪽 끝에 반사된 사물이 보일 수 있다.
- 장소마다 배경은 다르지만 갈매기 연출은 공통이다. 시장 등 일부 장소는 해안 경관이 두드러진다. 숙소는 아침, 점심, 저녁을 각각 생성해 시간대별 건물과 구도가 완전히 일치하지 않으며 일부 아침은 한낮처럼 밝다.
- 게임 코드와 재생 연결은 변경하지 않았다. 실제 게임 화면이나 모바일 성능은 확인하지 않았다.

## 검증

libwebp로 64개 전부 디코딩했다. 루프 40개 각각 서로 다른 100프레임, 프레임당 100ms, 총 10초, 무한 반복을 확인했다. 숙소 24개는 각각 단일 프레임이다. npm run validate 통과. npm run build는 tsc 부재로, npm run lint는 oxlint 부재로 중단됐다.

## assets/mihang 파일별 크기

| 파일 | 바이트 | 프레임 |
|---|---:|---:|
| beach-cafe-fixed.webp | 321,680 | 100 |
| beach-cafe-moving.webp | 3,153,146 | 100 |
| beach-pension-evening.webp | 29,720 | 1 |
| beach-pension-morning.webp | 32,282 | 1 |
| beach-pension-noon.webp | 34,870 | 1 |
| beach-resort-evening.webp | 32,442 | 1 |
| beach-resort-morning.webp | 36,664 | 1 |
| beach-resort-noon.webp | 33,826 | 1 |
| coastal-bike-path-fixed.webp | 347,784 | 100 |
| coastal-bike-path-moving.webp | 3,027,342 | 100 |
| dawn-fish-tour-fixed.webp | 375,074 | 100 |
| dawn-fish-tour-moving.webp | 3,138,544 | 100 |
| fish-market-fixed.webp | 391,088 | 100 |
| fish-market-moving.webp | 3,349,820 | 100 |
| fishing-village-walk-fixed.webp | 225,980 | 100 |
| fishing-village-walk-moving.webp | 2,925,918 | 100 |
| harbor-cruise-fixed.webp | 351,704 | 100 |
| harbor-cruise-moving.webp | 3,167,784 | 100 |
| hill-pension-evening.webp | 33,214 | 1 |
| hill-pension-morning.webp | 36,864 | 1 |
| hill-pension-noon.webp | 37,606 | 1 |
| hill-resort-evening.webp | 35,182 | 1 |
| hill-resort-morning.webp | 39,128 | 1 |
| hill-resort-noon.webp | 37,958 | 1 |
| hill-view-cafe-fixed.webp | 336,152 | 100 |
| hill-view-cafe-moving.webp | 3,221,936 | 100 |
| history-museum-fixed.webp | 344,302 | 100 |
| history-museum-moving.webp | 3,175,470 | 100 |
| kids-ocean-center-fixed.webp | 423,422 | 100 |
| kids-ocean-center-moving.webp | 3,351,820 | 100 |
| lighthouse-fixed.webp | 442,620 | 100 |
| lighthouse-moving.webp | 3,290,452 | 100 |
| night-market-fixed.webp | 350,902 | 100 |
| night-market-moving.webp | 2,979,574 | 100 |
| night-sea-promenade-fixed.webp | 431,800 | 100 |
| night-sea-promenade-moving.webp | 3,081,278 | 100 |
| old-town-alley-tour-fixed.webp | 381,668 | 100 |
| old-town-alley-tour-moving.webp | 3,354,344 | 100 |
| old-town-cafe-street-fixed.webp | 419,962 | 100 |
| old-town-cafe-street-moving.webp | 3,437,676 | 100 |
| oldtown-guesthouse-evening.webp | 32,928 | 1 |
| oldtown-guesthouse-morning.webp | 35,462 | 1 |
| oldtown-guesthouse-noon.webp | 36,824 | 1 |
| oldtown-hotel-evening.webp | 33,716 | 1 |
| oldtown-hotel-morning.webp | 34,924 | 1 |
| oldtown-hotel-noon.webp | 35,740 | 1 |
| port-guesthouse-evening.webp | 34,224 | 1 |
| port-guesthouse-morning.webp | 34,026 | 1 |
| port-guesthouse-noon.webp | 34,248 | 1 |
| port-hotel-evening.webp | 31,834 | 1 |
| port-hotel-morning.webp | 35,820 | 1 |
| port-hotel-noon.webp | 33,584 | 1 |
| salt-warehouse-gallery-fixed.webp | 409,584 | 100 |
| salt-warehouse-gallery-moving.webp | 3,245,020 | 100 |
| scenic-train-fixed.webp | 358,442 | 100 |
| scenic-train-moving.webp | 3,180,760 | 100 |
| seafood-street-fixed.webp | 439,888 | 100 |
| seafood-street-moving.webp | 3,135,808 | 100 |
| traditional-market-food-alley-fixed.webp | 455,242 | 100 |
| traditional-market-food-alley-moving.webp | 3,336,786 | 100 |
| wave-beach-promenade-fixed.webp | 383,636 | 100 |
| wave-beach-promenade-moving.webp | 3,207,442 | 100 |
| yacht-pier-fixed.webp | 319,986 | 100 |
| yacht-pier-moving.webp | 3,114,388 | 100 |
