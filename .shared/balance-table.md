# 밸런스 수치 표

이 문서는 scripts/build-balance-doc.mjs 가 만든다. 손으로 고치지 않는다.
값은 src/data/balance.json 에 있고 설명은 src/data/balance.labels.json 에 있다.
모든 수치는 임시값이다. 밸런스 조정은 하지 않았다.
표의 null은 하한 없음이다.

## 정산

| 키 | 값 | 설명 |
|---|---|---|
| settlement.gradeCuts | [["S",100],["A",72],["B",50],["C",32],["D",18]] | 등급을 나누는 점수 경계. 위에서부터 읽고 처음 맞는 등급이다. F는 그 아래 전부이다 |
| settlement.fee.perPersonFixed | 10000 | 손님 한 명당 고정 가이드비(원) |
| settlement.fee.fixedRate | {"S":1,"A":1,"B":1,"C":1,"D":0.8,"F":0.5} | 등급별 고정비 배율. 낮은 등급은 고정비가 줄어든다 |
| settlement.fee.tipPerPerson | {"S":20000,"A":14000,"B":8000,"C":3000,"D":0,"F":0} | 등급별 손님 한 명당 팁(원) |
| settlement.feeCapRatio | 0.5 | 최종 가이드비가 손님 총예산에서 차지하는 최대 비율 |
| settlement.feeRoundUnit | 1000 | 가이드비를 반올림하는 단위(원) |
| settlement.overBudgetPenalty | 15 | 예산을 넘었을 때 점수에서 빼는 값 |
| settlement.zeroStaminaPenalty | 5 | 체력이 바닥난 날마다 점수에서 빼는 값 |
| settlement.minScore | 0 | 점수의 최저점. 이보다 낮게 내려가지 않는다 |

## growth

| 키 | 값 | 설명 |
|---|---|---|
| growth.xpByGrade | {"S":100,"A":70,"B":45,"C":25,"D":10,"F":5} | 판의 등급별 기본 경험치 |
| growth.xpScoreBonus | 0.1 | 같은 등급 안에서 점수가 높을수록 더하는 경험치의 최대 비율 |
| growth.levelBase | 50 | 레벨 n에서 n+1로 가는 데 필요한 경험치의 기본값. 필요량은 기본값 더하기 증가분 곱하기 n이다 |
| growth.levelStep | 10 | 레벨이 한 단계 오를 때마다 필요한 경험치가 느는 양 |
| growth.maxLevel | 30 | 최대 레벨 |
| growth.balanceCapBase | 300000 | 가이드비 잔액 상한의 기본값(원) |
| growth.balanceCapPerLevel | 100000 | 레벨마다 오르는 잔액 상한(원) |
| growth.recordsKeep | 20 | 프로필에 남기는 최근 판 기록 수 |
| growth.trendWindow | 5 | 평판 추세를 보는 최근 판 수 |
| growth.trendDelta | 3 | 추세 표시(오름과 내림)가 바뀌는 점수 차이 |

## 일정과 체력과 예산

