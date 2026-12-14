import type { GameEvent } from '../data/events'
import type { City, Guest, Place } from '../data/types'
import { budgetTotal, dayCost, itineraryCost, satisfactionTimeline, staminaTimeline, totalPenalty } from './itinerary'
import type { Itinerary } from './itinerary'
import { eventKey } from './events'

// 임시 수치이다. 밸런스 조정은 하지 않았다.
export type Grade = 'S' | 'A' | 'B' | 'C' | 'D' | 'F'
export const GRADE_CUTS: [Grade, number][] = [['S', 85], ['A', 70], ['B', 55], ['C', 40], ['D', 25], ['F', -Infinity]]
export const GRADE_FEE_RATE: Record<Grade, number> = { S: 1.5, A: 1.2, B: 1, C: 0.8, D: 0.5, F: 0.2 }
export const BASE_FEE_PER_NIGHT = 100000
export const OVER_BUDGET_PENALTY = 15
export const ZERO_STAMINA_PENALTY = 5

export interface DaySettlement {
  events: GameEvent[]
  eventScore: number
  stamina: number
  satisfaction: number
  cost: number
  eventCost: number
}

export interface Settlement {
  days: DaySettlement[]
  score: number
  grade: Grade
  overBudget: boolean
  planPenalty: number
  budgetPenalty: number
  staminaPenalty: number
  baseFee: number
  fee: number
  review: string
}

const REVIEWS: Record<Grade, string[]> = {
  S: ['일정도 가이드도 완벽했습니다. 다음 여행도 부탁하고 싶습니다.', '꿈꾸던 여행이었습니다. 모든 순간이 좋았습니다.'],
  A: ['만족스러운 여행이었습니다. 추천하고 싶습니다.', '대체로 훌륭했습니다. 아쉬운 점은 거의 없습니다.'],
  B: ['무난하게 즐겼습니다. 몇 가지는 아쉬웠습니다.', '나쁘지 않았습니다. 다음에는 조금 더 맞춰 주면 좋겠습니다.'],
  C: ['기대에는 못 미쳤습니다. 일정이 우리와 잘 맞지 않았습니다.', '힘든 순간이 많았습니다. 보통 수준이었습니다.'],
  D: ['많이 불편했습니다. 다시 맡기기는 어렵습니다.', '지치고 실망스러운 여행이었습니다.'],
  F: ['여행을 망쳤습니다. 환불을 요구하고 싶습니다.', '최악이었습니다. 두 번 다시 이용하지 않겠습니다.'],
}

export const gradeOf = (score: number): Grade => GRADE_CUTS.find(([, cut]) => score >= cut)?.[0] ?? 'F'

export function settle(it: Itinerary, guest: Guest, city: City, places: Place[], rolled: Record<string, GameEvent[]>): Settlement {
  const stamina = staminaTimeline(it, guest, places)
  const satisfaction = satisfactionTimeline(it, guest, places)
  let evStamina = 0
  let evSat = 0
  const days = it.days.map((day, d): DaySettlement => {
    const events = day.placements.flatMap((pl) => rolled[eventKey(d, pl.placeId)] ?? [])
    evStamina += events.reduce((a, e) => a + e.stamina, 0)
    evSat += events.reduce((a, e) => a + e.satisfaction, 0)
    const eventCost = events.reduce((a, e) => a + e.cost, 0)
    return {
      events,
      eventScore: events.reduce((a, e) => a + e.satisfaction, 0),
      stamina: Math.max(0, Math.round(stamina[d].end + evStamina)),
      satisfaction: Math.min(100, Math.max(0, Math.round(satisfaction[d].end + evSat))),
      cost: dayCost(it, d, guest, places) + eventCost,
      eventCost,
    }
  })
  const overBudget = days.reduce((a, d) => a + d.cost, 0) > budgetTotal(guest) || itineraryCost(it, guest, places) > budgetTotal(guest)
  const budgetPenalty = overBudget ? OVER_BUDGET_PENALTY : 0
  const staminaPenalty = days.filter((d) => d.stamina <= 0).length * ZERO_STAMINA_PENALTY
  const planPenalty = totalPenalty(it, places, guest)
  const base = days.at(-1)?.satisfaction ?? 0
  const score = Math.round(base - budgetPenalty - staminaPenalty)
  const grade = gradeOf(score)
  const baseFee = BASE_FEE_PER_NIGHT * it.nights
  // 궁합 계수는 정산에만 쓰고 화면에 공개하지 않는다.
  const fee = Math.round((baseFee * GRADE_FEE_RATE[grade] * (city.guestAffinity[guest.id] ?? 1)) / 10000) * 10000
  const reviews = REVIEWS[grade]
  return { days, score, grade, overBudget, planPenalty, budgetPenalty, staminaPenalty, baseFee, fee, review: reviews[Math.floor(Math.random() * reviews.length)] }
}
