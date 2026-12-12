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
  earliestStart: number
  latestEnd: number
  desiredNights: number
  partySize: number
  icon: string
  // 첫날 공항 도착 시각과 마지막날 출발 시각이다. 0시 기준 분 단위이다.
  arrivalMinute: number
  departureMinute: number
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
  start: [number, number]
  end: [number, number]
  nightsWeights: Record<string, number>
  // 도착과 출발 시각을 뽑는 시 단위 범위이다. 30분 단위로 맞춘다.
  arrival: [number, number]
  departure: [number, number]
}

export type Tone = 'sea' | 'red' | 'green' | 'orange'

export interface Zone {
  id: string
  name: string
  tone: Tone
}

// 이동 수단 하나의 임시 수치. 비용은 한 번 이동할 때 기본 비용과 킬로미터당 비용이다.
// perPerson이 참이면 인원수를 곱하고, 거짓이면 차량 한 대 값이다. dayFixedCost는 그날 한 번만 더한다.
export interface TransportMode {
  id: string
  name: string
  speedKmh: number
  baseCost: number
  costPerKm: number
  perPerson: boolean
  dayFixedCost: number
  fatiguePer10Min: number
}

export type LodgingGrade = 'low' | 'medium' | 'high'

export interface Lodging {
  id: string
  name: string
  zoneId: string
  grade: LodgingGrade
  costLevel: CostLevel
  icon: string
}
