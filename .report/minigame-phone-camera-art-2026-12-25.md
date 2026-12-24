# 휴대폰 카메라 화면 그림 제작

[모바일 미리보기](https://jwchai0209.github.io/travel-guide-simulator/preview/#minigame-phone-camera-art-2026-12-25) · 워크플로 푸시 후 갱신

Git 추가 이력에서 최신 작업서인 391ca7b의 지시를 따랐다. main은 원격과 같았다. 원본은 assets/minigame/photo/ui에 저장했다.

| PNG | 크기 | 검수 결과 |
|---|---|---|
| phone-overlay | 720×1280 | 상단 아이콘 4개, 삼분할선, 아래 두 점, 반투명 검은 띠. 중앙 픽셀 알파 0 |
| focus-square, focus-square-ok | 256×256 | 노랑과 초록의 윤곽과 네 눈금이 일치하고 내부가 투명하다 |
| shutter-button, shutter-button-pressed | 192×192 | 흰 고리는 고정하고 안쪽 원은 흰색 150px에서 회색 120px로 줄였다 |
| shutter-flash | 720×1280 | 흰 테두리와 반투명 흰 내부. 중앙 알파 105/255 |

정지 이미지 생성 도구를 6회 사용했다. PixelLab 호출은 0회다. 생성본의 초점 윤곽을 하나로 통일하고 셔터의 조리개 무늬를 제거했다. 생성된 원과 고리의 투명 영역을 분리해 색과 크기를 조정했다. 글자, 숫자, 상표는 보이지 않는다.

기존 viewfinder, flash, shot-ok, shot-miss를 유지했다. 동기화 규칙이 있어 src/assets 반영은 Asset Sync에 맡겼다. 미리보기에는 전체 모음, 상태 비교, 기존 그림과 비교, 열차 배경 합성을 넣었다. 합성은 실제 게임 캡처가 아니다. 정지 그림 제작 작업으로 게임 실행, 빌드와 린트는 진행하지 않았다.
