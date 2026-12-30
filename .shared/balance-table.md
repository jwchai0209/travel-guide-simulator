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
| itinerary.outOfHoursPenalty | 12 | 적합 시간대 밖 장소마다 만족도에서 빼는 값 |
| itinerary.inBestHoursBonus | 2 | 적합 시간대 안 장소마다 만족도에 더하는 값 |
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
| events.contextPrefBoost | 2 | 손님이 밝힌 취향과 이벤트 태그가 맞을 때 가중치 배율 |
| events.contextFollowBoost | 1.5 | 직전 장소와 이어지는 태그가 있을 때 가중치 배율 |
| events.contextMax | 3 | 맥락 가중치 배율의 상한 |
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

## flights

| 키 | 값 | 설명 |
|---|---|---|
| flights.businessStamina | 6 | 비즈니스석을 고르면 출발 보너스에 더하는 체력 |

## segments

| 키 | 값 | 설명 |
|---|---|---|
| segments.list | [{"id":"morning","from":6,"to":11},{"id":"lunch","from":11,"to":14},{"id":"afternoon","from":14,"to":18},{"id":"evening","from":18,"to":23}] | 하루 네 구간(오전, 점심, 오후, 저녁)의 시작 시와 끝 시. 구간마다 장소 한 곳까지 놓는다 |
| segments.minOpenMinutes | 40 | 집합과 해산 사이와 구간이 이 분 이상 겹치면 그 구간을 연다 |
| segments.hunger | {"lunch":4,"evening":6} | 식사 구간(점심, 저녁)에 식사가 아닌 곳을 가면 더 드는 체력. 휴식에는 매기지 않는다 |
| segments.mealAlways | ["seafood-street"] | 늘 식사로 세는 장소 |
| segments.mealChoice | ["fish-market","traditional-market-food-alley","night-market"] | 식사 카드와 구경 카드로 나뉘는 장소. 구경으로 고르지 않으면 식사이다 |

## visitAct

| 키 | 값 | 설명 |
|---|---|---|
| visitAct. | {"good":2,"ok":0,"bad":-2} | 하이라이트가 아닌 장소 행동의 결과별 만족도 |

## travel

| 키 | 값 | 설명 |
|---|---|---|
| travel.autoWalkMax | 30 | 자동 이동수단에서 도보로 가는 최대 도보 시간(분) |
| travel.autoTransitMax | 90 | 자동 이동수단에서 대중교통으로 가는 최대 도보 시간(분). 넘으면 택시이다 |

## 미니게임 공통

| 키 | 값 | 설명 |
|---|---|---|
| minigames.maxSecs | 30 | 미니게임 한 판의 시간 상한(초). 놀이가 올라온 뒤부터 세며 닿으면 현재 상태로 끝내고 부분 점수를 준다 |
| minigames.sequenceSecs | 20 | 등불 순서의 시간 상한(초). 순서를 보여 주는 동안은 세지 않는다 |
| minigames.hiddenLimitSecs | 60 | 화면이 숨겨진 시간이 이 값을 넘으면 건너뛰기로 처리한다(초) |
| minigames.attempts | 5 | 미니게임 한 판의 시도 횟수 |
| minigames.points | 20 | 성공 한 번의 점수 |
| minigames.fullRatio | 0.6 | 점수 계수가 1인 체력 비율. 장소 도착 시 체력이 손님 체력의 이 비율 이상이다 |
| minigames.lowRatio | 0.3 | 체력이 충분 비율 아래이고 이 비율 이상이면 낮음 계수를 쓴다 |
| minigames.lowFactor | 0.8 | 체력이 낮을 때의 점수 계수 |
| minigames.veryLowFactor | 0.5 | 체력이 낮음 비율 아래이고 0보다 클 때의 점수 계수. 체력이 0 이하이면 점수를 얻지 못한다 |
| minigames.shutterHalf | 0.2 | 셔터형 성공 범위의 반폭. 화면 폭을 1로 본다 |
| minigames.shutterPeriodMs | 2400 | 셔터형 대상이 한 번 왕복하는 시간(ms) |
| minigames.swipeMinDistance | 30 | 스와이프로 인정하는 최소 이동 거리(픽셀) |

## memoryGames

| 키 | 값 | 설명 |
|---|---|---|
| memoryGames.sequence.lamps | 6 | 순서 따라 하기의 등 개수 |
| memoryGames.sequence.startLen | 3 | 처음 보여 주는 순서의 길이 |
| memoryGames.sequence.maxLen | 10 | 맞춰야 하는 가장 긴 순서 |
| memoryGames.sequence.successLen | 6 | 성공으로 치는 순서 길이. 30초 안에 닿을 수 있는 길이로 둔다 |
| memoryGames.sequence.maxMistakes | 2 | 이 횟수만큼 틀리면 끝난다 |
| memoryGames.sequence.flashMs | 300 | 등이 켜져 있는 시간(ms) |
| memoryGames.sequence.gapMs | 80 | 등과 등 사이의 쉬는 시간(ms) |

