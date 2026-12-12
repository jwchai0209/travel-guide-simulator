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
}

export interface City {
  id: string
  name: string
  description: string
  // 손님 id별 궁합 계수. 정산에만 쓰고 화면에 공개하지 않는다.
  guestAffinity: Record<string, number>
}