| 키 | 값 | 설명 |
|---|---|---|
| itinerary.tripNights | 3 | 여행 박 수 |
| itinerary.snapMinutes | 10 | 시간을 맞추는 단위(분) |
| itinerary.slotMinutes | 30 | 체류 시간을 늘리고 줄이는 칸 하나의 길이(분) |
| itinerary.dayStartMinute | 360 | 하루 일정이 시작하는 시각(0시부터 분) |
| itinerary.dayEndMinute | 1380 | 하루 일정이 끝나는 시각(0시부터 분) |
| itinerary.outOfHoursPenalty | 5 | 적합 시간대 밖 장소마다 만족도에서 빼는 값 |
| itinerary.inBestHoursBonus | 3 | 적합 시간대 안 장소마다 만족도에 더하는 값 |
| itinerary.requiredMissingPenalty | 20 | 빠진 필수 장소마다 만족도에서 빼는 값 |
| itinerary.luggagePenalty | 2 | 짐을 든 채 도착한 장소마다 만족도에서 빼는 기본값. 이동 수단 계수를 곱한다 |
| itinerary.earlyCheckInAdvance | 120 | 얼리 체크인으로 보는 기준 시간(분) |
| itinerary.checkInStayMinutes | 30 | 체크인 카드가 시간표에서 차지하는 시간(분) |
| itinerary.luggageModeFactor.rental | 0 | 짐을 든 채 렌터카로 도착할 때 짐 감점에 곱하는 계수 |
| itinerary.luggageModeFactor.taxi | 0.5 | 짐을 든 채 택시로 도착할 때 짐 감점에 곱하는 계수 |
| itinerary.luggageModeFactor.walk | 0.75 | 짐을 든 채 걸어서 도착할 때 짐 감점에 곱하는 계수 |
| itinerary.luggageModeFactor.transit | 1 | 짐을 든 채 대중교통으로 도착할 때 짐 감점에 곱하는 계수 |
| itinerary.sleepFullHours | 8 | 밤 회복이 줄지 않는 수면 시간(시간). 이 이상이면 계수가 1이다 |
| itinerary.sleepMinHours | 4 | 밤 회복이 가장 줄어드는 수면 시간(시간). 이 이하이면 최소 계수이다 |
| itinerary.sleepMinFactor | 0.7 | 수면이 최소 시간 이하일 때 밤 회복에 곱하는 계수 |
| itinerary.sleepLeadMinutes | 60 | 숙소 도착과 취침 사이, 기상과 출발 사이를 합쳐 수면에서 빼는 시간(분) |
| itinerary.placeLoadFree | 3 | 부담 없이 하루에 갈 수 있는 장소 수 |
| itinerary.placeLoadCost | 2 | 그 수를 넘는 장소마다 늘어나는 체력 소모 |
| itinerary.outsideRestRate | 2 | 숙소 밖 빈 시간 한 시간당 회복하는 체력 |
| itinerary.nightFromMinute | 1320 | 숙소 휴식 시간이 1배로 계산되기 시작하는 시각 |
| itinerary.nightToMinute | 420 | 숙소 휴식 시간이 1배로 계산되는 끝 시각 |
| itinerary.daytimeRestWeight | 0.5 | 낮 시간 숙소 휴식의 가중치 |
| itinerary.areaRestFactor | {"downtown":1,"outskirts":1.1} | 숙소 위치별 회복 계수 |
| itinerary.dayRestFactorMin | 0.6 | 날짜가 지나며 줄어드는 회복 계수의 하한 |
| itinerary.dayRestFactorStep | 0.1 | 밤마다 줄어드는 회복 계수 |
| itinerary.costPerPerson | {"free":0,"low":10000,"medium":30000,"high":60000} | 장소 비용 등급별 1인 금액(원) |
| itinerary.budgetBase | {"low":600000,"medium":1000000,"high":1500000} | 예산 단계별 기본 예산(원) |
| itinerary.budgetPerPerson | {"low":50000,"medium":80000,"high":120000} | 예산 단계별 1인 추가 예산(원) |
| itinerary.typicalReturnMinute | 1260 | 숙소 회복량 예시에서 쓰는 귀환 시각 |
| itinerary.typicalDepartMinute | 540 | 숙소 회복량 예시에서 쓰는 출발 시각 |
| itinerary.satisfactionStart | 50 | 만족도의 시작 값 |
| itinerary.satisfactionPerMatch | 3 | 선호 태그와 겹치는 장소마다 더하는 만족도 |

## 이벤트

| 키 | 값 | 설명 |
|---|---|---|
| events.extensionUnitMinutes | 10 | 연장 체류에서 이벤트를 한 번 더 굴리는 단위(분) |
| events.extensionBaseChance | 0.1 | 연장 체류 이벤트의 기본 확률 |
| events.extensionCoef | 0.5 | 연장 체류 이벤트 확률에 곱하는 계수 |
| events.specialChance | 0.05 | 특별 이벤트가 나올 확률 |
| events.veryRareShare | 0.25 | 특별 이벤트 중 매우 희소가 나올 비율 |
| events.hiddenChance | 0.35 | 히든 손님 전용 이벤트를 먼저 굴리는 확률 |
| events.tightPlaceCount | 4 | 부정 이벤트가 늘어나는 하루 장소 수 |
| events.baseWeight | {"positive":3,"neutral":4,"negative":3} | 이벤트 종류별 기본 가중치 |
| events.tierWeight | [3,2,1] | 1단계부터 3단계까지의 가중치 |
| events.negativeBias.lowStaminaRatio | 0.5 | 체력 비율이 이 값 미만이면 부정 가중치를 키운다 |
| events.negativeBias.lowStaminaFactor | 1.5 | 체력이 낮을 때 부정 가중치 배율 |
| events.negativeBias.tightFactor | 1.5 | 하루 장소가 많을 때 부정 가중치 배율 |

## 사진 미니게임