## dialogue

| 키 | 값 | 설명 |
|---|---|---|
| dialogue.points.right | 2 | 추리 대화에서 정답(취향과 체력 모두 맞음)을 고르면 쌓이는 신뢰 |
| dialogue.points.ok | 1 | 무난한 답(취향이나 체력 중 하나만 맞음)을 고르면 쌓이는 신뢰 |
| dialogue.points.wrong | 0 | 오답을 고르면 쌓이는 신뢰 |
| dialogue.points.quiz | 1 | 선호 퀴즈를 맞힐 때마다 쌓이는 신뢰 |
| dialogue.paceCount.light | 1 | 가볍게 다니는 제안이 하루에 넣는 장소 수 |
| dialogue.paceCount.normal | 2 | 보통으로 다니는 제안이 하루에 넣는 장소 수 |
| dialogue.paceCount.packed | 3 | 빡빡하게 다니는 제안이 하루에 넣는 장소 수 |
| dialogue.paceCuts.light | 70 | 손님 체력이 이 값보다 낮으면 가볍게 다니는 것이 어울린다 |
| dialogue.paceCuts.normal | 90 | 손님 체력이 이 값보다 낮으면 보통으로 다니는 것이 어울린다. 이 값 이상이면 빡빡하게 |
| dialogue.luggageStamina | 70 | 손님 체력이 이 값보다 낮거나 세 명 이상이면 첫날 숙소에 짐부터 맡기는 것이 어울린다 |
| dialogue.tipPerTrust | 3000 | 신뢰 1점마다 정산 팁에 더하는 금액(원) |
| dialogue.unlockAt | 4 | 신뢰가 이 값 이상이면 부정 이벤트에 손님이 믿고 따라 주는 선택지가 열린다 |
| dialogue.trustLoss | 5 | 믿고 따라준다가 붙는 부정 이벤트의 기준. 기본 선택지 중 만족도가 이만큼 이상 떨어지는 것이 있어야 한다. 한 판에 한 번이다 |
| dialogue.trustChoice.stamina | 2 | 손님이 믿고 따라 주는 선택지의 체력 변화 |
| dialogue.trustChoice.satisfaction | 2 | 손님이 믿고 따라 주는 선택지의 만족도 변화 |
| dialogue.trustChoice.cost | 0 | 손님이 믿고 따라 주는 선택지의 비용 변화 |

## stick

