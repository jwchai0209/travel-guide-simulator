# Gemini 작업서 초안 사무실 그림

작성은 Claude Code가 했다. 승인은 사용자가 한다. 승인 전에는 .gemini_task 에 올리지 않는다.
올리기 전에 확인할 것은 두 가지이다. 하나는 저장소 시크릿 GEMINI_API_KEY 이다. 다른 하나는 아래 model 값이 지금 쓸 수 있는 이미지 생성 모델 이름인지이다. gemini-2.5-flash-image 는 제가 아는 이름이고 확인하지 못했다.

사무실은 전체 배경(사무실 단계별)과 영역 그림을 따로 만든다. 배경은 5단계이고 영역은 6곳이다. 영역 그림은 투명 배경이면 좋지만 모델이 투명 배경을 지원하는지 확인하지 못했다. 배경이 단색으로 나오면 후처리를 한다.

```json
{
  "model": "gemini-2.5-flash-image",
  "style": "Pixel-flat hybrid illustration of a small harbor travel agency office, clean flat colour planes with light pixel texture and dithering, warm cream and sea-teal palette, portrait orientation, no text, no people.",
  "items": [
    { "path": "assets/office/bg-level1.png", "prompt": "Tiny cramped agency office, secondhand desk, one window to the harbor, bare walls." },
    { "path": "assets/office/bg-level2.png", "prompt": "Small tidy office, a second desk, a notice board space, a plant, harbor window." },
    { "path": "assets/office/bg-level3.png", "prompt": "Comfortable office, shelves, a counter, travel posters, warm lamps." },
    { "path": "assets/office/bg-level4.png", "prompt": "Spacious office, glass front, display shelves, a small lounge corner." },
    { "path": "assets/office/bg-level5.png", "prompt": "Grand flagship agency office, large harbor view windows, trophy shelf, polished floor." },
    { "path": "assets/office/area-sign.png", "prompt": "A wooden hanging shop sign for a harbor travel agency, blank face." },
    { "path": "assets/office/area-board.png", "prompt": "Cork notice board with travel photos, medals and stamp cards." },
    { "path": "assets/office/area-shelf.png", "prompt": "A shelf with an umbrella, camera, bag and first aid box." },
    { "path": "assets/office/area-desk.png", "prompt": "Reception desk with papers, a phone and a small globe." },
    { "path": "assets/office/area-shop.png", "prompt": "Small shop counter with display boxes." },
    { "path": "assets/office/area-decor.png", "prompt": "Empty corner with a potted plant, a picture frame and a chair." }
  ]
}
```

## 정해야 할 것

1. 모델 이름과 요금제. 한 번에 그림 11장이다.
2. 그림 크기. 모델이 정하는 크기를 쓰고 뒤에서 줄일지.
3. 배경 단계 수가 5인지. 사무실 단계는 성장 기획에서 아직 개념이다.