| 키 | 값 | 설명 |
|---|---|---|
| photo.placeIds | ["hill-view-cafe","wave-beach-promenade","lighthouse"] | 사진 장소 식별자 |
| photo.shots | 3 | 사진 게이지의 촬영 횟수 |
| photo.periods | [2000,1700,1400] | 촬영마다 게이지가 한 번 왕복하는 시간(ms) |
| photo.zoneHalf | 0.06 | 가장 좋은 구간의 반폭 |
| photo.tagBonus | 1.2 | 사진 태그 손님의 만족도 증가 배율 |
| photo.effect.highScore | 80 | 이 점수 이상이면 체력이 오른다 |
| photo.effect.lowScore | 30 | 이 점수 미만이면 체력이 내리고 비용이 는다 |
| photo.effect.staminaGain | 2 | 높은 점수의 체력 증가 |
| photo.effect.staminaLoss | 2 | 낮은 점수의 체력 감소 |
| photo.effect.satisfactionBase | 50 | 만족도 변화가 0이 되는 점수 |
| photo.effect.satisfactionDivisor | 5 | 점수 차이를 만족도로 바꾸는 나눗수 |
| photo.effect.costSavingScore | 90 | 이 점수 이상이면 비용이 준다 |
| photo.effect.costSaving | 5000 | 비용 절감액(원) |
| photo.effect.costPenalty | 5000 | 비용 증가액(원) |

## 미니게임 공통

| 키 | 값 | 설명 |
|---|---|---|
| minigames.attempts | 5 | 미니게임 한 판의 시도 횟수 |
| minigames.points | 20 | 성공 한 번의 점수 |
| minigames.fullRatio | 0.6 | 점수 계수가 1인 체력 비율. 장소 도착 시 체력이 손님 체력의 이 비율 이상이다 |
| minigames.lowRatio | 0.3 | 체력이 충분 비율 아래이고 이 비율 이상이면 낮음 계수를 쓴다 |
| minigames.lowFactor | 0.8 | 체력이 낮을 때의 점수 계수 |
| minigames.veryLowFactor | 0.5 | 체력이 낮음 비율 아래이고 0보다 클 때의 점수 계수. 체력이 0 이하이면 점수를 얻지 못한다 |
| minigames.shutterHalf | 0.12 | 셔터형 성공 범위의 반폭. 화면 폭을 1로 본다 |
| minigames.shutterPeriodMs | 1800 | 셔터형 대상이 한 번 왕복하는 시간(ms) |
| minigames.swipeMinDistance | 30 | 스와이프로 인정하는 최소 이동 거리(픽셀) |

## 해산물 찾기

| 키 | 값 | 설명 |
|---|---|---|
| seafood.count | 3 | 찾아야 하는 해산물 수 |
| seafood.secs | 20 | 제한 시간(초) |
| seafood.wrongPenalty | 3 | 틀렸을 때 깎이는 시간(초) |
| seafood.hintAfter | 7 | 힌트가 나오기까지 걸리는 시간(초) |

## 최종 제안서

| 키 | 값 | 설명 |
|---|---|---|
| proposal.staminaTable | [{"from":0.5,"score":100},{"from":0.3,"score":70},{"from":0.1,"score":40},{"from":null,"score":0}] | 체력 점수 표. 비율이 from 이상인 첫 줄의 점수를 쓴다. null은 하한 없음이다 |
| proposal.budgetTable | [{"from":0.15,"score":100},{"from":0.05,"score":70},{"from":0,"score":40},{"from":null,"score":0}] | 예산 점수 표. 비율이 from 이상인 첫 줄의 점수를 쓴다 |
| proposal.preferenceTable | [{"from":0.8,"score":100},{"from":0.6,"score":70},{"from":0.4,"score":40},{"from":null,"score":0}] | 선호 점수 표. 비율이 from 이상인 첫 줄의 점수를 쓴다 |
| proposal.reactionCuts | [{"from":70,"reaction":"like"},{"from":40,"reaction":"soso"},{"from":null,"reaction":"dislike"}] | 세 점수의 평균으로 손님 반응을 정하는 경계 |
| proposal.bonus | {"like":{"stamina":10,"budget":100000},"soso":{"stamina":5,"budget":30000},"dislike":{"stamina":0,"budget":0}} | 반응별 체력 보너스와 예산 보너스(원) |

## 회차

| 키 | 값 | 설명 |
|---|---|---|
| rounds.generousRounds | 3 | 손님 예산이 넉넉하게 나오는 회차 수 |

## 손님

| 키 | 값 | 설명 |
|---|---|---|
| guests.mustPerDay | 1 | 날마다 뽑는 필수 장소 수 |
| guests.mustDays | 6 | 필수 장소를 뽑는 날 수 |
