import { DEFAULT_MODE, modeById } from '../data/transport'
import type { BudgetLevel, CostLevel, Guest, Place } from '../data/types'
import { legCost, legFatigue, legMinutes } from './travel'

// 시작 분은 0시 기준 분 단위이다. 배치 길이는 최소 체류 시간 이상이다.
// travelMode는 앞 장소에서 이 장소로 올 때 쓰는 이동 수단이다. 없으면 기본 수단이다. 그날 첫 장소에는 쓰이지 않는다.
export interface Placement {
  placeId: string
  startMinute: number
  durationMinutes: number
  travelMode?: string
}

// 집결과 해산은 저장하지 않는다. 배치한 블록에서 계산한다.
export interface DayPlan {
  placements: Placement[]
}

export interface Itinerary {
  nights: number
  days: DayPlan[]
}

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

export const modeOf = (pl: Placement) => pl.travelMode ?? DEFAULT_MODE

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

// 이동 구간. 시간순으로 이웃한 두 블록 사이이고, 뒤 블록의 travelMode로 이동한다.
export interface Leg {
  from: Placement
  to: Placement
  fromPlace: Place
  toPlace: Place
  mode: string
  minutes: number
}

export function legsOf(placements: Placement[], places: Place[]): Leg[] {
  const sorted = [...placements].sort((a, b) => a.startMinute - b.startMinute)
  const legs: Leg[] = []
  for (let i = 1; i < sorted.length; i++) {
    const fromPlace = placeOf(places, sorted[i - 1].placeId)
    const toPlace = placeOf(places, sorted[i].placeId)
    if (!fromPlace || !toPlace) continue
    const mode = modeOf(sorted[i])
    legs.push({ from: sorted[i - 1], to: sorted[i], fromPlace, toPlace, mode, minutes: legMinutes(fromPlace, toPlace, mode) })
  }
  return legs
}

export const travelMinutes = (day: DayPlan, places: Place[]) => legsOf(day.placements, places).reduce((sum, l) => sum + l.minutes, 0)

// 집결은 가장 이른 블록 시작 30분 전, 해산은 가장 늦은 블록 종료 시각이다. 블록이 없으면 null이다.
export function assemblyRange(placements: Placement[]): { start: number; end: number } | null {
  if (placements.length === 0) return null
  return {
    start: Math.max(0, Math.min(...placements.map((pl) => pl.startMinute)) - ASSEMBLY_LEAD_MINUTES),
    end: Math.max(...placements.map(endMinute)),
  }
}

export const dayRange = (day: DayPlan) => assemblyRange(day.placements)

// 이동 구간 표시용. 블록이 끝난 뒤 이동 시간만큼을 칠한다. 다음 블록과의 간격이 더 넓으면 나머지는 비워 둔다.
export function travelSegments(placements: Placement[], places: Place[]) {
  return legsOf(placements, places).map((l) => ({
    from: endMinute(l.from),
    to: endMinute(l.from) + l.minutes,
    toPlaceId: l.to.placeId,
    mode: l.mode,
    minutes: l.minutes,
  }))
}

// 구간 검사. 하루(0시에서 24시) 밖이거나, 앞뒤 이웃 블록과 겹치거나 이동 시간보다 가까우면 막는다.
// mode는 이 장소로 올 때 쓰는 수단이다. 뒤 이웃으로 가는 이동은 그 이웃의 수단을 쓴다.
export type SpanCheck = 'ok' | 'range' | 'overlap'

