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
  fixedTags: Tag[]
  tagPool: Tag[]
  pickCount: number
  budgetWeights: Record<BudgetLevel, number>
  stamina: [number, number]
  start: [number, number]
  end: [number, number]
  nightsWeights: Record<string, number>
}
