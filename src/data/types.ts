export type Tag = '맛집' | '쇼핑' | '사진' | '자연' | '휴식' | '역사' | '가족' | '체험'
export type CostLevel = 'free' | 'low' | 'medium' | 'high'

export interface Place {
  cityId: string
  id: string
  name: string
  tags: Tag[]
  stayMinutes: number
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
  desiredNights: number
  partySize: number
  icon: string
  // 날짜마다 손님이 꼭 가고 싶은 장소 id이다. 손님을 배정할 때 정하고, 인덱스는 일차이다.
  mustVisit: string[][]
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
  budgetWeights: Record<BudgetLevel, number>
  stamina: [number, number]
  nightsWeights: Record<string, number>
}

export type Tone = 'sea' | 'red' | 'green' | 'orange'

export interface Zone {
  id: string
  name: string
  tone: Tone
  // 퍼즐 지도에서 이 지역이 차지하는 조각의 [열, 행] 좌표이다. 첫 조각부터 장소가 순서대로 놓인다. 숙소는 첫 조각에 놓인다.
  cells: [number, number][]
}

export type Cell = readonly [number, number]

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

export type LodgingGrade = 'low' | 'medium' | 'high'

// 숙소 종류. 어느 지역에든 놓을 수 있다. 같은 종류도 지역마다 따로 놓을 수 있다.
export interface LodgingType {
  id: string
  name: string
  grade: LodgingGrade
  costLevel: CostLevel
  icon: string
}

// 종류와 지역이 정해진 숙소. id는 종류와 지역을 합친 값이다.
export interface Lodging {
  id: string
  typeId: string
  name: string
  zoneId: string
  grade: LodgingGrade
  costLevel: CostLevel
  icon: string
}

export type TicketGrade = 'low' | 'medium' | 'high'

// 비행기 티켓. 첫날 공항 도착 시각과 마지막날 공항 출발 시각은 0시 기준 분 단위이다. 가격은 1인 금액이다.
export interface Ticket {
  grade: TicketGrade
  name: string
  arrivalMinute: number
  departureMinute: number
  pricePerPerson: number
}
