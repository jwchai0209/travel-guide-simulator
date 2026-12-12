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
