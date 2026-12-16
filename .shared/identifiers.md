# 식별자 표

세션 44에서 확정했다. 식별자는 한 번 정하면 바꾸지 않는다.
이 표는 `src/data`의 현재 값을 기준으로 한다. 계획서 초안의 이름과 다른 곳은 코드의 값을 따랐다.
이유는 식별자가 이미 코드와 지도 좌표와 그림 파일 이름에 쓰이고 있기 때문이다.

## 도시

| 표시 이름 | 식별자 |
| --- | --- |
| 미항 | mihang |

## 구역

| 표시 이름 | 식별자 | 계획서 초안 |
| --- | --- | --- |
| 항구 | port | harbor |
| 구도심 | oldtown | 같음 |
| 해변 | beach | 같음 |
| 언덕 | hill | 같음 |

## 장소

| 표시 이름 | 식별자 | 계획서 초안과 다른 값 |
| --- | --- | --- |
| 미항 수산시장 | fish-market | |
| 등대 전망대 | lighthouse | lighthouse-observatory |
| 파도 해변 산책로 | wave-beach-promenade | wave-beach-walk |
| 구도심 카페거리 | old-town-cafe-street | oldtown-cafe-street |
| 미항 역사박물관 | history-museum | |
| 항구 유람선 선착장 | harbor-cruise | harbor-cruise-pier |
| 새벽 어시장 투어 | dawn-fish-tour | dawn-fish-market-tour |
| 언덕 전망 카페 | hill-view-cafe | |
| 전통시장 먹거리 골목 | traditional-market-food-alley | |
| 해안 자전거길 | coastal-bike-path | coastal-bike-road |
| 어린이 해양체험관 | kids-ocean-center | kids-marine-center |
| 미항 야시장 | night-market | |
| 항구 해산물 식당거리 | seafood-street | harbor-seafood-street |
| 요트 선착장 | yacht-pier | |
| 구도심 골목 투어 | old-town-alley-tour | oldtown-alley-tour |
| 해변 카페 | beach-cafe | |
| 전망 열차 | scenic-train | view-train |
| 어촌 마을 산책 | fishing-village-walk | |
| 소금 창고 갤러리 | salt-warehouse-gallery | |
| 밤바다 산책로 | night-sea-promenade | night-sea-walk |

## 숙소

숙소 종류는 hotel, guesthouse, resort, pension이다.
숙소 한 곳은 `종류@구역` 형태이다. 예는 `hotel@port`이다.
@ 표기는 규칙의 예외이다. 하이픈 형태로 바꿀지는 결정이 필요하다.

## 손님

family, couple, solo_m, solo_f, riddle, fickle이다.
solo_m과 solo_f는 밑줄이 있어 규칙의 예외이다. 바꿀지는 결정이 필요하다.

## 이벤트

이벤트 49개는 `단계약어숫자-이름` 형태이다. 예는 `pos1-street-snack`이다.
선택지는 이벤트 안에서 c1, c2, c3으로 쓴다.
