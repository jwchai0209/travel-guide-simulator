# 코덱스 지시. 탑뷰 달리기와 사진찍기 그림

2026-12-24 사용자 승인(미니게임 구현 예정 항목 진행). 이 지시를 수행한다.
스타일은 픽셀 플랫 하이브리드이다. 글자는 넣지 않는다. 정지 그림이므로 코덱스가 직접 만든다. 걷기 루핑은 PixelLab 대상이지만 2027-01-18까지 쓸 수 없어 정지 프레임 교대로 만든다.
assets 폴더 아래 용도별 폴더에 저장한다. 파일 이름은 영어이다. 끝나면 미리보기를 .preview 에 올린다(AGENTS.md 규칙). 보고서는 .report 폴더에 minigame-runner-photo-art 날짜 파일로 쓴다.

## 1. 탑뷰 달리기 (assets/minigame/runner)

위에서 내려다본 화면이다. 손님은 제자리에서 걷고 바닥이 위에서 아래로 흐른다. 길은 세로 세 줄이다.

### 1-1. 손님 탑뷰 걷기 (assets/minigame/runner/walker)
- 대상은 손님 유형 6종이다. 가족(부모와 아이가 나란히), 커플(두 명), 혼자 남자(solo-m), 혼자 여자(solo-f), 괴짜 손님 둘(riddle, fickle).
- 한 장이 한 프레임이다. 위에서 본 모습이고 위쪽이 앞이다. 걷기 네 프레임(왼발, 가운데, 오른발, 가운데)과 서 있기 한 장.
- 파일 이름은 family-walk-1 에서 4와 family-stand 처럼 한다. 크기는 256x256 투명 배경이다. 한 줄 폭에 들어가야 하므로 가족과 커플은 가로로 나란히 서 있어도 256 폭 안에 들어간다.
- 얼굴과 옷은 기존 캐릭터(character/ingame와 sprite-reference)를 따른다.

### 1-2. 바닥 타일 (assets/minigame/runner/floor)
- 세로로 이어지는 반복 타일 세 종이다. 위아래 이음매가 없어야 한다.
  - pier: 부두 판자 바닥.
  - coast: 해안 자전거 도로(아스팔트와 흰 선).
  - alley: 구도심 골목 돌 타일.
- 크기는 각각 512x512 이다.
- 길 양옆 가장자리 장식. 각 바닥마다 왼쪽과 오른쪽 가장자리 타일(128x512, 세로 반복). pier는 난간과 바다, coast는 가드레일과 모래, alley는 담장.

### 1-3. 장애물 (assets/minigame/runner/obstacles)
위에서 본 모습이다. 한 줄 폭(약 128)에 들어간다. 투명 배경이다. 크기 128x128.
- pier: rope-coil(밧줄 더미), barrel(물통), gull(갈매기).
- coast: cone(고깔), bike(세워 둔 자전거), sand(모래 더미).
- alley: pot(화분), moped(오토바이), cat(고양이).

### 1-4. 목적지 (assets/minigame/runner/goal)
- 길 끝에 보이는 목적지 장면 세 장이다. 가로 384, 세로 160. 투명 배경.
  - pier-goal: 유람선 탑승교.
  - coast-goal: 해안 쉼터 정자.
  - alley-goal: 골목 끝 가게 문.

## 2. 사진찍기 (assets/minigame/photo)

### 2-1. 촬영 화면 UI (assets/minigame/photo/ui)
- viewfinder: 카메라 촬영 영역 틀. 가운데는 완전히 투명이다. 네 모서리 표식과 가는 격자선. 크기 512x640.
- flash: 셔터를 눌렀을 때의 하얀 번쩍임 한 장(투명 배경 위 흰 방사형).
- shot-ok와 shot-miss: 성공과 실패 표식 두 장(128x128).

### 2-2. 배경 (assets/minigame/photo/bg)
정지 배경 일곱 장이다. 세로 모바일 화면 비율(720x1280). 가운데 아래에 사진 찍을 손님이 설 빈 자리가 있다.
lighthouse(등대 전망대), wave-beach(파도 해변 산책로), hill-cafe(언덕 전망 카페), yacht-pier(요트 선착장), scenic-train(전망 열차 창가), fishing-village(어촌 마을), night-sea(밤바다 산책로).

### 2-3. 랜드마크 (assets/minigame/photo/landmark)
초점이 맞았다 흐려지는 대상이다. 각각 투명 배경 512x512 이다.
- lighthouse-tower(등대), yacht(요트), train(열차), buoy(부표), moon-light(밤바다 불빛).

### 2-4. 지나가는 사람 (assets/minigame/photo/passerby)
옆모습으로 걷는 행인 네 종이다. 각 종마다 걷기 두 프레임(256x256 투명). 이름은 walker-a-1과 walker-a-2 처럼 a에서 d까지.
행인은 손님과 구분되게 옷 색이 단순하고 눈에 띄지 않는 색이다(회색과 갈색 계열).

## 3. 완료 기준

1. 위 목록의 모든 파일이 지정한 폴더에 있고 투명 배경이다(바닥과 배경 제외).
2. 바닥 타일은 위아래로 이어 붙였을 때 이음매가 보이지 않는다. 가장자리 타일도 같다.
3. 같은 손님의 걷기 프레임은 얼굴과 옷이 같다.
4. 모든 그림에 글자가 없다.
5. 미리보기를 .preview 에 올리고 보고서 위에 주소를 적는다.
6. src/assets 로의 반영은 Asset Sync 워크플로가 한다. 동기화 규칙(src/data/assetSync.json)에 minigame/runner와 minigame/photo 폴더를 더한다.
