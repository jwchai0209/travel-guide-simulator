import { AIRPORT_TRANSFER_MINUTES, DEFAULT_LODGING, DEPARTURE_LEAD_MINUTES, lodgingById, nightCost } from '../data/lodgings'
import { DEFAULT_TICKET, ticketByGrade } from '../data/flights'
import { DEFAULT_MODE, modeById } from '../data/transport'
import type { BudgetLevel, CostLevel, Guest, Lodging, Place, Ticket, TicketGrade } from '../data/types'
import { legCost, legFatigue, legMinutes } from './travel'

// 시작 분은 0시 기준 분 단위이다. 배치 길이는 최소 체류 시간 이상이다.
// travelMode는 앞 장소에서 이 장소로 올 때 쓰는 이동 수단이다. 그날 첫 장소에서는 숙소에서 오는 수단이다. 없으면 기본 수단이다.
export interface Placement {
  placeId: string
  startMinute: number
  durationMinutes: number
  travelMode?: string
}

// 집결과 해산은 저장하지 않는다. 숙소 출발과 도착 시각으로 계산한다. returnMode는 마지막 장소에서 숙소로 돌아가는 수단이다.
export interface DayPlan {
  placements: Placement[]
  returnMode?: string
}

// ticket은 비행기 티켓 등급이다. 티켓이 첫날 공항 도착 시각과 마지막날 공항 출발 시각을 정한다.
export interface Itinerary {
  nights: number
  days: DayPlan[]
  lodgingId: string
  ticket: TicketGrade
}

export const SNAP_MINUTES = 10
export const OUT_OF_HOURS_PENALTY = 5
export const MIN_NIGHTS = 1
export const MAX_NIGHTS = 5
const DAY_MINUTES = 24 * 60

export function createItinerary(nights: number): Itinerary {
  return {
    nights,
    days: Array.from({ length: nights + 1 }, () => ({ placements: [] })),
    lodgingId: DEFAULT_LODGING,
    ticket: DEFAULT_TICKET,
  }
}

// 날짜가 줄면 뒤쪽 날짜를 버리고, 늘면 빈 날짜를 붙인다. 첫날과 마지막날 기준은 바뀐 일정에 맞게 다시 적용된다.
export function resizeItinerary(it: Itinerary, nights: number): Itinerary {
  const days = it.days.slice(0, nights + 1)
  while (days.length < nights + 1) days.push({ placements: [] })
  return { ...it, nights, days }
}

export const lodgingOf = (it: Itinerary): Lodging => lodgingById(it.lodgingId)
export const ticketOf = (it: Itinerary): Ticket => ticketByGrade(it.ticket)

// 하루에 숙소를 나설 수 있는 가장 이른 시각(from)과 숙소로 돌아와야 하는 가장 늦은 시각(to)이다.
// 첫날은 도착 시각에 공항 이동을 더한 때부터이고, 마지막날은 비행기 출발 2시간 전까지이다.
export interface DayBounds {
  from: number
  to: number
  // 비행기 블록을 그릴 구간이다. 해당하는 날이 아니면 null이다.
  arrivalEnd: number | null
  departureStart: number | null
}

