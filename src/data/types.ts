export type Tag = '맛집' | '쇼핑' | '사진' | '자연' | '휴식' | '역사' | '가족' | '체험'
export type CostLevel = 'free' | 'low' | 'medium' | 'high'

export interface Place {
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
