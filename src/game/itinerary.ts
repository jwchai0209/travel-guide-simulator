import type { BudgetLevel, CostLevel, Guest, Place } from '../data/types'

// 시작 분은 0시 기준 분 단위이다. 배치 길이는 최소 체류 시간 이상이다.
export interface Placement {
  placeId: string
  startMinute: number
  durationMinutes: number
}

export interface DayPlan {
  start: number
  end: number
  placements: Placement[]
}

export interface Itinerary {
  nights: number
  days: DayPlan[]
}

// 장소 사이 이동 시간은 임시로 30분 고정한다. 실제 이동 시간 데이터는 이후 세션에서 붙인다.
export const TRAVEL_MINUTES = 30
export const SNAP_MINUTES = 10
export const OUT_OF_HOURS_PENALTY = 5
export const MIN_NIGHTS = 1
export const MAX_NIGHTS = 5
const DAY_MINUTES = 24 * 60

const newDay = (guest: Guest): DayPlan => ({ start: guest.earliestStart, end: guest.latestEnd, placements: [] })

export function createItinerary(guest: Guest, nights: number): Itinerary {
  return { nights, days: Array.from({ length: nights + 1 }, () => newDay(guest)) }
}

// 날짜가 줄면 뒤쪽 날짜를 버리고, 늘면 손님 기본 시간으로 새 날짜를 붙인다.
export function resizeItinerary(it: Itinerary, guest: Guest, nights: number): Itinerary {
  const days = it.days.slice(0, nights + 1)
  while (days.length < nights + 1) days.push(newDay(guest))
  return { nights, days }
}

const placeOf = (places: Place[], id: string) => places.find((p) => p.id === id)

export const snap = (minute: number) => Math.round(minute / SNAP_MINUTES) * SNAP_MINUTES

export const endMinute = (pl: Placement) => pl.startMinute + pl.durationMinutes

// 처음 배치할 때 배치 길이는 체류 시간과 같다. 체류 시간이 최소 체류 시간이다.
export const newPlacement = (placeId: string, startMinute: number, places: Place[]): Placement => ({
  placeId,
  startMinute,
  durationMinutes: placeOf(places, placeId)?.stayMinutes ?? 0,
})

// 최소 체류 시간보다 길게 배치한 연장분. 연장 체류 이벤트는 가이드 진행 세션에서 쓴다.
export const extensionMinutes = (pl: Placement, places: Place[]) =>
  Math.max(0, pl.durationMinutes - (placeOf(places, pl.placeId)?.stayMinutes ?? 0))

export const totalExtension = (it: Itinerary, places: Place[]) =>
  it.days.flatMap((d) => d.placements).reduce((sum, pl) => sum + extensionMinutes(pl, places), 0)

export const sortedPlacements = (day: DayPlan) => [...day.placements].sort((a, b) => a.startMinute - b.startMinute)

export const stayMinutes = (day: DayPlan) => day.placements.reduce((sum, pl) => sum + pl.durationMinutes, 0)

export const travelMinutes = (day: DayPlan) => Math.max(0, day.placements.length - 1) * TRAVEL_MINUTES

export const availableMinutes = (day: DayPlan) => (day.end - day.start) * 60

// 구간 검사. 하루(0시에서 24시) 밖이거나, 다른 배치와 겹치거나 이동 시간 30분 미만 간격이면 막는다.
export type SpanCheck = 'ok' | 'range' | 'overlap'

export function checkSpan(day: DayPlan, ignoreId: string | null, start: number, end: number): SpanCheck {
  if (start < 0 || end > DAY_MINUTES) return 'range'
  const clash = day.placements.some(
    (pl) => pl.placeId !== ignoreId && start < endMinute(pl) + TRAVEL_MINUTES && pl.startMinute < end + TRAVEL_MINUTES,
  )
  return clash ? 'overlap' : 'ok'
}

// 새 배치 검사. 같은 날 중복도 막는다.
export type PlaceCheck = SpanCheck | 'duplicate'

export function checkPlacement(day: DayPlan, placeId: string, startMinute: number, places: Place[]): PlaceCheck {
  if (day.placements.some((pl) => pl.placeId === placeId)) return 'duplicate'
  return checkSpan(day, null, startMinute, startMinute + (placeOf(places, placeId)?.stayMinutes ?? 0))
}

