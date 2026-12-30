// 태그 식별자는 영문이다. 표시 이름은 문구 표(ui.tag.*)에서 가져온다.
export type Tag = 'food' | 'shopping' | 'photo' | 'nature' | 'rest' | 'history' | 'family' | 'experience'
export type CostLevel = 'free' | 'low' | 'medium' | 'high'

export interface Place {
  cityId: string
  id: string
  name: string
  tags: Tag[]
  // 최소 체류 시간이다. 처음 배치할 때 이 길이만큼 슬롯을 차지한다.
  stayMinutes: number
  // 최대 체류 시간이다. 체류를 늘려도 이 길이를 넘지 못한다.
  maxStayMinutes: number
  costLevel: CostLevel
  crowdedNote: string
  bestStartHour: number
  bestEndHour: number
  zoneId: string
  staminaCost: number
  // 그림 파일 이름. src/assets/places 안에 같은 이름의 파일이 있으면 카드에 보인다.
  image: string
  // 그림 파일이 없을 때 카드 그림 자리에 보이는 이모지이다.
  icon: string
}

export type BudgetLevel = 'low' | 'medium' | 'high'

export interface Guest {
  id: string
  name: string
  party: string
  preferredTags: Tag[]
  budgetLevel: BudgetLevel
  stamina: number
  partySize: number
  icon: string
  // 인게임 캐릭터 그림 주소이다. 그림이 없는 손님은 빈 배열이고 이모지를 쓴다.
  portraits: string[]
  // 스프라이트 시트 이름이다. 가족과 커플은 구성원 수만큼 있다. 손님을 배정할 때 정한다.
  sprites: string[]
  // 손님이 꼭 가고 싶은 장소이다. 숨은 장소 하나만 들어 있다. 인덱스는 이전 구조의 일차이고 지금은 첫 칸에만 있다.
  mustVisit: string[][]
  // 숙소 선호이다. 숙소 종류 id이다. 장소 선호 셋에 이은 네 번째 선호이다.
  lodgingPref: string
  // 선호 태그마다 추천하는 장소 한 곳이다. 대화로 선호를 알면 이 장소를 보여 준다.
  prefPlaces: Record<string, string>
  // 손님이 꼭 가고 싶은 숨은 장소이다. 대화 중 단서로만 나온다.
  hiddenPlace: string
}

export interface City {
  id: string
  name: string
  description: string
  // 손님 id별 궁합 계수. 정산에만 쓰고 화면에 공개하지 않는다.
  guestAffinity: Record<string, number>
}

// 손님 유형의 범위 정의. 배정할 때마다 이 범위 안에서 수치를 뽑아 Guest를 만든다.
export interface GuestDef {
  id: string
  name: string
  party: string
  partySize: number
  icon: string
  fixedTags: Tag[]
  tagPool: Tag[]
  pickCount: number
  // 숙소 종류별 선호 가중치이다. 배정할 때 숙소 선호를 하나 뽑는다.
  lodgingWeights: Record<string, number>
  budgetWeights: Record<BudgetLevel, number>
  stamina: [number, number]
  // 랜덤 배정 가중치이다. 전체 합 대비 비율이 배정 확률이 된다.
  spawnWeight: number
  // 히든 손님 여부이다.
  hidden?: boolean
}

export type Tone = 'sea' | 'red' | 'green' | 'orange'
// 도심지는 항구와 구도심이고 외곽은 해변과 언덕이다.
export type Area = 'downtown' | 'outskirts'

export interface Zone {
  id: string
  name: string
  tone: Tone
  area: Area
}

export type Point = readonly [number, number]

// 이동 수단 하나의 임시 수치. 이동 시간과 비용은 지도에서 건너는 조각 수로 계산한다. 비용은 한 번 이동할 때 기본 비용과 조각당 비용이다.
// perPerson이 참이면 인원수를 곱하고, 거짓이면 차량 한 대 값이다. dayFixedCost는 그날 한 번만 더한다.
export interface TransportMode {
  id: string
  name: string
  minutesPerPiece: number
  baseCost: number
  costPerPiece: number
  perPerson: boolean
  dayFixedCost: number
  fatiguePer10Min: number
}

// 숙소 종류. 도심지 종류는 호텔과 게스트하우스이고 외곽 종류는 리조트와 펜션이다. 비쌀수록 회복량이 크다.
export interface LodgingType {
  id: string
  name: string
  area: Area
  nightCost: number
  // 표준 체크인 시각이다(0시 기준 분). 이보다 이르게 체크인 카드를 놓으면 얼리 체크인이다.
  checkInMinute: number
  // 체크인 시각 전에 들어갈 때 내는 얼리 체크인 추가 요금이다.
  earlyCheckInFee: number
  // 숙소에서 쉴 때 한 시간에 회복하는 체력이다.
  restPerHour: number
  icon: string
}

// 지도에 고정된 숙소. id는 종류와 지역을 합친 값이다.
export interface Lodging {
  id: string
  typeId: string
  name: string
  zoneId: string
  area: Area
  nightCost: number
  checkInMinute: number
  earlyCheckInFee: number
  restPerHour: number
  icon: string
}

// 표 번호이다(A1에서 E4). 옛 등급 이름(business 등)도 들어올 수 있고 data/flights.ts 가 표 번호로 바꿔 읽는다.
export type TicketGrade = string

// 비행기 티켓. 첫날 공항 도착 시각과 마지막날 공항 출발 시각은 0시 기준 분 단위이다. 가격은 1인 금액이다.
export interface Ticket {
  grade: TicketGrade
  // 표 묶음(A에서 E)과 항공사와 좌석 등급이다.
  group: string
  airline: string
  cls: 'economy' | 'business'
  name: string
  arrivalMinute: number
  departureMinute: number
  pricePerPerson: number
}
