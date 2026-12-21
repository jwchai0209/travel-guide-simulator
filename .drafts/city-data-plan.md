# 도시 데이터 구조 기획 초안

작성은 Claude Code가 했다. 검수는 Muse가 한다. 승인은 사용자가 한다.
2026-12-22에 사용자가 후보 도시를 문서로 관리하고 도시 관련 변수를 표로 빼라고 했다.
후보 도시 목록은 .shared/candidate-cities.md 로 옮겼다.

## 지금 구조 (코드를 읽고 확인한 것)

도시가 미항 한 곳이라 도시 데이터가 전역 파일에 섞여 있다.

| 데이터 | 파일 | 도시 구분 |
|---|---|---|
| 도시 정보와 궁합 계수 | src/data/cities.json | 도시마다 한 줄 |
| 구역과 공항 | src/data/zones.json | 도시 구분 없음. 미항 전용 |
| 장소 | src/data/places.json | 장소마다 cityId |
| 숙소 | src/data/lodgings.json | 도시 구분 없음. 구역과 종류의 조합 |
| 항공권 | src/data/flights.json | 도시 구분 없음 |
| 이동 수단 | src/data/transport.json | 도시 구분 없음 |
| 지도 구역과 아이콘 | src/data/mapRegions.json, mapIcons.json | 도시 구분 없음 |
| 이벤트 | src/data/events.json | 도시 구분 없음 |
| 후기 문장 | src/data/reviews.json | 도시 구분 없음 |
| 후보 도시 카드 | src/data/cityCandidates.json | 후보 3곳 |
| 그림 | assets/mihang, assets/lodging, assets/map 등 | 폴더가 미항 이름이거나 전역 |

규격화 계획(.shared/standardization-plan.md)은 도시 폴더 구조를 이렇게 제안했다.

- assets/cities/mihang/map/map.webp
- assets/cities/mihang/places/장소식별자/key.webp
- assets/cities/mihang/lodgings/숙소식별자/key.webp

이 구조로는 아직 옮기지 않았다.

## 도시 관련 변수 (표로 뺄 것)

아래는 도시마다 달라질 수 있는 값이다. 지금은 코드나 전역 파일에 있다.

| 변수 | 지금 위치 | 도시마다 달라지는가 |
|---|---|---|
| 손님 유형별 궁합 계수 | cities.json guestAffinity | 달라진다 |
| 항공권 등급과 도착과 출발 시각과 가격 | flights.json | 달라질 수 있다 |
| 숙소 종류와 1박 비용과 회복량 | lodgings.json | 달라질 수 있다 |
| 이동 수단과 요금과 조각당 시간 | transport.json | 달라질 수 있다 |
| 구역과 위치 | zones.json | 달라진다 |
| 공항 이름과 공항 이동 시간 | zones.json airport, lodgings.json departureLeadMinutes | 달라질 수 있다 |
| 체크인과 체크아웃 시각 범위 | lodgings.json | 달라질 수 있다 |
| 예산 단계별 기본 예산 | balance.json itinerary.budgetBase | 전역 밸런스 값이다 |
| 비용 등급의 1인 금액 | balance.json itinerary.costPerPerson | 전역 밸런스 값이다 |
| 사진 장소 | balance.json photo.placeIds | 미항 장소 식별자가 박혀 있다. 도시 데이터로 옮겨야 한다 |
| 첫날 공항 장면과 지도 | 코드와 그림 | 달라진다 |

balance.json 안에 미항 전용 값이 하나 섞여 있다. photo.placeIds 이다. 도시를 늘리면 이 값은 도시 데이터로 가야 한다.

## 제안

### 1. 도시 표를 만든다

도시마다 표 한 개를 둔다. 경로는 src/data/cities/도시식별자/ 이다. 아래 파일이 들어간다.

| 파일 | 내용 |
|---|---|
| city.json | 이름과 설명과 궁합 계수와 나라 콘셉트와 기본 항공권과 기본 숙소 |
| zones.json | 구역과 공항 |
| places.json | 장소 |
| lodgings.json | 숙소 |
| flights.json | 항공권 |
| transport.json | 이동 수단 |
| map.json | 지도 구역과 아이콘 |
| balance.json | 도시마다 다른 밸런스 값. 없으면 전역 값을 쓴다 |

### 2. 전역 표는 남긴다

이벤트와 후기 문장은 도시가 늘어도 일부를 공유한다. 도시 전용 이벤트는 이벤트의 도시 필드로 구분한다. 지금은 필드가 없다.

### 3. 후보 도시는 문서에서 관리한다

- .shared/candidate-cities.md 가 기준이다.
- 게임 화면의 업데이트 예정 카드는 이 문서에서 스크립트로 cityCandidates.json 과 문구 키를 만든다.
- 도시를 열 때 후보 문서의 줄이 도시 표로 옮겨진다.

### 4. 단계

1. 도시 표 구조를 만들고 미항 데이터를 src/data/cities/mihang/ 로 옮긴다. 코드는 도시 식별자로 읽는다.
2. photo.placeIds 를 미항 도시 데이터로 옮긴다.
3. 후보 문서에서 카드 데이터를 만드는 스크립트.
4. 검증기를 도시별로 돌린다.

이 구조 변경은 데이터 읽기 코드 전체에 닿는다. 도시를 하나 더 열 때까지는 효과가 없다. M5에 가까운 작업이다. 지금 하면 미리 구조를 잡는 비용이고 나중에 하면 도시를 열 때 비용이다.

## 정해야 할 것

1. 도시 표 구조를 지금 만들지 M5에서 만들지. 추천은 M5 직전이다. 지금은 후보 문서와 photo.placeIds 정리만 한다.
2. 후보 도시 문서와 카드 데이터의 기준을 정한다. 추천은 문서이다.
3. 후보 10곳의 식별자와 그림 파일 위치. 목록은 .shared/candidate-cities.md 에 옮겼다.
4. 도시 전용 이벤트와 NPC를 둘지.
