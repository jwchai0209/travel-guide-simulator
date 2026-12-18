import type { Guest, Place } from '../data/types'
import { budgetTotal, itineraryCost, missingRequired, requiredIds, staminaTimeline, tagMatch } from './itinerary'
import type { Itinerary } from './itinerary'

// 최종 제안서 반응 기준표이다. 모든 수치는 임시값이다. 밸런스 조정은 하지 않았다.
// 각 표는 위에서부터 읽고 처음 맞는 줄의 점수를 쓴다. ratio가 from 이상이면 맞는 줄이다.
export type ScoreRow = { from: number; score: number }

// 체력. 여행 중 하루 끝 체력이 가장 낮은 날의 값을 손님 체력으로 나눈 비율이다.
export const STAMINA_SCORE_TABLE: ScoreRow[] = [
  { from: 0.5, score: 100 },
  { from: 0.3, score: 70 },
  { from: 0.1, score: 40 },
  { from: -Infinity, score: 0 },
]

// 예산. 남은 예산을 총예산으로 나눈 비율이다.
export const BUDGET_SCORE_TABLE: ScoreRow[] = [
  { from: 0.15, score: 100 },
  { from: 0.05, score: 70 },
  { from: 0, score: 40 },
  { from: -Infinity, score: 0 },
]

// 선호 장소. 선호 태그가 일정에 나온 수와 꼭 가고 싶은 장소를 넣은 수를 합쳐 전체 수로 나눈 비율이다.
export const PREFERENCE_SCORE_TABLE: ScoreRow[] = [
  { from: 0.8, score: 100 },
  { from: 0.6, score: 70 },
  { from: 0.4, score: 40 },
  { from: -Infinity, score: 0 },
]

export type Reaction = 'like' | 'soso' | 'dislike'

// 세 점수의 평균이 from 이상이면 그 반응이다.
export const REACTION_CUTS: { from: number; reaction: Reaction }[] = [
  { from: 70, reaction: 'like' },
  { from: 40, reaction: 'soso' },
  { from: -Infinity, reaction: 'dislike' },
]

export interface ProposalBonus {
  stamina: number
  // 예산 보너스는 원 단위이고 가이드 진행 예산에 더해진다.
  budget: number
}

// 반응별 보너스. 임시값이다.
export const REACTION_BONUS: Record<Reaction, ProposalBonus> = {
  like: { stamina: 10, budget: 100000 },
  soso: { stamina: 5, budget: 30000 },
  dislike: { stamina: 0, budget: 0 },
}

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
  return { stamina, budget, preference, total: sum, reaction, bonus: REACTION_BONUS[reaction] }
}
