# 메뉴 음식과 등대 고양이, 해안 열차

[휴대폰 미리보기](https://jwchai0209.github.io/travel-guide-simulator/preview/#minigame-menu-cat-train-art-2026-12-25) · 워크플로 푸시 후 갱신

최신 작업서 추가 커밋 fd149f6을 확인하고 fe8ddcd에서 작업했다. 날짜는 작업서를 따랐다.

| assets/minigame 아래 WebP | 크기 | 검수 결과 |
|---|---|---|
| menu/foods 26종 | 256×256 | 밝은 나무 식탁과 비슷한 접시 크기로 통일했다. 디저트와 음료 경계의 잔여 그림을 잘라냈다. 글자와 공통 테두리가 없다. |
| photo/landmark/cat | 512×512 | 주황 줄무늬와 짙은 외곽선이 있는 앉은 옆모습이다. 투명을 확인했다. |
| photo/bg/train-track | 720×1280 | 바다와 산 아래 화면 높이 약 71%에 빈 수평 선로가 있다. |
| photo/landmark/train | 1024×384 | 기존 청록색과 크림색 띠를 살리고 세 칸이 수평으로 이어지는 투명 옆모습으로 교체했다. |

정지 이미지 생성 6회, PixelLab 0회. 기존 scenic-train과 lighthouse-tower는 보존했다. 전체 모음과 열차 전후 비교, 개별 사진용 그림을 미리보기에 담았다. 파일별 2MB와 폭 1600px, 합계 20MB 제한을 충족한다.

src/data/assetSync.json에 음식 폴더를 추가하고 JSON 파싱과 git diff --check를 통과했다. src/assets 반영은 워크플로에 맡겼다. 게임 실행과 빌드, 린트는 하지 않았다. 실제 이동 중 바퀴와 선로의 정렬은 게임 반영 후 확인이 필요하다.