export function checkSpan(
  day: DayPlan,
  ignoreId: string | null,
  placeId: string,
  start: number,
  end: number,
  places: Place[],
  mode: string = DEFAULT_MODE,
): SpanCheck {
  if (start < 0 || end > DAY_MINUTES) return 'range'
  const me = placeOf(places, placeId)
  if (!me) return 'ok'
  const others = day.placements.filter((o) => o.placeId !== ignoreId)
  const before = others.filter((o) => o.startMinute < start).sort((a, b) => b.startMinute - a.startMinute)[0]
  const after = others.filter((o) => o.startMinute >= start).sort((a, b) => a.startMinute - b.startMinute)[0]
  const beforePlace = before && placeOf(places, before.placeId)
  if (before && beforePlace && start < endMinute(before) + legMinutes(beforePlace, me, mode)) return 'overlap'
  const afterPlace = after && placeOf(places, after.placeId)
  if (after && afterPlace && after.startMinute < end + legMinutes(me, afterPlace, modeOf(after))) return 'overlap'
  return 'ok'
}

// 맛집 태그가 있는 장소만 날짜가 달라도 다시 배치할 수 있다.
export const isRepeatable = (place: Place) => place.tags.includes('맛집')

export function isUsedElsewhere(it: Itinerary, dayIndex: number, placeId: string, places: Place[]): boolean {
  const p = placeOf(places, placeId)
  if (!p || isRepeatable(p)) return false
  return it.days.some((d, i) => i !== dayIndex && d.placements.some((pl) => pl.placeId === placeId))
}

// 새 배치 검사. 같은 날 중복과 다른 날 중복(맛집 제외)도 막는다. 새 배치는 기본 수단으로 이동한다고 본다.
export type PlaceCheck = SpanCheck | 'duplicate' | 'used'

export function checkPlacement(it: Itinerary, dayIndex: number, placeId: string, startMinute: number, places: Place[]): PlaceCheck {
  const day = it.days[dayIndex]
  if (day.placements.some((pl) => pl.placeId === placeId)) return 'duplicate'
  if (isUsedElsewhere(it, dayIndex, placeId, places)) return 'used'
  return checkSpan(day, null, placeId, startMinute, startMinute + (placeOf(places, placeId)?.stayMinutes ?? 0), places)
}