export function dayBounds(it: Itinerary, dayIndex: number): DayBounds {
  const first = dayIndex === 0
  const last = dayIndex === it.days.length - 1
  const ticket = ticketOf(it)
  const from = first ? ticket.arrivalMinute + AIRPORT_TRANSFER_MINUTES : 0
  const to = last ? ticket.departureMinute - DEPARTURE_LEAD_MINUTES : DAY_MINUTES
  return { from, to, arrivalEnd: first ? from : null, departureStart: last ? to : null }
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

// 이동 구간의 양 끝. 장소와 숙소를 같은 모양으로 다룬다.
export interface LegEnd {
  id: string
  name: string
  zoneId: string
}

// 이동 구간. 숙소에서 첫 장소로 가는 출발(depart), 시간순으로 이웃한 장소 사이(between), 마지막 장소에서 숙소로 돌아가는 복귀(return)이다.
// key는 구간을 가리키는 값이다. 사이 구간은 도착하는 장소 id이고 나머지는 depart와 return이다.
export interface Leg {
  key: string
  kind: 'depart' | 'between' | 'return'
  from: Placement | null
  to: Placement | null
  fromPlace: LegEnd
  toPlace: LegEnd
  mode: string
  minutes: number
}

const lodgingEnd = (l: Lodging): LegEnd => ({ id: l.id, name: l.name, zoneId: l.zoneId })

export function buildLegs(placements: Placement[], returnMode: string | undefined, lodging: Lodging, places: Place[]): Leg[] {
  const sorted = [...placements].sort((a, b) => a.startMinute - b.startMinute)
  const home = lodgingEnd(lodging)
  const legs: Leg[] = []
  const firstPlace = sorted[0] && placeOf(places, sorted[0].placeId)
  if (firstPlace) {
    const mode = modeOf(sorted[0])
    legs.push({ key: 'depart', kind: 'depart', from: null, to: sorted[0], fromPlace: home, toPlace: firstPlace, mode, minutes: legMinutes(lodging, firstPlace, mode) })
  }
  for (let i = 1; i < sorted.length; i++) {
    const fromPlace = placeOf(places, sorted[i - 1].placeId)
    const toPlace = placeOf(places, sorted[i].placeId)
    if (!fromPlace || !toPlace) continue
    const mode = modeOf(sorted[i])
    legs.push({ key: sorted[i].placeId, kind: 'between', from: sorted[i - 1], to: sorted[i], fromPlace, toPlace, mode, minutes: legMinutes(fromPlace, toPlace, mode) })
  }
  const lastPlace = sorted.length > 0 && placeOf(places, sorted[sorted.length - 1].placeId)
  if (lastPlace) {
    const mode = returnMode ?? DEFAULT_MODE
    legs.push({ key: 'return', kind: 'return', from: sorted[sorted.length - 1], to: null, fromPlace: lastPlace, toPlace: home, mode, minutes: legMinutes(lastPlace, lodging, mode) })
  }
  return legs
}

export const dayLegs = (it: Itinerary, dayIndex: number, places: Place[]) =>
  buildLegs(it.days[dayIndex].placements, it.days[dayIndex].returnMode, lodgingOf(it), places)

export const travelMinutes = (it: Itinerary, dayIndex: number, places: Place[]) =>
  dayLegs(it, dayIndex, places).reduce((sum, l) => sum + l.minutes, 0)

// 집결은 숙소 출발 시각이고 해산은 숙소 도착 시각이다. 장소가 없으면 null이다.
export function assemblyRange(
  placements: Placement[],
  returnMode: string | undefined,
  lodging: Lodging,
  places: Place[],
): { start: number; end: number } | null {
  if (placements.length === 0) return null
  const legs = buildLegs(placements, returnMode, lodging, places)
  const depart = legs.find((l) => l.kind === 'depart')
  const back = legs.find((l) => l.kind === 'return')
  return {
    start: Math.max(0, Math.min(...placements.map((pl) => pl.startMinute)) - (depart?.minutes ?? 0)),
    end: Math.min(DAY_MINUTES, Math.max(...placements.map(endMinute)) + (back?.minutes ?? 0)),
  }
}

export const dayRange = (it: Itinerary, dayIndex: number, places: Place[]) =>
  assemblyRange(it.days[dayIndex].placements, it.days[dayIndex].returnMode, lodgingOf(it), places)

// 이동 구간 표시용. 출발은 첫 장소가 시작하기 전 이동 시간만큼, 사이와 복귀는 앞 블록이 끝난 뒤 이동 시간만큼 칠한다.
export function travelSegments(legs: Leg[]) {
  return legs.map((l) => {
    const from = l.kind === 'depart' ? l.to!.startMinute - l.minutes : endMinute(l.from!)
    return { key: l.key, from, to: from + l.minutes, mode: l.mode, minutes: l.minutes }
  })
}

// 구간 검사. 하루(0시에서 24시) 밖이거나, 앞뒤 이웃 블록과 이동 시간보다 가깝거나, 첫 블록의 숙소 출발이나
// 마지막 블록의 숙소 복귀가 비행기 시간(첫날 도착, 마지막날 출발)이나 하루 밖에 걸리면 막는다.
// mode는 이 장소로 올 때 쓰는 수단이다. 뒤 이웃으로 가는 이동은 그 이웃의 수단을 쓴다.
export type SpanCheck = 'ok' | 'range' | 'overlap' | 'flight'

export function checkSpan(
  it: Itinerary,
  dayIndex: number,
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
  const day = it.days[dayIndex]
  const lodging = lodgingOf(it)
  const bounds = dayBounds(it, dayIndex)
  const others = day.placements.filter((o) => o.placeId !== ignoreId)
  const before = others.filter((o) => o.startMinute < start).sort((a, b) => b.startMinute - a.startMinute)[0]
  const after = others.filter((o) => o.startMinute >= start).sort((a, b) => a.startMinute - b.startMinute)[0]
  const beforePlace = before && placeOf(places, before.placeId)
  if (before && beforePlace && start < endMinute(before) + legMinutes(beforePlace, me, mode)) return 'overlap'
  const afterPlace = after && placeOf(places, after.placeId)
  if (after && afterPlace && after.startMinute < end + legMinutes(me, afterPlace, modeOf(after))) return 'overlap'
  if (!before && start - legMinutes(lodging, me, mode) < bounds.from) return bounds.arrivalEnd !== null ? 'flight' : 'range'
  if (!after && end + legMinutes(me, lodging, day.returnMode ?? DEFAULT_MODE) > bounds.to) return bounds.departureStart !== null ? 'flight' : 'range'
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
  return checkSpan(it, dayIndex, null, placeId, startMinute, startMinute + (placeOf(places, placeId)?.stayMinutes ?? 0), places)
}

// 이동 수단을 바꿀 수 있는지. 새 이동 시간이 지나도 도착하는 쪽이 시작하기 전에 끝나야 한다.
// 출발은 숙소를 나설 수 있는 가장 이른 시각 이후여야 하고, 복귀는 숙소에 돌아와야 하는 시각 이전이어야 한다.
export function canSetMode(it: Itinerary, dayIndex: number, legKey: string, mode: string, places: Place[]): boolean {
  const leg = dayLegs(it, dayIndex, places).find((l) => l.key === legKey)
  if (!leg) return true
  const minutes = legMinutes(leg.fromPlace, leg.toPlace, mode)
  const bounds = dayBounds(it, dayIndex)
  if (leg.kind === 'depart') return leg.to!.startMinute - minutes >= bounds.from
  if (leg.kind === 'return') return endMinute(leg.from!) + minutes <= bounds.to
  return leg.to!.startMinute - endMinute(leg.from!) >= minutes
}

export const matchedTags = (place: Place, guest: Guest) => place.tags.filter((t) => guest.preferredTags.includes(t))

// 이 시각에 배치할 때 앞 이동. 앞 블록이 있으면 그 장소에서, 없으면 숙소에서 기본 수단으로 걸리는 시간이다.
export function travelBefore(it: Itinerary, dayIndex: number, startMinute: number, place: Place, places: Place[]): { fromName: string; minutes: number } {
  const prev = sortedPlacements(it.days[dayIndex]).filter((pl) => pl.startMinute < startMinute).at(-1)
  const from = (prev && placeOf(places, prev.placeId)) || lodgingOf(it)
  return { fromName: from.name, minutes: legMinutes(from, place, DEFAULT_MODE) }
}

// 빈 구간 추천. 그 시각에 실제로 배치할 수 있는 장소만 남긴다. 중복 규칙과 비행기 시간에 걸리는 장소는 빠진다.
// 정렬은 적합 시간대에 그 시각이 들어가는 장소가 먼저이고, 같은 묶음에서는 손님 선호 태그가 많이 겹치는 장소가 앞이다.
export function recommendFor(it: Itinerary, dayIndex: number, startMinute: number, guest: Guest, places: Place[]) {
  return places
    .filter((p) => checkPlacement(it, dayIndex, p.id, startMinute, places) === 'ok')
    .map((place) => ({
      place,
      inBest: place.bestStartHour * 60 <= startMinute && startMinute < place.bestEndHour * 60,
      matched: matchedTags(place, guest),
      travel: travelBefore(it, dayIndex, startMinute, place, places),
    }))
    .sort((a, b) => Number(b.inBest) - Number(a.inBest) || b.matched.length - a.matched.length)
}

// 자동 배치 위치. 적합 시간대의 빈 자리 중 가장 이른 곳을 먼저 찾고, 없으면 비행기 경계 안의 하루 전체에서 찾는다.
// 어느 쪽이든 그 장소를 넣어도 그날 체력 소모가 손님 체력을 넘지 않는 자리만 쓴다.
export function findSlot(it: Itinerary, dayIndex: number, place: Place, guest: Guest, places: Place[]): number | null {
  const bounds = dayBounds(it, dayIndex)
  const ok = (s: number) => {
    if (checkSpan(it, dayIndex, null, place.id, s, s + place.stayMinutes, places) !== 'ok') return false
    const next = { ...it, days: it.days.map((d, i) => (i === dayIndex ? { ...d, placements: [...d.placements, newPlacement(place.id, s, places)] } : d)) }
    return dayFatigue(next, dayIndex, places) <= guest.stamina
  }
  const search = (from: number, to: number) => {
    for (let s = Math.ceil(from / SNAP_MINUTES) * SNAP_MINUTES; s + place.stayMinutes <= to; s += SNAP_MINUTES) if (ok(s)) return s
    return null
  }
  return search(place.bestStartHour * 60, place.bestEndHour * 60) ?? search(bounds.from, bounds.to)
}

// 끝단 조절. 최소 체류 시간 미만으로 줄이지 않고, 앞뒤 이웃 블록과 이동 시간을 침범하지 않게 맞춘다.
// 이웃이 없으면 숙소 출발과 복귀가 하루 경계(첫날 도착, 마지막날 출발)를 넘지 않게 맞춘다.
export function resizeSpan(
  it: Itinerary,
  dayIndex: number,
  placeId: string,
  edge: 'start' | 'end',
  value: number,
  places: Place[],
): { startMinute: number; durationMinutes: number } {
  const day = it.days[dayIndex]
  const pl = day.placements.find((x) => x.placeId === placeId)
  const me = placeOf(places, placeId)
  if (!pl || !me) throw new Error(`배치가 없는 장소 ${placeId}`)
  const lodging = lodgingOf(it)
  const bounds = dayBounds(it, dayIndex)
  const others = day.placements.filter((x) => x.placeId !== placeId)
  const before = others.filter((o) => o.startMinute < pl.startMinute).sort((a, b) => b.startMinute - a.startMinute)[0]
  const after = others.filter((o) => o.startMinute >= pl.startMinute).sort((a, b) => a.startMinute - b.startMinute)[0]
  const beforePlace = before && placeOf(places, before.placeId)
  const afterPlace = after && placeOf(places, after.placeId)
  const lower = before && beforePlace ? endMinute(before) + legMinutes(beforePlace, me, modeOf(pl)) : bounds.from + legMinutes(lodging, me, modeOf(pl))
  const upper =
    after && afterPlace
      ? after.startMinute - legMinutes(me, afterPlace, modeOf(after))
      : Math.min(DAY_MINUTES, bounds.to) - legMinutes(me, lodging, day.returnMode ?? DEFAULT_MODE)
  const keep = { startMinute: pl.startMinute, durationMinutes: pl.durationMinutes }
  if (edge === 'end') {
    const end = Math.min(upper, Math.max(pl.startMinute + me.stayMinutes, snap(value)))
    return end - pl.startMinute >= me.stayMinutes ? { startMinute: pl.startMinute, durationMinutes: end - pl.startMinute } : keep
  }
  const start = Math.max(lower, Math.min(endMinute(pl) - me.stayMinutes, snap(value)))
  return endMinute(pl) - start >= me.stayMinutes ? { startMinute: start, durationMinutes: endMinute(pl) - start } : keep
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

// 하루 체력 소모. 장소 체류 소모와 숙소 출발과 복귀를 포함한 이동 소모의 합이다. 체류 소모는 장소 데이터의 staminaCost이다.
export function dayFatigueParts(it: Itinerary, dayIndex: number, places: Place[]): { stay: number; move: number } {
  const stay = it.days[dayIndex].placements.reduce((sum, pl) => sum + (placeOf(places, pl.placeId)?.staminaCost ?? 0), 0)
  const move = dayLegs(it, dayIndex, places).reduce((sum, l) => sum + legFatigue(l.fromPlace, l.toPlace, l.mode), 0)
  return { stay, move }
}

export function dayFatigue(it: Itinerary, dayIndex: number, places: Place[]): number {
  const p = dayFatigueParts(it, dayIndex, places)
  return p.stay + p.move
}

// 일정을 바꿔서 비행기 시간이나 이동 시간과 겹치게 된 배치를 찾아 문구로 돌려준다. 정상이면 빈 목록이다.
function conflictWarnings(it: Itinerary, dayIndex: number, places: Place[]): string[] {
  const out: string[] = []
  for (const pl of sortedPlacements(it.days[dayIndex])) {
    const p = placeOf(places, pl.placeId)
    const reason = checkSpan(it, dayIndex, pl.placeId, pl.placeId, pl.startMinute, endMinute(pl), places, modeOf(pl))
    if (!p || reason === 'ok') continue
    const flight = dayIndex === 0 ? '비행기 도착' : '비행기 출발'
    out.push(
      reason === 'flight'
        ? `${p.name}이(가) ${flight} 시간과 겹칩니다. 숙소 출발이나 복귀 이동까지 넣어 다시 맞춰 주세요.`
        : reason === 'overlap'
          ? `${p.name}이(가) 앞뒤 이동 시간과 겹칩니다.`
          : `${p.name}이(가) 하루 안에 숙소 출발과 복귀를 마칠 수 없습니다.`,
    )
  }
  return out
}

// 하루 경고. 체력 소모가 손님 체력을 넘는 경우와, 일정이 바뀌어 비행기 시간이나 이동 시간과 겹치게 된 경우이다.
export function dayWarnings(it: Itinerary, dayIndex: number, guest: Guest, places: Place[]): string[] {
  const warnings: string[] = []
  const fatigue = dayFatigue(it, dayIndex, places)
  if (fatigue > guest.stamina) warnings.push(`체력 소모 ${fatigue}이(가) 손님 체력 ${guest.stamina}을(를) 넘습니다.`)
  return [...warnings, ...conflictWarnings(it, dayIndex, places)]
}

// 이동 비용. 숙소 출발과 복귀도 포함한다. 렌터카처럼 하루 고정비가 있는 수단은 그날 한 번이라도 쓰면 고정비를 한 번만 더한다.
export function dayTravelCost(it: Itinerary, dayIndex: number, partySize: number, places: Place[]): number {
  const legs = dayLegs(it, dayIndex, places)
  const perLeg = legs.reduce((sum, l) => sum + legCost(l.fromPlace, l.toPlace, l.mode, partySize), 0)
  const fixed = [...new Set(legs.map((l) => l.mode))].reduce((sum, id) => sum + modeById(id).dayFixedCost, 0)
  return perLeg + fixed
}

// 비용 등급의 1인 금액과 예산 단계별 총예산이다. 예산은 장소와 이동과 숙소와 항공권을 모두 포함한다. 모두 임시값이다. 연장해도 장소 비용은 늘지 않는다.
export const COST_PER_PERSON: Record<CostLevel, number> = { free: 0, low: 10000, medium: 30000, high: 60000 }
export const BUDGET_TOTAL: Record<BudgetLevel, number> = { low: 600000, medium: 1000000, high: 1500000 }

// 숙소 비용은 1박 비용에 박수를 곱한다. 공항에서 숙소까지 이동 비용은 없다.
export const lodgingCost = (it: Itinerary) => nightCost(lodgingOf(it)) * it.nights

// 항공권 비용은 티켓 1인 가격에 인원수를 곱한다.
export const flightCost = (it: Itinerary, guest: Guest) => ticketOf(it).pricePerPerson * guest.partySize

export function itineraryCostParts(it: Itinerary, guest: Guest, places: Place[]): { places: number; travel: number; lodging: number; flight: number } {
  const stay = it.days
    .flatMap((d) => d.placements)
    .reduce((sum, pl) => sum + COST_PER_PERSON[placeOf(places, pl.placeId)?.costLevel ?? 'free'] * guest.partySize, 0)
  const travel = it.days.reduce((sum, _d, i) => sum + dayTravelCost(it, i, guest.partySize, places), 0)
  return { places: stay, travel, lodging: lodgingCost(it), flight: flightCost(it, guest) }
}

export function itineraryCost(it: Itinerary, guest: Guest, places: Place[]): number {
  const c = itineraryCostParts(it, guest, places)
  return c.places + c.travel + c.lodging + c.flight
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
