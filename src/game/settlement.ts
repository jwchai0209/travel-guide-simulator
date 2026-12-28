import { balance } from '../data/balance'
import type { GameEvent } from '../data/events'
import type { City, Guest, Place } from '../data/types'
import { budgetTotal, dayCost, itineraryCost, satisfactionTimeline, staminaWithEvents, totalBonus, totalPenalty } from './itinerary'
import type { Itinerary } from './itinerary'
import { eventKey } from './events'
import type { Rng } from './rng'
import { poolKeyOf, reviewPools } from '../data/reviews'

// 임시 수치이다. 밸런스 조정은 하지 않았다.
export type Grade = 'S' | 'A' | 'B' | 'C' | 'D' | 'F'
export const GRADE_CUTS: [Grade, number][] = [...(balance.settlement.gradeCuts as [Grade, number][]), ['F', -Infinity]]
// 가이드비는 손님 한 명당 고정비에 등급별 팁을 더한다. 낮은 등급은 고정비도 줄어든다.
export const FEE_PER_PERSON_FIXED = balance.settlement.fee.perPersonFixed
export const FEE_FIXED_RATE: Record<Grade, number> = balance.settlement.fee.fixedRate
export const FEE_TIP_PER_PERSON: Record<Grade, number> = balance.settlement.fee.tipPerPerson
export const OVER_BUDGET_PENALTY = balance.settlement.overBudgetPenalty
export const ZERO_STAMINA_PENALTY = balance.settlement.zeroStaminaPenalty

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
  planBonus: number
  budgetPenalty: number
  staminaPenalty: number
  // 인원 곱하기 고정비(등급 배율 적용)이다.
  baseFee: number
  // 인원 곱하기 등급별 팁이다.
  tipFee: number
  // 추리 대화에서 쌓은 신뢰가 더한 팁이다. 신뢰 1점마다 balance.json 의 dialogue.tipPerTrust 이다.
  trustTip: number
  fee: number
  review: string
}

// 이번 접속에서 이미 보여 준 리뷰 문장이다. 같은 풀에서 다 쓰기 전에는 다시 뽑지 않는다.
const shownReviews = new Set<string>()

// 일반 손님은 공통 문장과 유형 전용 문장에서, 히든 손님은 전용 문장에서만 뽑는다. 풀이 비면 기록을 비우고 다시 뽑는다.
export function pickReview(guest: Guest, grade: Grade, rnd: Rng = Math.random): string {
  const key = poolKeyOf(guest.id)
  const own = reviewPools[key]?.[grade] ?? []
  const all = guest.id === 'riddle' || guest.id === 'fickle' ? own : [...own, ...reviewPools.common[grade]]
  const pool = all.length > 0 ? all : reviewPools.common[grade]
  let fresh = pool.filter((r) => !shownReviews.has(r))
  if (fresh.length === 0) {
    pool.forEach((r) => shownReviews.delete(r))
    fresh = pool
  }
  const review = fresh[Math.floor(rnd() * fresh.length)]
  shownReviews.add(review)
  return review
}

export const gradeOf = (score: number): Grade => GRADE_CUTS.find(([, cut]) => score >= cut)?.[0] ?? 'F'

export function settle(it: Itinerary, guest: Guest, city: City, places: Place[], rolled: Record<string, GameEvent[]>, rnd: Rng = Math.random, trust = 0): Settlement {
  const satisfaction = satisfactionTimeline(it, guest, places)
  let evSat = 0
  const dayEv = it.days.map((day, d) => day.placements.flatMap((pl) => rolled[eventKey(d, pl.placeId)] ?? []).reduce((a, e) => a + e.stamina, 0))
  const withEv = staminaWithEvents(it, guest, places, dayEv)
  const days = it.days.map((day, d): DaySettlement => {
    const events = day.placements.flatMap((pl) => rolled[eventKey(d, pl.placeId)] ?? [])
    evSat += events.reduce((a, e) => a + e.satisfaction, 0)
    const eventCost = events.reduce((a, e) => a + e.cost, 0)
    return {
      events,
      eventScore: events.reduce((a, e) => a + e.satisfaction, 0),
      stamina: Math.max(0, Math.round(withEv[d].end)),
      satisfaction: Math.min(100, Math.max(0, Math.round(satisfaction[d].end + evSat))),
      cost: dayCost(it, d, guest, places) + eventCost,
      eventCost,
    }
  })
  const overBudget = days.reduce((a, d) => a + d.cost, 0) > budgetTotal(guest) || itineraryCost(it, guest, places) > budgetTotal(guest)
  const budgetPenalty = overBudget ? OVER_BUDGET_PENALTY : 0
  const staminaPenalty = days.filter((d) => d.stamina <= 0).length * ZERO_STAMINA_PENALTY
  const planPenalty = totalPenalty(it, places, guest)
  const planBonus = totalBonus(it, places)
  const base = days.at(-1)?.satisfaction ?? 0
  // 점수는 최저점 아래로 내려가지 않는다.
  const score = Math.max(balance.settlement.minScore, Math.round(base - budgetPenalty - staminaPenalty))
  const grade = gradeOf(score)
  const baseFee = Math.round(guest.partySize * FEE_PER_PERSON_FIXED * FEE_FIXED_RATE[grade])
  const tipFee = guest.partySize * FEE_TIP_PER_PERSON[grade]
  const trustTip = Math.max(0, trust) * balance.dialogue.tipPerTrust
  // 궁합 계수는 정산에만 쓰고 화면에 공개하지 않는다.
  const unit = balance.settlement.feeRoundUnit
  const rawFee = Math.round(((baseFee + tipFee + trustTip) * (city.guestAffinity[guest.id] ?? 1)) / unit) * unit
  const fee = Math.min(rawFee, Math.floor((budgetTotal(guest) * balance.settlement.feeCapRatio) / unit) * unit)
  return { days, score, grade, overBudget, planPenalty, planBonus, budgetPenalty, staminaPenalty, baseFee, tipFee, trustTip, fee, review: pickReview(guest, grade, rnd) }
}