// 끝단 조절. 최소 체류 시간 미만으로 줄이지 않고, 앞뒤 배치와 이동 간격 30분을 침범하지 않게 맞춘다.
export function resizeSpan(
  day: DayPlan,
  placeId: string,
  edge: 'start' | 'end',
  value: number,
  places: Place[],
): { startMinute: number; durationMinutes: number } {
  const pl = day.placements.find((x) => x.placeId === placeId)
  if (!pl) throw new Error(`배치가 없는 장소 ${placeId}`)
  const min = placeOf(places, placeId)?.stayMinutes ?? 0
  const others = day.placements.filter((x) => x.placeId !== placeId)
  const lower = Math.max(0, ...others.filter((o) => o.startMinute < pl.startMinute).map((o) => endMinute(o) + TRAVEL_MINUTES))
  const upper = Math.min(DAY_MINUTES, ...others.filter((o) => o.startMinute >= pl.startMinute).map((o) => o.startMinute - TRAVEL_MINUTES))
  if (edge === 'end') {
    const end = Math.min(upper, Math.max(pl.startMinute + min, snap(value)))
    return { startMinute: pl.startMinute, durationMinutes: end - pl.startMinute }
  }
  const start = Math.max(lower, Math.min(endMinute(pl) - min, snap(value)))
  return { startMinute: start, durationMinutes: endMinute(pl) - start }
}

// 배치 구간이 적합 시간대 안에 완전히 들어가면 적합이다.
export function isInBestHours(pl: Placement, places: Place[]): boolean {
  const p = placeOf(places, pl.placeId)
  if (!p) return true
  return pl.startMinute >= p.bestStartHour * 60 && endMinute(pl) <= p.bestEndHour * 60
}

// 시간대 감점은 표시만 한다. 정산 점수에는 아직 쓰지 않는다.
export const dayPenalty = (day: DayPlan, places: Place[]) =>
  day.placements.filter((pl) => !isInBestHours(pl, places)).length * OUT_OF_HOURS_PENALTY

export const totalPenalty = (it: Itinerary, places: Place[]) => it.days.reduce((sum, d) => sum + dayPenalty(d, places), 0)

export function dayWarnings(day: DayPlan, guest: Guest, places: Place[]): string[] {
  const warnings: string[] = []
  if (day.end <= day.start) warnings.push('해산 시간이 집결 시간보다 빠르거나 같습니다.')
  else if (stayMinutes(day) + travelMinutes(day) > availableMinutes(day)) warnings.push('필요 시간이 가능 시간을 넘습니다.')
  if (day.start < guest.earliestStart) warnings.push(`집결 시간이 손님 소화 가능 시작(${guest.earliestStart}시)보다 이릅니다.`)
  if (day.end > guest.latestEnd) warnings.push(`해산 시간이 손님 소화 가능 끝(${guest.latestEnd}시)보다 늦습니다.`)
  for (const pl of sortedPlacements(day)) {
    const name = placeOf(places, pl.placeId)?.name ?? pl.placeId
    if (pl.startMinute < day.start * 60) warnings.push(`${name}이(가) 집결 시간보다 앞에 있습니다.`)
    if (endMinute(pl) > day.end * 60) warnings.push(`${name}이(가) 해산 시간보다 늦게 끝납니다.`)
  }
  return warnings
}

// 비용 등급의 1인 금액과 예산 단계별 총예산. 모두 임시값이다. 연장해도 비용은 늘지 않는다.
export const COST_PER_PERSON: Record<CostLevel, number> = { free: 0, low: 10000, medium: 30000, high: 60000 }
export const BUDGET_TOTAL: Record<BudgetLevel, number> = { low: 300000, medium: 600000, high: 1000000 }

export function itineraryCost(it: Itinerary, guest: Guest, places: Place[]): number {
  return it.days
    .flatMap((d) => d.placements)
    .reduce((sum, pl) => sum + COST_PER_PERSON[placeOf(places, pl.placeId)?.costLevel ?? 'free'] * guest.partySize, 0)
}

export const isOverBudget = (it: Itinerary, guest: Guest, places: Place[]) =>
  itineraryCost(it, guest, places) > BUDGET_TOTAL[guest.budgetLevel]

export const matchedTags = (place: Place, guest: Guest) => place.tags.filter((t) => guest.preferredTags.includes(t))

// 선호 태그 중 일정에 한 번이라도 나온 태그의 비율. 선호 태그가 없으면 0이다.
export function tagMatch(it: Itinerary, guest: Guest, places: Place[]): { matched: number; total: number } {
  const seen = new Set(it.days.flatMap((d) => d.placements).flatMap((pl) => placeOf(places, pl.placeId)?.tags ?? []))
  return { matched: guest.preferredTags.filter((t) => seen.has(t)).length, total: guest.preferredTags.length }
}

export const formatWon = (n: number) => `${n / 10000}만 원`

export function formatMinute(m: number): string {
  const h = Math.floor(m / 60)
  const r = m % 60
  return r === 0 ? `${h}시` : `${h}시 ${r}분`
}
