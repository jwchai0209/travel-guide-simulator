# 이미지 제작 테스트 — 2026-12-15

내장 이미지 생성 도구로 기존 아트 시안을 참고해 캐릭터와 장소를 제작했다. 각 시안에 한 차례 보정을 적용하고, 원본 해상도를 유지해 무손실 WebP로 저장했다.

| 파일 | 해상도 | 용량 |
| --- | --- | --- |
| `assets/concept/codex-test-dad.webp` | 1024 × 1536 | 851,674 바이트 |
| `assets/place/codex-test-hill-cafe.webp` | 2172 × 724 | 1,855,860 바이트 |

## 확인 결과

- 가족 손님 아빠는 가벼운 오버셔츠, 면바지, 단화형 스니커즈를 입었다. 전신이 프레임에 들어오며 하이킹 장비는 없다. 배경은 소품이나 그림자 없는 크림색 한 계열이다. 단색 보정 후에도 빈 좌측 상단 표본에서 RGB 값의 미세한 변화가 남았다. 완전 균일한 단색 조건은 부분 충족이다.
- 언덕 전망 카페는 바다색, 크림색, 주황색 계열의 3:1 가로 구도다. 하단 약 4분의 1은 좌우로 이어지는 장애물 없는 보행로다. 글자와 인물은 없다. 이번 테스트의 요청 형식에 맞춰 정지 WebP로 제작했다.
- 최신 `main`을 받은 뒤 `npm run build`, `npm run lint`가 모두 통과했다. 저장한 두 WebP의 디코딩과 해상도를 확인했다. 이미지 에셋 검수 범위이므로 게임 내 플레이테스트는 진행하지 않았다.
- 이미지 두 장은 `879192e`로 커밋해 `origin/main`에 푸시했다. 이 보고서는 별도 커밋으로 추가한다.

## 생성 프롬프트

### 가족 손님 아빠

참고 이미지 `assets/concept/dad-concept.webp`

**초안**

> Create one new portrait game concept artwork, use case stylized-concept. Attached image is visual reference for the family guest father identity and game aesthetic; author a fresh full-body drawing and do not reproduce the framing. One father, a friendly adult urban tourist, head to soles fully visible with comfortable margins, relaxed natural standing silhouette at center. Late summer into early autumn city travel outfit: light rust overshirt with rolled sleeves over cream tee, straight navy chinos and clean low-top street sneakers, woven city crossbody bag if appropriate. Avoid hiking clothes, boots, trekking backpack, sports gear. Stylized pixel-flat hybrid: intentionally designed clearly visible pixel clusters and stepped edges, broad flat color shapes and gentle stepped shading, silhouettes defined by color boundaries, natural proportions, simple friendly face. One perfectly uniform solid pale warm-cream background from edge to edge, completely empty, no floor line, drop shadow, objects, characters, labels or texture. Game asset concept only.

**보정**

> Edit this exact portrait. Change ONLY the background to an absolutely uniform, opaque flat fill of RGB (249, 240, 218), #F9F0DA. Use the exact same single color for every background pixel including all corners, between and around the legs, and margins. No grain, gradation, vignette, noise or shadow. Retain the entire figure exactly, the full-body head-to-soles framing, all details and colors, crisp pixel clusters, vertically oriented canvas and spacious margins. The result should look like the existing sprite on solid-color digital paper.

### 언덕 전망 카페

참고 이미지 `assets/media-generation-hill-cafe-0-842deaa2-ec5c-4832-898f-df770906e7ee.webp`

**초안**

> Create one new wide landscape game location card artwork, use case stylized-concept. Attached hill-view café is style and setting reference only; build a fresh composition. Hilltop lookout café in a coastal city: cream café with orange awning and terrace in the upper-middle of the frame, teals of a broad blue sea and coastal harbor visible from the hillside behind it. Long horizontal composition, atmospheric depth with distinct terrain, midground café, distant sea. Reserve the bottom 28% of the entire frame edge to edge as an uninterrupted level cream-stone pedestrian path for a side-view game character to walk across; extremely low detail, no obstacles, furniture, vegetation, people, strong shadows or foreground overlays in this band. Terrace furniture belongs uphill above that band. Render an unoccupied café terrace for this traversal background. Palette strictly restricted to sea teals, warm creams and burnt orange including their tints and shades. Pixel-flat hybrid with consciously visible pixel clusters, crisp stepped edges, flat matte color fields, soft stepped shading, precise but uncluttered details. Gentle warm late-afternoon sunlight. No letters, numbers, logos, menus, signboards or watermarks.

**보정**

> Edit this wide image while retaining the entire composition and its 3:1 wide framing, especially the all-width clear pale paved walkway at bottom. Make a tightly restricted three-family palette: sea teal, cream, and orange, with their same-hue light/dark shades. The only requested change is color: remap ALL visibly olive/green and yellow-green leaf/grass colors to soft burnt-orange or sea-teal shades, especially the left slope, potted plants, canopy vine and foreground plants above the walkway. Warm slate in stone can be recast as muted burnt orange or warm cream. Make it clearly obvious that greenery uses orange or teal colors, with no olive green or yellow-green. Keep existing sea blue-teal, cream geometry, pixel-flat hybrid texture, orange awnings, no people and no text. Preserve all scene elements and the bottom path.