| 키 | 값 | 설명 |
|---|---|---|
| stick.helpTrust | 4 | 신뢰가 이 값 이상이면 스틱 놀이마다 손님의 도움이 한 가지 붙는다. 점수에 곱하지 않고 놀이 환경만 바꾼다 |
| stick.radius | 56 | 스틱을 끌 때 값이 가장 커지는 거리(픽셀) |
| stick.balance.secs | 15 | 균형 놀이의 길이(초) |
| stick.balance.maxDrops | 3 | 물건이 이만큼 떨어지면 끝난다 |
| stick.balance.safe | 0.18 | 쟁반 기울기가 이 값 이하이면 안전 구간이다(1이 한계). 좁을수록 어렵다 |
| stick.balance.limit | 1 | 쟁반 기울기가 이 값에 닿으면 물건이 떨어진다 |
| stick.balance.unstable | 1.6 | 가만히 두면 기울기가 저절로 커지는 세기 |
| stick.balance.gain | 6 | 스틱으로 쟁반을 세우는 힘 |
| stick.balance.damping | 1.1 | 흔들림을 줄이는 정도 |
| stick.balance.disturbance | 1.4 | 바람이 미는 세기 |
| stick.balance.gustAmp | 2.4 | 돌풍이 미는 세기. 돌풍은 방향을 바꿔 가며 여러 번 분다 |
| stick.balance.gustWarn | 0.7 | 돌풍이 닿기 이만큼(초) 전에 화면에 미리 방향을 보인다 |
| stick.balance.helpSafeBonus | 0.35 | 손님의 도움이 있을 때 안전 구간이 넓어지는 비율 |
| stick.winding.target | 90 | 줄을 끝까지 감는 데 필요한 각도(라디안 합) |
| stick.winding.omegaMax | 10 | 장력이 가장 높아지는 각속도(라디안 매초) |
| stick.winding.lag | 0.35 | 장력이 각속도를 따라가는 시간(초) |
| stick.winding.limit | 0.82 | 장력이 이 값을 넘으면 줄이 풀린다 |
| stick.winding.loss | 8 | 줄이 풀릴 때 잃는 감은 양 |
| stick.winding.slipShare | 0.3 | 풀림이 최대일 때 점수에서 깎는 비율 |
| stick.winding.slipMax | 4 | 점수에서 풀림 감점이 최대가 되는 횟수 |
| stick.winding.surgePull | 0.55 | 물고기가 당기는 순간 장력 목표에 더해지는 값. 이때 빨리 감으면 줄이 풀린다 |
| stick.winding.surgeWarn | 0.7 | 물고기가 당기기 이만큼(초) 전에 화면에 미리 알린다 |
| stick.tracking.secs | 20 | 추적 셔터 놀이의 길이(초). 시간이 끝나면 지금 조준점으로 한 장 찍은 것으로 본다 |
| stick.tracking.radius | 0.1 | 조준점이 피사체에 이만큼 가까우면 잠금이 찬다(화면 크기를 1로 본다) |
| stick.tracking.aimSpeed | 0.9 | 스틱을 끝까지 밀었을 때 조준점이 움직이는 속도(화면 크기 매초) |
| stick.tracking.lockSecs | 0.5 | 잠금이 가득 차는 데 걸리는 시간(초) |
| stick.tracking.maxShots | 3 | 찍을 수 있는 사진 수. 가장 좋은 한 장이 점수이다 |
| stick.tracking.walkerHalf | 0.07 | 행인이 피사체를 가리는 범위의 반폭 |
| stick.tracking.helpRadiusBonus | 0.3 | 손님의 도움이 있을 때 잠금 반경이 커지는 비율 |
| stick.tracking.focusSecs | 1.4 | 잠금이 찬 뒤 피사체가 흐려졌다 또렷해졌다 하는 주기(초). 가장 또렷할 때 찍으면 점수가 높다 |
| stick.tracking.goodScore | 60 | 이 점수 이상으로 찍은 사진은 성공 표시를 낸다 |
| stick.steer.length | 100 | 손님에게 가는 거리 |
| stick.steer.speed | 7.5 | 앞으로 가는 속도(거리 매초) |
| stick.steer.maxVx | 1.1 | 스틱을 끝까지 밀었을 때 옆으로 가는 속도(화면 폭 매초) |
| stick.steer.inertia | 0.25 | 옆으로 움직임이 스틱을 따라가는 시간(초) |
| stick.steer.slowFactor | 0.45 | 부딪힌 뒤 느려지는 비율 |
| stick.steer.slowSecs | 0.8 | 부딪힌 뒤 느린 상태가 이어지는 시간(초) |
| stick.steer.hitDepth | 1.1 | 행인과 부딪히는 앞뒤 거리 |
| stick.steer.hitHalf | 0.07 | 행인과 부딪히는 좌우 반폭(화면 폭 기준) |
| stick.steer.firstAt | 16 | 첫 행인이 나오는 거리 |
| stick.steer.gapMin | 5 | 행인 사이의 가장 짧은 거리 |
| stick.steer.gapMax | 9 | 행인 사이의 가장 긴 거리 |
| stick.steer.walk | 2.5 | 행인이 가이드 쪽으로 걸어오는 속도(거리 단위 초당) |
| stick.steer.gapEarly | 0.5 | 출발 때 행인 간격이 늘어나는 비율(0.5이면 1.5배) |
| stick.steer.gapLate | 0.6 | 손님 앞에서 행인 간격 배율(0.6이면 0.6배) |
| stick.steer.zoomEnd | 1.3 | 손님 앞에서 화면 확대 배율 |
| stick.steer.xMin | 0.2 | 가이드가 갈 수 있는 가장 왼쪽 가로 비율 |
| stick.steer.xMax | 0.8 | 가이드가 갈 수 있는 가장 오른쪽 가로 비율 |
| stick.steer.diagShare | 0.25 | 대각선으로 걷는 행인 비율 |
| stick.steer.curveShare | 0.2 | 곡선으로 흔들리며 걷는 행인 비율 |
| stick.steer.staticShare | 0.15 | 길 위 고정 건물(가판대 등) 비율 |
| stick.steer.diagSpeed | 0.09 | 대각선 행인의 가로 속도(초당 화면 폭 비율) |
| stick.steer.curveAmp | 0.13 | 곡선 행인의 좌우 흔들림 폭(화면 폭 비율) |
| stick.steer.curveFreq | 1.7 | 곡선 행인의 흔들림 빠르기 |
| stick.steer.staticHalf | 0.1 | 고정 건물의 반폭(화면 폭 비율) |
| stick.steer.aheadEnd | 0.6 | 손님 앞에서 보이는 앞 거리 비율 |
| stick.steer.hitMax | 6 | 점수에서 접촉 감점이 최대가 되는 횟수 |
| stick.steer.fastAt | 10 | 이 시간(초) 안에 도착하면 속도 가점이 최대이다 |
| stick.steer.slowCap | 24 | 이 시간(초) 이후 도착하면 속도 가점이 없다 |

