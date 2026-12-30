import { balance } from './balance'

// 하루 네 구간이다. 오전과 점심과 오후와 저녁이다(2026-12-30 사용자 결정). 값은 balance.json 의 segments 이다. 시각은 0시 기준 시이다.
export interface Segment {
  id: string
  from: number
  to: number
}
export const SEGMENTS: Segment[] = balance.segments.list
// 시작 분이 들어가는 구간 번호이다. 구간 밖이면 -1이다.
export const segmentIndexOf = (minute: number): number => SEGMENTS.findIndex((s) => minute >= s.from * 60 && minute < s.to * 60)

// 식사 구간과 거르면 더 드는 체력이다. 점심 4, 저녁 6이다. 휴식(방문 없음)에는 매기지 않는다.
export const HUNGER: Record<string, number> = balance.segments.hunger
// 늘 식사인 곳과 식사 카드와 구경 카드로 나뉘는 곳이다. 카페와 새벽 어시장 투어는 음식 태그가 있어도 식사가 아니다.
export const MEAL_ALWAYS: string[] = balance.segments.mealAlways
export const MEAL_CHOICE: string[] = balance.segments.mealChoice
// 이 배치가 식사인지 본다. 시장은 구경 카드로 고르지 않았으면 식사이다.
export const isMealVisit = (placeId: string, meal?: boolean): boolean => MEAL_ALWAYS.includes(placeId) || (MEAL_CHOICE.includes(placeId) && meal !== false)
