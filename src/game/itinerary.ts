import type { BudgetLevel, CostLevel, Guest, Place } from '../data/types'

// 시작 분은 0시 기준 분 단위이다. 배치 길이는 최소 체류 시간 이상이다.
export interface Placement {
  placeId: string
  startMinute: number
  durationMinutes: number
}

// 집결과 해산은 저장하지 않는다. 배치한 블록에서 계산한다.
export interface DayPlan {
  placements: Placement[]
}

export interface Itinerary {
  nights: number
  days: DayPlan[]
}

// 장소 사이 이동 시간은 임시로 30분 고정한다. 실제 이동 시간 데이터는 이후 세션에서 붙인다.
export const TRAVEL_MINUTES = 30
export const ASSEMBLY_LEAD_MINUTES = 30
export const SNAP_MINUTES = 10
export const OUT_OF_HOURS_PENALTY = 5
export const MIN_NIGHTS = 1
export const MAX_NIGHTS = 5
const DAY_MINUTES = 24 * 60

export function createItinerary(nights: number): Itinerary {
  return { nights, days: Array.from({ length: nights + 1 }, () => ({ placements: [] })) }
}

// 날짜가 줄면 뒤쪽 날짜를 버리고, 늘면 빈 날짜를 붙인다.
export function resizeItinerary(it: Itinerary, nights: number): Itinerary {
  const days = it.days.slice(0, nights + 1)
  while (days.length < nights + 1) days.push({ placements: [] })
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

// 집결은 가장 이른 블록 시작 30분 전, 해산은 가장 늦은 블록 종료 시각이다. 블록이 없으면 null이다.
export function assemblyRange(placements: Placement[]): { start: number; end: number } | null {
  if (placements.length === 0) return null
  return {
    start: Math.max(0, Math.min(...placements.map((pl) => pl.startMinute)) - ASSEMBLY_LEAD_MINUTES),
    end: Math.max(...placements.map(endMinute)),
  }
}

export const dayRange = (day: DayPlan) => assemblyRange(day.placements)

// 이동 구간. 블록이 끝난 뒤 이동 시간 30분을 회색으로 표시한다. 다음 블록과의 간격이 30분보다 넓으면 나머지는 비워 둔다.
export function travelSegments(placements: Placement[]): { from: number; to: number }[] {
  const sorted = [...placements].sort((a, b) => a.startMinute - b.startMinute)
  return sorted.slice(0, -1).map((pl) => ({ from: endMinute(pl), to: endMinute(pl) + TRAVEL_MINUTES }))
}

// 구간 검사. 하루(0시에서 24시) 밖이거나, 다른 배치와 겹치거나 이동 시간 30분 미만 간격이면 막는다.
export type SpanCheck = 'ok' | 'range' | 'overlap'

export function checkSpan(day: DayPlan, ignoreId: string | null, start: number, end: number): SpanCheck {
  if (start < 0 || end > DAY_MINUTES) return 'range'
  const clash = day.placements.some(
    (pl) => pl.placeId !== ignoreId && start < endMinute(pl) + TRAVEL_MINUTES && pl.startMinute < end + TRAVEL_MINUTES,
  )
  return clash ? 'overlap' : 'ok'
}

// 맛집 태그가 있는 장소만 날짜가 달라도 다시 배치할 수 있다.
export const isRepeatable = (place: Place) => place.tags.includes('맛집')

export function isUsedElsewhere(it: Itinerary, dayIndex: number, placeId: string, places: Place[]): boolean {
  const p = placeOf(places, placeId)
  if (!p || isRepeatable(p)) return false
  return it.days.some((d, i) => i !== dayIndex && d.placements.some((pl) => pl.placeId === placeId))
}

// 새 배치 검사. 같은 날 중복과 다른 날 중복(맛집 제외)도 막는다.
export type PlaceCheck = SpanCheck | 'duplicate' | 'used'

export function checkPlacement(it: Itinerary, dayIndex: number, placeId: string, startMinute: number, places: Place[]): PlaceCheck {
  const day = it.days[dayIndex]
  if (day.placements.some((pl) => pl.placeId === placeId)) return 'duplicate'
  if (isUsedElsewhere(it, dayIndex, placeId, places)) return 'used'
  return checkSpan(day, null, startMinute, startMinute + (placeOf(places, placeId)?.stayMinutes ?? 0))
}

// 미리보기 기본 위치. 적합 시간대의 빈 자리 중 가장 이른 곳을 먼저 찾고, 없으면 손님 소화 가능 구간에서 찾는다.
// 소화 가능 구간에서는 집결이 소화 가능 시작보다 이르지 않도록 시작을 30분 늦춰 잡는다.
export function findSlot(day: DayPlan, place: Place, guest: Guest): number | null {
  const search = (from: number, to: number) => {
    for (let s = Math.ceil(from / SNAP_MINUTES) * SNAP_MINUTES; s + place.stayMinutes <= to; s += SNAP_MINUTES) {
      if (checkSpan(day, null, s, s + place.stayMinutes) === 'ok') return s
    }
    return null
  }
  return (
    search(place.bestStartHour * 60, place.bestEndHour * 60) ??
    search(guest.earliestStart * 60 + ASSEMBLY_LEAD_MINUTES, guest.latestEnd * 60)
  )
}

export const matchedTags = (place: Place, guest: Guest) => place.tags.filter((t) => guest.preferredTags.includes(t))

// 빈 구간 추천. 그 시각에 실제로 배치할 수 있는 장소만 남긴다. 중복 규칙에 걸리는 장소는 빠진다.
// 정렬은 적합 시간대에 그 시각이 들어가는 장소가 먼저이고, 같은 묶음에서는 손님 선호 태그가 많이 겹치는 장소가 앞이다.
export function recommendFor(it: Itinerary, dayIndex: number, startMinute: number, guest: Guest, places: Place[]) {
  return places
    .filter((p) => checkPlacement(it, dayIndex, p.id, startMinute, places) === 'ok')
    .map((place) => ({
      place,
      inBest: place.bestStartHour * 60 <= startMinute && startMinute < place.bestEndHour * 60,
      matched: matchedTags(place, guest).length,
    }))
    .sort((a, b) => Number(b.inBest) - Number(a.inBest) || b.matched - a.matched)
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

export function formatMinute(m: number): string {
  const h = Math.floor(m / 60)
  const r = m % 60
  return r === 0 ? `${h}시` : `${h}시 ${r}분`
}

// 소화 가능 시간 경고는 자동 계산한 집결과 해산 기준이다.
export function dayWarnings(day: DayPlan, guest: Guest): string[] {
  const range = dayRange(day)
  if (!range) return []
  const warnings: string[] = []
  if (range.start < guest.earliestStart * 60) warnings.push(`집결 ${formatMinute(range.start)}이(가) 손님 소화 가능 시작(${guest.earliestStart}시)보다 이릅니다.`)
  if (range.end > guest.latestEnd * 60) warnings.push(`해산 ${formatMinute(range.end)}이(가) 손님 소화 가능 끝(${guest.latestEnd}시)보다 늦습니다.`)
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

// 선호 태그 중 일정에 한 번이라도 나온 태그의 비율. 선호 태그가 없으면 0이다.
export function tagMatch(it: Itinerary, guest: Guest, places: Place[]): { matched: number; total: number } {
  const seen = new Set(it.days.flatMap((d) => d.placements).flatMap((pl) => placeOf(places, pl.placeId)?.tags ?? []))
  return { matched: guest.preferredTags.filter((t) => seen.has(t)).length, total: guest.preferredTags.length }
}

export const formatWon = (n: number) => `${n / 10000}만 원`