// 이동 수단을 바꿀 수 있는지. 앞 블록이 끝난 뒤 새 이동 시간이 지나도 이 블록이 시작할 때까지 여유가 있어야 한다.
// 그날 첫 블록은 들어오는 이동이 없어 늘 가능하다.
export function canSetMode(day: DayPlan, placeId: string, mode: string, places: Place[]): boolean {
  const sorted = sortedPlacements(day)
  const i = sorted.findIndex((p) => p.placeId === placeId)
  if (i <= 0) return true
  const from = placeOf(places, sorted[i - 1].placeId)
  const to = placeOf(places, placeId)
  if (!from || !to) return true
  return sorted[i].startMinute - endMinute(sorted[i - 1]) >= legMinutes(from, to, mode)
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

// 미리보기 기본 위치. 적합 시간대의 빈 자리 중 가장 이른 곳을 먼저 찾고, 없으면 손님 소화 가능 구간에서 찾는다.
// 소화 가능 구간에서는 집결이 소화 가능 시작보다 이르지 않도록 시작을 30분 늦춰 잡는다.
export function findSlot(day: DayPlan, place: Place, guest: Guest, places: Place[]): number | null {
  const search = (from: number, to: number) => {
    for (let s = Math.ceil(from / SNAP_MINUTES) * SNAP_MINUTES; s + place.stayMinutes <= to; s += SNAP_MINUTES) {
      if (checkSpan(day, null, place.id, s, s + place.stayMinutes, places) === 'ok') return s
    }
    return null
  }
  return (
    search(place.bestStartHour * 60, place.bestEndHour * 60) ??
    search(guest.earliestStart * 60 + ASSEMBLY_LEAD_MINUTES, guest.latestEnd * 60)
  )
}

export interface PreviewLeg {
  name: string
  mode: string
  minutes: number
  // 이동 구간을 칠 시작 시각이다. 앞 이웃은 그 블록이 끝난 시각, 뒤 이웃은 미리보기가 끝난 시각이다.
  from: number
}

// 배치하기 전에 앞뒤 이웃 블록과의 이동 시간을 미리 본다.
// 새 장소로 올 때는 기본 수단을 쓰고, 뒤 이웃으로 갈 때는 그 이웃의 수단을 쓴다.
export function previewLegs(
  day: DayPlan,
  placeId: string,
  startMinute: number,
  durationMinutes: number,
  places: Place[],
): { before: PreviewLeg | null; after: PreviewLeg | null } {
  const me = placeOf(places, placeId)
  if (!me) return { before: null, after: null }
  const others = day.placements.filter((o) => o.placeId !== placeId)
  const before = others.filter((o) => o.startMinute < startMinute).sort((a, b) => b.startMinute - a.startMinute)[0]
  const after = others.filter((o) => o.startMinute >= startMinute).sort((a, b) => a.startMinute - b.startMinute)[0]
  const beforePlace = before && placeOf(places, before.placeId)
  const afterPlace = after && placeOf(places, after.placeId)
  return {
    before:
      before && beforePlace
        ? { name: beforePlace.name, mode: DEFAULT_MODE, minutes: legMinutes(beforePlace, me, DEFAULT_MODE), from: endMinute(before) }
        : null,
    after:
      after && afterPlace
        ? { name: afterPlace.name, mode: modeOf(after), minutes: legMinutes(me, afterPlace, modeOf(after)), from: startMinute + durationMinutes }
        : null,
  }
}

// 카드에 보이는 이동 시간. 그날 마지막 블록의 장소에서 이 장소까지 기본 수단으로 걸리는 시간이다. 블록이 없으면 null이다.
export function travelFromLast(day: DayPlan, place: Place, places: Place[]): { from: Place; minutes: number } | null {
  const last = sortedPlacements(day).at(-1)
  const from = last && placeOf(places, last.placeId)
  if (!from || from.id === place.id) return null
  return { from, minutes: legMinutes(from, place, DEFAULT_MODE) }
}

// 끝단 조절. 최소 체류 시간 미만으로 줄이지 않고, 앞뒤 이웃 블록과 이동 시간을 침범하지 않게 맞춘다.
export function resizeSpan(
  day: DayPlan,
  placeId: string,
  edge: 'start' | 'end',
  value: number,
  places: Place[],
): { startMinute: number; durationMinutes: number } {
  const pl = day.placements.find((x) => x.placeId === placeId)
  const me = placeOf(places, placeId)
  if (!pl || !me) throw new Error(`배치가 없는 장소 ${placeId}`)
  const others = day.placements.filter((x) => x.placeId !== placeId)
  const before = others.filter((o) => o.startMinute < pl.startMinute).sort((a, b) => b.startMinute - a.startMinute)[0]
  const after = others.filter((o) => o.startMinute >= pl.startMinute).sort((a, b) => a.startMinute - b.startMinute)[0]
  const beforePlace = before && placeOf(places, before.placeId)
  const afterPlace = after && placeOf(places, after.placeId)
  const lower = before && beforePlace ? endMinute(before) + legMinutes(beforePlace, me, modeOf(pl)) : 0
  const upper = after && afterPlace ? after.startMinute - legMinutes(me, afterPlace, modeOf(after)) : DAY_MINUTES
  if (edge === 'end') {
    const end = Math.min(upper, Math.max(pl.startMinute + me.stayMinutes, snap(value)))
    return { startMinute: pl.startMinute, durationMinutes: end - pl.startMinute }
  }
  const start = Math.max(lower, Math.min(endMinute(pl) - me.stayMinutes, snap(value)))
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

// 하루 체력 소모. 장소 체류 소모와 이동 소모의 합이다. 체류 소모는 장소 데이터의 staminaCost이다.
export function dayFatigueParts(day: DayPlan, places: Place[]): { stay: number; move: number } {
  const stay = day.placements.reduce((sum, pl) => sum + (placeOf(places, pl.placeId)?.staminaCost ?? 0), 0)
  const move = legsOf(day.placements, places).reduce((sum, l) => sum + legFatigue(l.fromPlace, l.toPlace, l.mode), 0)
  return { stay, move }
}

export function dayFatigue(day: DayPlan, places: Place[]): number {
  const p = dayFatigueParts(day, places)
  return p.stay + p.move
}

// 소화 가능 시간 경고는 자동 계산한 집결과 해산 기준이다. 체력 소모가 손님 체력을 넘어도 경고한다.
export function dayWarnings(day: DayPlan, guest: Guest, places: Place[]): string[] {
  const range = dayRange(day)
  if (!range) return []
  const warnings: string[] = []
  if (range.start < guest.earliestStart * 60) warnings.push(`집결 ${formatMinute(range.start)}이(가) 손님 소화 가능 시작(${guest.earliestStart}시)보다 이릅니다.`)
  if (range.end > guest.latestEnd * 60) warnings.push(`해산 ${formatMinute(range.end)}이(가) 손님 소화 가능 끝(${guest.latestEnd}시)보다 늦습니다.`)
  const fatigue = dayFatigue(day, places)
  if (fatigue > guest.stamina) warnings.push(`체력 소모 ${fatigue}이(가) 손님 체력 ${guest.stamina}을(를) 넘습니다.`)
  return warnings
}

// 이동 비용. 렌터카처럼 하루 고정비가 있는 수단은 그날 한 번이라도 쓰면 고정비를 한 번만 더한다.
export function dayTravelCost(day: DayPlan, partySize: number, places: Place[]): number {
  const legs = legsOf(day.placements, places)
  const perLeg = legs.reduce((sum, l) => sum + legCost(l.fromPlace, l.toPlace, l.mode, partySize), 0)
  const fixed = [...new Set(legs.map((l) => l.mode))].reduce((sum, id) => sum + modeById(id).dayFixedCost, 0)
  return perLeg + fixed
}

// 비용 등급의 1인 금액과 예산 단계별 총예산. 모두 임시값이다. 연장해도 장소 비용은 늘지 않는다.
export const COST_PER_PERSON: Record<CostLevel, number> = { free: 0, low: 10000, medium: 30000, high: 60000 }
export const BUDGET_TOTAL: Record<BudgetLevel, number> = { low: 300000, medium: 600000, high: 1000000 }

export function itineraryCostParts(it: Itinerary, guest: Guest, places: Place[]): { places: number; travel: number } {
  const stay = it.days
    .flatMap((d) => d.placements)
    .reduce((sum, pl) => sum + COST_PER_PERSON[placeOf(places, pl.placeId)?.costLevel ?? 'free'] * guest.partySize, 0)
  const travel = it.days.reduce((sum, d) => sum + dayTravelCost(d, guest.partySize, places), 0)
  return { places: stay, travel }
}

export function itineraryCost(it: Itinerary, guest: Guest, places: Place[]): number {
  const c = itineraryCostParts(it, guest, places)
  return c.places + c.travel
}

export const isOverBudget = (it: Itinerary, guest: Guest, places: Place[]) =>
  itineraryCost(it, guest, places) > BUDGET_TOTAL[guest.budgetLevel]

// 선호 태그 중 일정에 한 번이라도 나온 태그의 비율. 선호 태그가 없으면 0이다.
export function tagMatch(it: Itinerary, guest: Guest, places: Place[]): { matched: number; total: number } {
  const seen = new Set(it.days.flatMap((d) => d.placements).flatMap((pl) => placeOf(places, pl.placeId)?.tags ?? []))
  return { matched: guest.preferredTags.filter((t) => seen.has(t)).length, total: guest.preferredTags.length }
}

// 만 원으로 나누어떨어지면 만 원 단위로, 아니면 원 단위로 쓴다.
export const formatWon = (n: number) => (n % 10000 === 0 ? `${n / 10000}만 원` : `${n.toLocaleString('ko-KR')}원`)