## puzzle

| 키 | 값 | 설명 |
|---|---|---|
| puzzle.cols | 4 | 조각 퍼즐의 열 수 |
| puzzle.rows | 3 | 조각 퍼즐의 행 수 |
| puzzle.secs | 30 | 조각 퍼즐 제한 시간(초) |
| puzzle.refSharpSecs | 4 | 완성 사진이 선명하게 보이는 처음 시간(초) |
| puzzle.refBlurSecs | 16 | 그 뒤 완성 사진이 흐려지는 시간(초). 다 흐려진 뒤에는 윤곽만 남는다 |
| puzzle.refBlurMax | 0.05 | 가장 흐린 정도. 완성 사진 폭에 대한 흐림 반경 비율이다 |
| puzzle.foundShare | 0.6 | 점수에서 제자리 조각이 차지하는 비율. 나머지는 모두 맞췄을 때 남은 시간으로 받는다 |
| puzzle.maxFixed | 1 | 섞은 직후 제자리에 있어도 되는 조각의 최대 수 |

## runner

| 키 | 값 | 설명 |
|---|---|---|
| runner.secs | 26 | 탑뷰 달리기 제한 시간(초) |
| runner.runSecs | 14 | 한 번도 안 부딪히고 달릴 때 목적지까지 걸리는 시간(초) |
| runner.rows | 12 | 장애물 줄 수 |
| runner.view | 0.3 | 화면에 보이는 앞쪽 거리(진행 비율) |
| runner.courseEnd | 0.9 | 마지막 장애물 줄의 위치(진행 비율) |
| runner.doubleChance | 0.5 | 한 줄에 장애물이 두 개 나올 확률 |
| runner.laneSpeed | 7 | 줄을 옮길 때 몸이 움직이는 속도(줄 수 초당) |
| runner.obsHalfY | 0.022 | 장애물의 세로 반폭(진행 비율) |
| runner.playerHalfY | 0.018 | 몸의 세로 반폭(진행 비율) |
| runner.obsHalfW | 0.42 | 장애물의 가로 반폭(줄 폭 기준) |
| runner.playerHalfW | 0.3 | 몸의 가로 반폭(줄 폭 기준) |
| runner.slowFactor | 0.5 | 부딪힌 뒤 속도 배율 |
| runner.slowSecs | 1 | 부딪힌 뒤 느려지는 시간(초) |
| runner.hitPenalty | 15 | 부딪힌 횟수당 감점 |
| runner.arrivedFloor | 40 | 도착했을 때 최저 점수 |
| runner.partialMax | 70 | 도착하지 못했을 때 최대 점수(간 거리 비율에 곱함) |

## talk

| 키 | 값 | 설명 |
|---|---|---|
| talk.maxAsks | 4 | 손님에게 물을 수 있는 화제 수 |
| talk.clueAt | 2 | 숨은 장소 단서가 나오는 질문 순서 |

## fruitMerge

| 키 | 값 | 설명 |
|---|---|---|
| fruitMerge.drops | 15 | 과일 합치기에서 떨어뜨릴 수 있는 횟수 |
| fruitMerge.target | 5 | 만들어야 하는 목표 단계 |
| fruitMerge.weights | [5,3,2] | 새로 나오는 과일이 1단계 2단계 3단계일 가중치 |

## 해산물 찾기

| 키 | 값 | 설명 |
|---|---|---|
| seafood.count | 5 | 찾아야 하는 해산물 수 |
| seafood.secs | 24 | 찾는 시간(초). 미리보기 시간은 포함하지 않는다 |
| seafood.previewSecs | 3 | 시작 전에 대상 해산물 이름을 보여 주는 시간(초) |
| seafood.wrongPenalty | 3 | 틀렸을 때 깎이는 시간(초) |
| seafood.hintAfter | 8 | 새로 찾지 못한 채 이 시간이 지나면 대상 이름을 다시 보여 준다(초) |
| seafood.hintShowSecs | 1.5 | 다시 보여 주는 시간(초) |
| seafood.foundShare | 0.6 | 점수에서 찾은 개수가 차지하는 비율. 나머지는 모두 찾았을 때 남은 시간으로 받는다 |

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
