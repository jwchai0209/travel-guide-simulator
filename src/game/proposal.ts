import { balance, orFloor } from '../data/balance'
import type { Guest, Place } from '../data/types'
import { budgetTotal, itineraryCost, missingRequired, requiredIds, staminaTimeline, tagMatch, ticketOf } from './itinerary'
import type { Itinerary } from './itinerary'

// 최종 제안서 반응 기준표이다. 모든 수치는 임시값이다. 밸런스 조정은 하지 않았다.
// 각 표는 위에서부터 읽고 처음 맞는 줄의 점수를 쓴다. ratio가 from 이상이면 맞는 줄이다.
export type ScoreRow = { from: number; score: number }

// 체력. 여행 중 하루 끝 체력이 가장 낮은 날의 값을 손님 체력으로 나눈 비율이다.
export const STAMINA_SCORE_TABLE: ScoreRow[] = balance.proposal.staminaTable.map((r) => ({ from: orFloor(r.from), score: r.score }))

// 예산. 남은 예산을 총예산으로 나눈 비율이다.
export const BUDGET_SCORE_TABLE: ScoreRow[] = balance.proposal.budgetTable.map((r) => ({ from: orFloor(r.from), score: r.score }))

// 선호 장소. 선호 태그가 일정에 나온 수와 꼭 가고 싶은 장소를 넣은 수를 합쳐 전체 수로 나눈 비율이다.
export const PREFERENCE_SCORE_TABLE: ScoreRow[] = balance.proposal.preferenceTable.map((r) => ({ from: orFloor(r.from), score: r.score }))

export type Reaction = 'like' | 'soso' | 'dislike'

// 세 점수의 평균이 from 이상이면 그 반응이다.
export const REACTION_CUTS: { from: number; reaction: Reaction }[] = balance.proposal.reactionCuts.map((r) => ({ from: orFloor(r.from), reaction: r.reaction as Reaction }))

export interface ProposalBonus {
  stamina: number
  // 예산 보너스는 원 단위이고 가이드 진행 예산에 더해진다.
  budget: number
}

// 반응별 보너스. 임시값이다.
export const REACTION_BONUS: Record<Reaction, ProposalBonus> = balance.proposal.bonus

export interface ProposalResult {
  stamina: number
  budget: number
  preference: number
  total: number
  reaction: Reaction
  bonus: ProposalBonus
}

const scoreOf = (table: ScoreRow[], ratio: number) => table.find((r) => ratio >= r.from)?.score ?? 0

export function rateProposal(it: Itinerary, guest: Guest, places: Place[]): ProposalResult {
  const lowest = Math.min(...staminaTimeline(it, guest, places).map((d) => d.end))
  const total = budgetTotal(guest)
  const match = tagMatch(it, guest, places)
  const must = requiredIds(guest)
  const placed = must.length - missingRequired(it, guest).length
  const denom = match.total + must.length
  const stamina = scoreOf(STAMINA_SCORE_TABLE, lowest / Math.max(1, guest.stamina))
  const budget = scoreOf(BUDGET_SCORE_TABLE, (total - itineraryCost(it, guest, places)) / total)
  const preference = scoreOf(PREFERENCE_SCORE_TABLE, denom > 0 ? (match.matched + placed) / denom : 1)
  const sum = Math.round((stamina + budget + preference) / 3)
  const reaction = REACTION_CUTS.find((c) => sum >= c.from)?.reaction ?? 'dislike'
  // 비즈니스석은 출발 보너스에 체력을 더한다(2026-12-31 사용자 결정). 값은 balance.json 의 flights.businessStamina 이다.
  const base = REACTION_BONUS[reaction]
  const extra = ticketOf(it).cls === 'business' ? balance.flights.businessStamina : 0
  return { stamina, budget, preference, total: sum, reaction, bonus: { ...base, stamina: base.stamina + extra } }
}
