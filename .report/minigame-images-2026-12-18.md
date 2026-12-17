# 미항 미니게임 이미지 재제작 · 2026-12-18

Git 추가 이력에서 가장 최근인 61a9ae6의 작업 문서에 따라 assets/minigame-resources 아래 영문 폴더 20개에 리소스 68개를 만들었다. 기존 한글 경로는 원본 보존을 위해 그대로 두었다. 앱 코드와 기존 장소 WebP는 변경하지 않았다.

원본 픽셀 그림을 librsvg로 렌더링해 256×256 RGBA PNG 54개로 저장했다. 원본 크기가 모두 같아 용도로 구분했다. 출발점, 셔터, 별 등 작은 표시 14개는 SVG 그대로 복사했다. PNG 전체를 압축 해제하고 투명 픽셀과 보이는 픽셀이 모두 있는지 확인했다.

리소스 제작 범위로 빌드, 린트, 게임 내 플레이 확인은 하지 않았다. git pull은 FETCH_HEAD 쓰기 제한과 승인 요청 거부로 실행을 마치지 못했다. 로컬 main과 origin/main은 같은 커밋이었다. 사용자 요청에 따라 커밋과 푸시는 워크플로에 맡겼다.

| 장소 | 폴더 | 파일 |
|---|---|---|
| 구도심 골목 투어 | old-town-tour | alley-map.png, destination.svg, start.svg |
| 구도심 카페거리 | cafe-street | coffee-cup.png, heart-path.png, leaf-path.png |
| 등대 전망대 | lighthouse | frame.png, gauge.png, shutter.svg |
| 미항 수산시장 | fish-market | fish.png, needle.svg, price-gauge.png, price-tag.svg |
| 미항 야시장 | night-market | bottle.png, ring.png, stall.png |
| 미항 역사박물관 | history-museum | card-back.png, celadon-card.png, coin-card.png |
| 밤바다 산책로 | night-walk | connector.png, night-sky.png, star.svg |
| 새벽 어시장 투어 | dawn-market | mackerel.png, name-card.png, pufferfish.png, sea-bream.png |
| 소금 창고 갤러리 | salt-gallery | artwork.png, lamp.png, spotlight.png |
| 어린이 해양체험관 | marine-center | feed.svg, fish.png, water-surface.png |
| 어촌 마을 산책 | fishing-village | fish.png, fishing-rod.png, float.svg, ripples.png |
| 언덕 전망 카페 | hill-cafe | circular-gauge.png, dripper.png, kettle.png, water-stream.png |
| 요트 선착장 | marina | sail.png, wind.svg, yacht.png |
| 전망 열차 | scenic-train | frame.png, landmark.png, window.png |
| 전통시장 먹거리 골목 | food-alley | food-card.png, noodles.png, order.svg, skewer.png |
| 파도 해변 산책로 | wave-beach | footprint.svg, sand.png, wave.png |
| 항구 유람선 선착장 | cruise-pier | boat.png, level.svg, wave.png |
| 항구 해산물 식당거리 | seafood-street | crab.png, grilled-fish.png, menu-card.png, preference.svg |
| 해변 카페 | beach-cafe | cup.png, layer-one.png, layer-three.png, layer-two.png, straw.png |
| 해안 자전거길 | coastal-cycleway | beat.svg, bicycle.png, pedal.png |
