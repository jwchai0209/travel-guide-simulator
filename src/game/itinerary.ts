import { balance } from '../data/balance'
import { CHECK_IN, CHECK_IN_MINUTE, CHECK_OUT, DEFAULT_LODGING_TYPE, DEFAULT_LODGING_ZONE, DEPARTURE_LEAD_MINUTES, makeLodging, nightCost } from '../data/lodgings'
import { DEFAULT_TICKET, ticketByGrade } from '../data/flights'
import { DEFAULT_MODE, RENTAL_DAY_COST, RENTAL_MODE } from '../data/transport'
import { t } from '../strings'
import type { Area, BudgetLevel, CostLevel, Guest, Lodging, Place, Ticket, TicketGrade } from '../data/types'
import { airportMinutes, legCost, legFatigue, legMinutes } from './travel'

// 시작 분은 0시 기준 분 단위이다. 배치 길이는 최소 체류 시간 이상이다.
// travelMode는 앞 장소에서 이 장소로 올 때 쓰는 이동 수단이다. 그날 첫 장소에서는 숙소에서 오는 수단이다. 없으면 기본 수단이다.
export interface Placement {
  placeId: string
  startMinute: number
  durationMinutes: number
  travelMode?: string
}

// 집결과 해산은 저장하지 않는다. 숙소 출발과 도착 시각으로 계산한다. returnMode는 마지막 장소에서 숙소로 돌아가는 수단이다.
// rental은 당일 대여를 골랐을 때 그날 렌터카를 빌리는지이다.
// picks는 장소 선택 단계에서 고른 장소 id이다. 시간표에 놓기 전의 후보를 포함한다. 없으면 배치만 있는 것으로 본다.
export interface DayPlan {
  placements: Placement[]
  picks?: string[]
  returnMode?: string
  rental?: boolean
}

// 하룻밤 숙소. 날짜마다 지도에 고정된 숙소(종류와 지역)와 체크아웃 시각을 따로 고른다. 시각은 0시 기준 분 단위이다.
// 체크인 입장 가능 시각은 15시로 정해져 있다. 그 전에 새 숙소에 들어가면 얼리 체크인이고 추가 요금을 낸다.
// 체크아웃 후에는 숙소에 머물 수 없다. 체크아웃은 다음 날 아침 숙소를 나서는 시각이다.
export interface Stay {
  typeId: string
  zoneId: string
  // 새 숙소에 들어가는 시각이다. 15시 전이면 얼리 체크인이다. 전날과 같은 숙소를 이어 쓰면 쓰지 않는다.
  checkIn: number
  checkOut: number
}

// none은 대여 안 함, all은 일정 전체 대여, day는 당일 대여이다. 당일 대여는 하루만 고르며 그날의 DayPlan.rental만 참이다.
export type RentalPlan = 'none' | 'all' | 'day'

// ticket은 비행기 티켓 등급이다. 티켓이 첫날 공항 도착 시각과 마지막날 공항 출발 시각을 정한다.
// stays는 박마다 하나이다. 일차 i의 밤이 stays[i]이다.
export interface Itinerary {
  nights: number
  days: DayPlan[]
  stays: Stay[]
  ticket: TicketGrade
  rentalPlan: RentalPlan
}

export const SNAP_MINUTES = balance.itinerary.snapMinutes
export const OUT_OF_HOURS_PENALTY = balance.itinerary.outOfHoursPenalty
// 적합 시간대 안에 완전히 들어가면 가점이다. 부적합 감점보다 작게 두었다. 임시 수치이다.
export const IN_BEST_HOURS_BONUS = balance.itinerary.inBestHoursBonus
// 슬롯 하나의 길이는 balance.json 의 slotMinutes 이다(지금 30분). 체류 시간은 슬롯 개수로 센다.
// 슬롯 한 칸의 크기는 고정이다. 체류 시간은 최소 체류 시간에서 슬롯 단위로만 늘리고 줄인다.
export const SLOT_MINUTES = balance.itinerary.slotMinutes
export const slotCount = (minutes: number) => Math.ceil(minutes / SLOT_MINUTES)
// 최소 체류 시간에서 슬롯 단위로 맞춘 길이이다. 최소와 최대 사이로 제한한다.
export const slotDuration = (place: { stayMinutes: number; maxStayMinutes: number }, wanted: number) => {
  const steps = Math.max(0, Math.min(Math.floor((place.maxStayMinutes - place.stayMinutes) / SLOT_MINUTES), Math.round((wanted - place.stayMinutes) / SLOT_MINUTES)))
  return place.stayMinutes + steps * SLOT_MINUTES
}
// 모든 여행은 3박 4일이다.
export const TRIP_NIGHTS = balance.itinerary.tripNights
const DAY_MINUTES = 24 * 60
// 일정은 6시부터 순차로 짠다. 23시부터 6시까지는 숙소 휴식 시간이다.
export const DAY_START = balance.itinerary.dayStartMinute
export const DAY_END = balance.itinerary.dayEndMinute

const DEFAULT_STAY: Stay = { typeId: DEFAULT_LODGING_TYPE, zoneId: DEFAULT_LODGING_ZONE, checkIn: CHECK_IN.default, checkOut: CHECK_OUT.default }

// 새 일정. 필수 장소는 미리 넣지 않는다. 어느 날짜에 넣을지는 유저가 정한다.
export function createItinerary(): Itinerary {
  const nights = TRIP_NIGHTS
  return {
    nights,
    days: Array.from({ length: nights + 1 }, () => ({ placements: [] })),
    stays: Array.from({ length: nights }, () => ({ ...DEFAULT_STAY })),
    ticket: DEFAULT_TICKET,
    rentalPlan: 'none',
  }
}

export const ticketOf = (it: Itinerary): Ticket => ticketByGrade(it.ticket)

// 박 번호(0부터)의 숙소. 범위 밖이면 가까운 박의 숙소이다.
export function stayLodging(it: Itinerary, night: number): Lodging {
  const s = it.stays[Math.max(0, Math.min(night, it.stays.length - 1))] ?? DEFAULT_STAY
  return makeLodging(s.typeId, s.zoneId)
}

// 그날 아침에 나서는 숙소와 밤에 돌아오는 숙소. 첫날은 공항에서 온 첫 숙소에서 나선다. 마지막날은 전날 밤 숙소에서 나서고 그곳으로 돌아온다.
export const homeStart = (it: Itinerary, dayIndex: number): Lodging => stayLodging(it, Math.max(0, dayIndex - 1))
export const homeEnd = (it: Itinerary, dayIndex: number): Lodging => stayLodging(it, Math.min(dayIndex, it.nights - 1))

// 그날 렌터카를 빌렸는지. 빌린 날의 모든 이동은 렌터카로 고정된다.
export const isRentalDay = (it: Itinerary, dayIndex: number) => it.rentalPlan === 'all' || (it.rentalPlan === 'day' && !!it.days[dayIndex]?.rental)
export const rentalDays = (it: Itinerary) => it.days.filter((_d, i) => isRentalDay(it, i)).length

// 구간에 실제로 쓰는 수단. 렌터카를 빌린 날은 렌터카이고, 아니면 고른 수단이다. 렌터카를 빌리지 않은 날에는 렌터카가 나오지 않는다.
export const effectiveMode = (it: Itinerary, dayIndex: number, stored?: string): string =>
  isRentalDay(it, dayIndex) ? RENTAL_MODE : stored && stored !== RENTAL_MODE ? stored : DEFAULT_MODE

// 손님이 꼭 가고 싶은 장소 id 목록이다. 날짜는 정해져 있지 않고 여행 중 어느 날에 넣어도 된다.
export const requiredIds = (guest: Guest): string[] => [...new Set(guest.mustVisit.flat())]

// 공항 이동에 쓰는 수단이다. 구간 기본값이 도보로 바뀌어도 공항 이동은 대중교통으로 고정한다. 렌터카를 빌린 날은 렌터카이다.
const AIRPORT_MODE = 'transit'
const airportMode = (it: Itinerary, dayIndex: number): string => (isRentalDay(it, dayIndex) ? RENTAL_MODE : AIRPORT_MODE)

// 하루에 숙소를 나설 수 있는 가장 이른 시각(from)과 숙소로 돌아와야 하는 가장 늦은 시각(to)이다.
// 첫날은 도착 시각에 공항 이동을 더한 때부터이고, 마지막날은 비행기 출발 전 수속 여유와 공항 이동을 뺀 때까지이다.
export interface DayBounds {
  from: number
  to: number
  // 공항과 숙소 사이 이동 시간이다. 첫날과 마지막날만 있다.
  transferMinutes: number | null
  // 비행기 블록을 그릴 구간이다. 해당하는 날이 아니면 null이다.
  arrivalEnd: number | null
  departureStart: number | null
  // 아침 숙소의 체크아웃 시각이다. 첫 장소로 가려고 숙소를 나서는 시각이 이보다 늦을 수 없다. 첫날은 null이다.
  latestDepart: number | null
}

export function dayBounds(it: Itinerary, dayIndex: number): DayBounds {
  const first = dayIndex === 0
  const last = dayIndex === it.days.length - 1
  const ticket = ticketOf(it)
  // 공항 이동은 첫날은 첫 숙소로, 마지막날은 전날 밤 숙소에서 한다. 그날 쓰는 수단과 숙소 위치로 시간이 달라진다.
  const transfer = airportMinutes(first ? homeEnd(it, 0) : homeStart(it, dayIndex), airportMode(it, dayIndex))
  const from = Math.max(DAY_START, first ? ticket.arrivalMinute + transfer : 0)
  const to = last ? ticket.departureMinute - DEPARTURE_LEAD_MINUTES - transfer : DAY_END
  return {
    from,
    to,
    transferMinutes: first || last ? transfer : null,
    arrivalEnd: first ? from : null,
    departureStart: last ? to : null,
    latestDepart: first ? null : (it.stays[dayIndex - 1]?.checkOut ?? null),
  }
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

// 그날 고른 장소 전체이다. 고른 순서 뒤에 picks에 없는 배치를 붙인다.
export const pickedIds = (day: DayPlan): string[] => [...new Set([...(day.picks ?? []), ...day.placements.map((pl) => pl.placeId)])]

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

// start는 그날 나서는 숙소, end는 돌아오는 숙소이다. rental이 참이면 모든 구간이 렌터카이다.
export function buildLegs(placements: Placement[], returnMode: string | undefined, start: Lodging, end: Lodging, places: Place[], rental = false): Leg[] {
  const sorted = [...placements].sort((a, b) => a.startMinute - b.startMinute)
  const pick = (stored?: string) => (rental ? RENTAL_MODE : stored && stored !== RENTAL_MODE ? stored : DEFAULT_MODE)
  const legs: Leg[] = []
  const firstPlace = sorted[0] && placeOf(places, sorted[0].placeId)
  if (firstPlace) {
    const mode = pick(sorted[0].travelMode)
    legs.push({ key: 'depart', kind: 'depart', from: null, to: sorted[0], fromPlace: lodgingEnd(start), toPlace: firstPlace, mode, minutes: legMinutes(start, firstPlace, mode) })
  }
  for (let i = 1; i < sorted.length; i++) {
    const fromPlace = placeOf(places, sorted[i - 1].placeId)
    const toPlace = placeOf(places, sorted[i].placeId)
    if (!fromPlace || !toPlace) continue
    const mode = pick(sorted[i].travelMode)
    legs.push({ key: sorted[i].placeId, kind: 'between', from: sorted[i - 1], to: sorted[i], fromPlace, toPlace, mode, minutes: legMinutes(fromPlace, toPlace, mode) })
  }
  const lastPlace = sorted.length > 0 && placeOf(places, sorted[sorted.length - 1].placeId)
  if (lastPlace) {
    const mode = pick(returnMode)
    legs.push({ key: 'return', kind: 'return', from: sorted[sorted.length - 1], to: null, fromPlace: lastPlace, toPlace: lodgingEnd(end), mode, minutes: legMinutes(lastPlace, end, mode) })
  }
  return legs
}

export const dayLegs = (it: Itinerary, dayIndex: number, places: Place[]) =>
  buildLegs(it.days[dayIndex].placements, it.days[dayIndex].returnMode, homeStart(it, dayIndex), homeEnd(it, dayIndex), places, isRentalDay(it, dayIndex))

export const travelMinutes = (it: Itinerary, dayIndex: number, places: Place[]) =>
  dayLegs(it, dayIndex, places).reduce((sum, l) => sum + l.minutes, 0)

// 집결은 숙소 출발 시각이고 해산은 숙소 도착 시각이다. 장소가 없으면 null이다.
export function assemblyRange(
  placements: Placement[],
  returnMode: string | undefined,
  start: Lodging,
  end: Lodging,
  places: Place[],
  rental = false,
): { start: number; end: number } | null {
  if (placements.length === 0) return null
  const legs = buildLegs(placements, returnMode, start, end, places, rental)
  const depart = legs.find((l) => l.kind === 'depart')
  const back = legs.find((l) => l.kind === 'return')
  return {
    start: Math.max(0, Math.min(...placements.map((pl) => pl.startMinute)) - (depart?.minutes ?? 0)),
    end: Math.min(DAY_MINUTES, Math.max(...placements.map(endMinute)) + (back?.minutes ?? 0)),
  }
}

export const dayRange = (it: Itinerary, dayIndex: number, places: Place[]) =>
  assemblyRange(it.days[dayIndex].placements, it.days[dayIndex].returnMode, homeStart(it, dayIndex), homeEnd(it, dayIndex), places, isRentalDay(it, dayIndex))

// 이동 구간 표시용. 출발은 첫 장소가 시작하기 전 이동 시간만큼, 사이와 복귀는 앞 블록이 끝난 뒤 이동 시간만큼 칠한다.
export function travelSegments(legs: Leg[]) {
  return legs.map((l) => {
    const from = l.kind === 'depart' ? l.to!.startMinute - l.minutes : endMinute(l.from!)
    return { key: l.key, from, to: from + l.minutes, mode: l.mode, minutes: l.minutes }
  })
}

// 구간 검사. 숙소 체크아웃 뒤에 나서는 경우도 막는다. 하루(0시에서 24시) 밖이거나, 앞뒤 이웃 블록과 이동 시간보다 가깝거나, 첫 블록의 숙소 출발이나
// 마지막 블록의 숙소 복귀가 비행기 시간(첫날 도착, 마지막날 출발)이나 하루 밖에 걸리면 막는다.
// mode는 이 장소로 올 때 쓰는 수단이다. 뒤 이웃으로 가는 이동은 그 이웃의 수단을 쓴다.
export type SpanCheck = 'ok' | 'range' | 'overlap' | 'flight' | 'checkout'

export function checkSpan(
  it: Itinerary,
  dayIndex: number,
  ignoreId: string | null,
  placeId: string,
  start: number,
  end: number,
  places: Place[],
  stored?: string,
): SpanCheck {
  if (start < 0 || end > DAY_MINUTES) return 'range'
  const me = placeOf(places, placeId)
  if (!me) return 'ok'
  const day = it.days[dayIndex]
  const mode = effectiveMode(it, dayIndex, stored)
  const startHome = homeStart(it, dayIndex)
  const endHome = homeEnd(it, dayIndex)
  const bounds = dayBounds(it, dayIndex)
  const others = day.placements.filter((o) => o.placeId !== ignoreId)
  const before = others.filter((o) => o.startMinute < start).sort((a, b) => b.startMinute - a.startMinute)[0]
  const after = others.filter((o) => o.startMinute >= start).sort((a, b) => a.startMinute - b.startMinute)[0]
  const beforePlace = before && placeOf(places, before.placeId)
  if (before && beforePlace && start < endMinute(before) + legMinutes(beforePlace, me, mode)) return 'overlap'
  const afterPlace = after && placeOf(places, after.placeId)
  if (after && afterPlace && after.startMinute < end + legMinutes(me, afterPlace, effectiveMode(it, dayIndex, after.travelMode))) return 'overlap'
  const depart = start - legMinutes(startHome, me, mode)
  if (!before && depart < bounds.from) return bounds.arrivalEnd !== null ? 'flight' : 'range'
  if (!before && bounds.latestDepart !== null && depart > bounds.latestDepart) return 'checkout'
  const back = end + legMinutes(me, endHome, effectiveMode(it, dayIndex, day.returnMode))
  if (!after && back > bounds.to) return bounds.departureStart !== null ? 'flight' : 'range'
  return 'ok'
}

// 앞 배치와 이동 시간이 겹치면 그 배치부터 뒤로 차례로 민다. from은 처음 밀 위치이다.
// 0번 배치는 숙소에서 나서는 가장 이른 시각과 이동 시간을 지킨다.
function cascadeFrom(it: Itinerary, dayIndex: number, next: Placement[], from: number, places: Place[]) {
  const home = homeStart(it, dayIndex)
  const bounds = dayBounds(it, dayIndex)
  for (let i = from; i < next.length; i++) {
    const b = placeOf(places, next[i].placeId)
    if (!b) continue
    const mode = effectiveMode(it, dayIndex, next[i].travelMode)
    let need: number
    if (i === 0) need = bounds.from + legMinutes(home, b, mode)
    else {
      const a = placeOf(places, next[i - 1].placeId)
      if (!a) continue
      need = endMinute(next[i - 1]) + legMinutes(a, b, mode)
    }
    if (next[i].startMinute < need) next[i].startMinute = Math.ceil(need / SNAP_MINUTES) * SNAP_MINUTES
  }
}

function verifyDay(out: Itinerary, dayIndex: number, next: Placement[], places: Place[]): SpanCheck {
  for (const pl of next) {
    const reason = checkSpan(out, dayIndex, pl.placeId, pl.placeId, pl.startMinute, endMinute(pl), places, pl.travelMode)
    if (reason !== 'ok') return reason
  }
  return 'ok'
}

// 장소를 시간표에서 뺀다. 뺀 자리 때문에 앞뒤 장소 사이의 이동 시간이 달라져 겹치면 뒤 일정을 이동 시간만큼 뒤로 민다.
// 밀린 결과가 비행기 시간이나 하루 경계를 넘으면 빼지 않고 reason을 돌려준다. shifted는 시작 시각이 밀린 장소 수이다.
export function dropPlacement(it: Itinerary, dayIndex: number, placeId: string, places: Place[]): { itinerary: Itinerary; reason: SpanCheck; shifted: number } {
  const sorted = sortedPlacements(it.days[dayIndex])
  const idx = sorted.findIndex((pl) => pl.placeId === placeId)
  if (idx < 0) return { itinerary: it, reason: 'ok', shifted: 0 }
  const next = sorted.filter((_pl, i) => i !== idx).map((pl) => ({ ...pl }))
  const before = next.map((pl) => pl.startMinute)
  cascadeFrom(it, dayIndex, next, idx, places)
  const out: Itinerary = { ...it, days: it.days.map((d, i) => (i === dayIndex ? { ...d, placements: next } : d)) }
  const reason = verifyDay(out, dayIndex, next, places)
  if (reason !== 'ok') return { itinerary: it, reason, shifted: 0 }
  return { itinerary: out, reason: 'ok', shifted: next.filter((pl, i) => pl.startMinute !== before[i]).length }
}

// 장소를 다른 날로 옮긴다. 원래 날에서는 dropPlacement 로 빼고 새 날에는 원래 시각이 되면 그 시각에, 아니면 들어가는 가장 이른 자리에 넣는다.
// 체류 시간은 그대로이고 이동 수단은 기본으로 돌아간다. 맛집이 아닌 장소가 이미 새 날이나 다른 날에 있으면 옮기지 않는다.
export type MoveReason = SpanCheck | 'duplicate' | 'used' | 'no_slot'

export function movePlacementToDay(it: Itinerary, fromDay: number, placeId: string, toDay: number, places: Place[]): { itinerary: Itinerary; reason: MoveReason; startMinute?: number } {
  if (fromDay === toDay) return { itinerary: it, reason: 'ok' }
  const pl = it.days[fromDay].placements.find((x) => x.placeId === placeId)
  const p = placeOf(places, placeId)
  if (!pl || !p) return { itinerary: it, reason: 'no_slot' }
  if (it.days[toDay].placements.some((x) => x.placeId === placeId)) return { itinerary: it, reason: 'duplicate' }
  if (isUsedElsewhere({ ...it, days: it.days.map((d, i) => (i === fromDay ? { ...d, placements: d.placements.filter((x) => x.placeId !== placeId), picks: (d.picks ?? []).filter((id) => id !== placeId) } : d)) }, toDay, placeId, places)) return { itinerary: it, reason: 'used' }
  const dropped = dropPlacement(it, fromDay, placeId, places)
  if (dropped.reason !== 'ok') return { itinerary: it, reason: dropped.reason }
  const base: Itinerary = {
    ...dropped.itinerary,
    days: dropped.itinerary.days.map((d, i) => (i === fromDay ? { ...d, picks: pickedIds(d).filter((id) => id !== placeId) } : d)),
  }
  const bounds = dayBounds(base, toDay)
  const fits = (s: number) => checkSpan(base, toDay, null, placeId, s, s + pl.durationMinutes, places) === 'ok'
  let start: number | null = fits(pl.startMinute) ? pl.startMinute : null
  for (let s = Math.ceil(bounds.from / SNAP_MINUTES) * SNAP_MINUTES; start === null && s + pl.durationMinutes <= bounds.to; s += SNAP_MINUTES) if (fits(s)) start = s
  if (start === null) return { itinerary: it, reason: 'no_slot' }
  const placed: Placement = { placeId, startMinute: start, durationMinutes: pl.durationMinutes }
  const out: Itinerary = {
    ...base,
    days: base.days.map((d, i) => (i === toDay ? { ...d, placements: [...d.placements, placed], picks: pickedIds({ ...d, picks: [...pickedIds(d), placeId] }) } : d)),
  }
  return { itinerary: out, reason: 'ok', startMinute: start }
}

// 슬롯 조절 결과. 한 배치의 시작과 길이를 바꾸고 뒤 일정을 이동 시간까지 포함해 뒤로 민다. 줄일 때는 뒤 일정을 당기지 않는다.
// 밀린 결과가 비행기 시간이나 하루 경계에 걸리면 reason에 이유를 돌려주고 일정은 그대로 둔다.
export function pushSpan(it: Itinerary, dayIndex: number, placeId: string, span: { startMinute: number; durationMinutes: number }, places: Place[]): { itinerary: Itinerary; reason: SpanCheck } {
  const next = sortedPlacements(it.days[dayIndex]).map((pl) => (pl.placeId === placeId ? { ...pl, ...span } : { ...pl }))
  const idx = next.findIndex((pl) => pl.placeId === placeId)
  cascadeFrom(it, dayIndex, next, idx + 1, places)
  const out: Itinerary = { ...it, days: it.days.map((d, i) => (i === dayIndex ? { ...d, placements: next } : d)) }
  const reason = verifyDay(out, dayIndex, next, places)
  return reason === 'ok' ? { itinerary: out, reason } : { itinerary: it, reason }
}

// 이동 수단을 바꾼 결과. 새 이동 시간 때문에 도착 장소가 겹치면 그 장소와 뒤 장소를 도착 시간만큼 뒤로 민다.
// 마지막 장소에서 숙소로 돌아오는 구간은 뒤에 밀 카드가 없다. 밀린 결과가 일정 끝(비행기 시간이나 하루 경계)을 넘으면 바꾸지 않고 reason을 돌려준다.
export function pushMode(it: Itinerary, dayIndex: number, legKey: string, mode: string, places: Place[]): { itinerary: Itinerary; reason: SpanCheck } {
  const sorted = sortedPlacements(it.days[dayIndex])
  if (isRentalDay(it, dayIndex)) return { itinerary: it, reason: mode === RENTAL_MODE ? 'ok' : 'overlap' }
  if (mode === RENTAL_MODE) return { itinerary: it, reason: 'overlap' }
  if (legKey === 'return') {
    const out: Itinerary = { ...it, days: it.days.map((d, i) => (i === dayIndex ? { ...d, returnMode: mode } : d)) }
    const reason = verifyDay(out, dayIndex, sorted, places)
    return reason === 'ok' ? { itinerary: out, reason } : { itinerary: it, reason }
  }
  const idx = legKey === 'depart' ? 0 : sorted.findIndex((pl) => pl.placeId === legKey)
  if (idx < 0) return { itinerary: it, reason: 'ok' }
  const next = sorted.map((pl, i) => (i === idx ? { ...pl, travelMode: mode } : { ...pl }))
  const tmp: Itinerary = { ...it, days: it.days.map((d, i) => (i === dayIndex ? { ...d, placements: next } : d)) }
  cascadeFrom(tmp, dayIndex, next, idx, places)
  const reason = verifyDay(tmp, dayIndex, next, places)
  return reason === 'ok' ? { itinerary: tmp, reason } : { itinerary: it, reason }
}

// 표에서 카드를 끌어 순서를 바꾼 결과. 첫 시작 시각은 그대로 두고 새 순서대로 이동 시간을 더해 시작 시각을 다시 매긴다.
// 새 시각이 비행기 시간이나 하루 경계에 걸리면 reason에 이유를 돌려주고 일정은 그대로 둔다.
export function reorderDay(it: Itinerary, dayIndex: number, orderIds: string[], places: Place[]): { itinerary: Itinerary; reason: SpanCheck } {
  const byId = new Map(it.days[dayIndex].placements.map((pl) => [pl.placeId, pl]))
  const ordered = orderIds.map((id) => byId.get(id)).filter((pl): pl is Placement => !!pl)
  if (ordered.length !== byId.size) return { itinerary: it, reason: 'ok' }
  const first = sortedPlacements(it.days[dayIndex])[0]?.startMinute ?? 0
  const next: Placement[] = []
  for (const pl of ordered) {
    const prev = next[next.length - 1]
    let startMinute = first
    if (prev) {
      const a = placeOf(places, prev.placeId)
      const b = placeOf(places, pl.placeId)
      const leg = a && b ? legMinutes(a, b, effectiveMode(it, dayIndex, pl.travelMode)) : 0
      startMinute = Math.ceil((endMinute(prev) + leg) / SNAP_MINUTES) * SNAP_MINUTES
    }
    next.push({ ...pl, startMinute })
  }
  const out: Itinerary = { ...it, days: it.days.map((d, i) => (i === dayIndex ? { ...d, placements: next } : d)) }
  for (const pl of next) {
    const reason = checkSpan(out, dayIndex, pl.placeId, pl.placeId, pl.startMinute, endMinute(pl), places, pl.travelMode)
    if (reason !== 'ok') return { itinerary: it, reason }
  }
  return { itinerary: out, reason: 'ok' }
}

// 맛집 태그가 있는 장소만 날짜가 달라도 다시 배치할 수 있다.
export const isRepeatable = (place: Place) => place.tags.includes('food')

export function isUsedElsewhere(it: Itinerary, dayIndex: number, placeId: string, places: Place[]): boolean {
  const p = placeOf(places, placeId)
  if (!p || isRepeatable(p)) return false
  return it.days.some((d, i) => i !== dayIndex && pickedIds(d).includes(placeId))
}

// 새 배치 검사. 같은 날 중복과 다른 날 중복(맛집 제외)도 막는다. mode는 이 장소로 올 때 고른 이동 수단이고 없으면 기본 수단이다.
export type PlaceCheck = SpanCheck | 'duplicate' | 'used'

export function checkPlacement(it: Itinerary, dayIndex: number, placeId: string, startMinute: number, places: Place[], mode?: string): PlaceCheck {
  const day = it.days[dayIndex]
  if (day.placements.some((pl) => pl.placeId === placeId)) return 'duplicate'
  if (isUsedElsewhere(it, dayIndex, placeId, places)) return 'used'
  return checkSpan(it, dayIndex, null, placeId, startMinute, startMinute + (placeOf(places, placeId)?.stayMinutes ?? 0), places, mode)
}

// 이동 수단을 바꿀 수 있는지. 새 이동 시간이 지나도 도착하는 쪽이 시작하기 전에 끝나야 한다.
// 출발은 숙소를 나설 수 있는 가장 이른 시각 이후여야 하고, 복귀는 숙소에 돌아와야 하는 시각 이전이어야 한다.
export function canSetMode(it: Itinerary, dayIndex: number, legKey: string, mode: string, places: Place[]): boolean {
  const leg = dayLegs(it, dayIndex, places).find((l) => l.key === legKey)
  if (!leg) return true
  if (isRentalDay(it, dayIndex)) return mode === RENTAL_MODE && leg.mode === RENTAL_MODE
  if (mode === RENTAL_MODE) return false
  const minutes = legMinutes(leg.fromPlace, leg.toPlace, mode)
  const bounds = dayBounds(it, dayIndex)
  if (leg.kind === 'depart') return leg.to!.startMinute - minutes >= bounds.from
  if (leg.kind === 'return') return endMinute(leg.from!) + minutes <= bounds.to
  return leg.to!.startMinute - endMinute(leg.from!) >= minutes
}

export const matchedTags = (place: Place, guest: Guest) => place.tags.filter((t) => guest.preferredTags.includes(t))

// 빈 구간 추천. 그 시각에 실제로 배치할 수 있는 장소만 남긴다. 중복 규칙과 비행기 시간에 걸리는 장소는 빠진다.
// 정렬은 손님 필수 장소가 맨 앞이고, 다음은 적합 시간대에 그 시각이 들어가는 장소이고, 같은 묶음에서는 손님 선호 태그가 많이 겹치는 장소가 앞이다.
export function recommendFor(it: Itinerary, dayIndex: number, startMinute: number, guest: Guest, places: Place[]) {
  return places
    .filter((p) => checkPlacement(it, dayIndex, p.id, startMinute, places) === 'ok')
    .map((place) => ({
      place,
      inBest: place.bestStartHour * 60 <= startMinute && startMinute < place.bestEndHour * 60,
      matched: matchedTags(place, guest),
      required: requiredIds(guest).includes(place.id),
    }))
    .sort((a, b) => Number(b.required) - Number(a.required) || Number(b.inBest) - Number(a.inBest) || b.matched.length - a.matched.length)
}

// 자동 배치 위치. 적합 시간대의 빈 자리 중 가장 이른 곳을 먼저 찾고, 없으면 비행기 경계 안의 하루 전체에서 찾는다.
// 어느 쪽이든 그 장소를 넣어도 그날 체력이 바닥나지 않는 자리만 쓴다.
export function findSlot(it: Itinerary, dayIndex: number, place: Place, guest: Guest, places: Place[]): number | null {
  const bounds = dayBounds(it, dayIndex)
  const ok = (s: number) => {
    if (checkSpan(it, dayIndex, null, place.id, s, s + place.stayMinutes, places) !== 'ok') return false
    const next = { ...it, days: it.days.map((d, i) => (i === dayIndex ? { ...d, placements: [...d.placements, newPlacement(place.id, s, places)] } : d)) }
    return staminaTimeline(next, guest, places)[dayIndex].end >= 0
  }
  const search = (from: number, to: number) => {
    for (let s = Math.ceil(from / SNAP_MINUTES) * SNAP_MINUTES; s + place.stayMinutes <= to; s += SNAP_MINUTES) if (ok(s)) return s
    return null
  }
  return search(place.bestStartHour * 60, place.bestEndHour * 60) ?? search(bounds.from, bounds.to)
}

// 지도에서 순서를 지정할 때 쓰는 자리. 그날 마지막 장소 뒤의 가장 이른 빈 자리이다. 장소가 없으면 하루 시작부터 찾는다.
export function nextSlot(it: Itinerary, dayIndex: number, place: Place, places: Place[]): number | null {
  const bounds = dayBounds(it, dayIndex)
  const last = it.days[dayIndex].placements.reduce((m, pl) => Math.max(m, endMinute(pl)), bounds.from)
  for (let s = Math.ceil(last / SNAP_MINUTES) * SNAP_MINUTES; s + place.stayMinutes <= bounds.to; s += SNAP_MINUTES) {
    if (checkPlacement(it, dayIndex, place.id, s, places) === 'ok') return s
  }
  return null
}

// 테스트용 자동 완성. 기존 배치를 지우고 필수 장소와 선호 태그가 겹치는 장소부터 하루 3곳까지 채운다.
// 게임 흐름에는 쓰지 않고 개발 확인용 버튼에서만 부른다.
export function autoFill(it: Itinerary, guest: Guest, places: Place[], opts: { order?: Place[]; perDay?: number } = {}): Itinerary {
  const perDay = opts.perDay ?? 3
  let cur: Itinerary = { ...it, days: it.days.map((d) => ({ ...d, placements: [], picks: [] })) }
  const must = requiredIds(guest)
  const order = opts.order ?? [...places].sort((a, b) => Number(must.includes(b.id)) - Number(must.includes(a.id)) || matchedTags(b, guest).length - matchedTags(a, guest).length)
  for (let d = 0; d < cur.days.length; d++) {
    let count = 0
    for (const place of order) {
      if (count >= perDay) break
      const slot = nextSlot(cur, d, place, places)
      if (slot === null) continue
      const next: Itinerary = { ...cur, days: cur.days.map((x, i) => (i === d ? { ...x, placements: [...x.placements, newPlacement(place.id, slot, places)] } : x)) }
      if (staminaTimeline(next, guest, places)[d].end < 0) continue
      cur = next
      count++
    }
  }
  return cur
}

// 끝단 조절. 최소 체류 시간 미만으로 줄이지 않고 최대 체류 시간을 넘기지 않는다. 시작 쪽은 앞 이웃과 이동 시간을 침범하지 않게 맞춘다. 종료 쪽은 뒤 일정을 밀어낸다.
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
  const startHome = homeStart(it, dayIndex)
  const bounds = dayBounds(it, dayIndex)
  const others = day.placements.filter((x) => x.placeId !== placeId)
  const before = others.filter((o) => o.startMinute < pl.startMinute).sort((a, b) => b.startMinute - a.startMinute)[0]
  const beforePlace = before && placeOf(places, before.placeId)
  const lower = before && beforePlace ? endMinute(before) + legMinutes(beforePlace, me, effectiveMode(it, dayIndex, pl.travelMode)) : bounds.from + legMinutes(startHome, me, effectiveMode(it, dayIndex, pl.travelMode))
  const keep = { startMinute: pl.startMinute, durationMinutes: pl.durationMinutes }
  if (edge === 'end') {
    // 늘린 슬롯은 뒤 일정을 밀어내므로 이웃 때문에 막지 않는다. 밀려난 결과가 맞는지는 pushSpan이 검사한다.
    return { startMinute: pl.startMinute, durationMinutes: slotDuration(me, value - pl.startMinute) }
  }
  const dur = slotDuration(me, endMinute(pl) - value)
  const start = endMinute(pl) - dur
  return start >= lower ? { startMinute: start, durationMinutes: dur } : keep
}

// 배치 구간이 적합 시간대 안에 완전히 들어가면 적합이다.
export function isInBestHours(pl: Placement, places: Place[]): boolean {
  const p = placeOf(places, pl.placeId)
  if (!p) return true
  return pl.startMinute >= p.bestStartHour * 60 && endMinute(pl) <= p.bestEndHour * 60
}

// 시간대 감점. 적합 시간대 밖이면 장소마다 감점이다. 만족도에 반영된다.
export const dayPenalty = (day: DayPlan, places: Place[]) =>
  day.placements.filter((pl) => !isInBestHours(pl, places)).length * OUT_OF_HOURS_PENALTY

// 시간대 가점. 적합 시간대 안에 완전히 들어간 장소마다 가점이다. 만족도에 반영된다.
export const dayBonus = (day: DayPlan, places: Place[]) =>
  day.placements.filter((pl) => isInBestHours(pl, places)).length * IN_BEST_HOURS_BONUS

export const totalBonus = (it: Itinerary, places: Place[]) => it.days.reduce((sum, d) => sum + dayBonus(d, places), 0)

// 손님 필수 장소를 빼면 큰 감점이다. 시간대 감점보다 훨씬 크다.
export const REQUIRED_MISSING_PENALTY = balance.itinerary.requiredMissingPenalty

// 그날 배치에서 빠진 필수 장소 id 목록이다.
// 여행 전체에서 어느 날에도 배치하지 않은 필수 장소 id 목록이다.
export const missingRequired = (it: Itinerary, guest: Guest): string[] =>
  requiredIds(guest).filter((id) => !it.days.some((d) => d.placements.some((pl) => pl.placeId === id)))

export const requiredPenalty = (it: Itinerary, guest: Guest) =>
  missingRequired(it, guest).length * REQUIRED_MISSING_PENALTY

// 짐 감점. 그날 새 숙소에 체크인하는 날, 체크인 시각 전에 시작하는 장소마다 감점이다. 짐을 들고 다니기 때문이다.
export const LUGGAGE_PENALTY = balance.itinerary.luggagePenalty
export const EARLY_CHECK_IN_ADVANCE = balance.itinerary.earlyCheckInAdvance
export function luggagePenalty(it: Itinerary, dayIndex: number): number {
  const at = checkInMinuteOf(it, dayIndex)
  if (at === null) return 0
  return it.days[dayIndex].placements.filter((pl) => pl.startMinute < at).length * LUGGAGE_PENALTY
}
export const totalLuggagePenalty = (it: Itinerary) => it.days.reduce((sum, _d, i) => sum + luggagePenalty(it, i), 0)

export const totalPenalty = (it: Itinerary, places: Place[], guest?: Guest) =>
  it.days.reduce((sum, d) => sum + dayPenalty(d, places), 0) + totalLuggagePenalty(it) + (guest ? requiredPenalty(it, guest) : 0)

export function formatMinute(m: number): string {
  const h = Math.floor(m / 60)
  const r = m % 60
  return r === 0 ? `${h}시` : `${h}시 ${r}분`
}

// 체력 공식. 임시 수치이다.
// 초기 체력은 손님 체력이고 그 값이 상한이다. 하루가 끝났을 때 체력 = 그날 시작 체력 - 소모 + 숙소 밖 휴식.
// 소모 = 장소 체류 소모(장소 데이터) + 이동 소모(수단별 10분당 소모 x 이동 시간) + 배치 수 부담(3곳을 넘는 장소마다 2).
// 숙소 밖 휴식 = 활동 사이 빈 시간(체크아웃 뒤 포함) 한 시간당 2.
// 밤 회복 = 숙소에 머문 시간으로 계산한 가중 시간 x 숙소 시간당 회복량 x 위치 계수 x 날짜 계수.
// 머문 시간은 숙소에 돌아온 때부터 체크아웃까지 숙소에 실제로 있는 시간이다. 밤 22시부터 7시까지는 1배, 나머지는 0.5배로 센다.
// 위치 계수는 도심지 1.0, 외곽 1.1이다. 날짜 계수는 첫 밤 1.0에서 밤마다 0.1씩 줄어 0.6에서 멈춘다.
// 다음 날 시작 체력 = min(상한, max(0, 그날 끝 체력) + 밤 회복).
export const PLACE_LOAD_FREE = balance.itinerary.placeLoadFree
export const PLACE_LOAD_COST = balance.itinerary.placeLoadCost
export const OUTSIDE_REST_RATE = balance.itinerary.outsideRestRate
export const NIGHT_FROM = balance.itinerary.nightFromMinute
export const NIGHT_TO = balance.itinerary.nightToMinute
export const DAYTIME_REST_WEIGHT = balance.itinerary.daytimeRestWeight
export const AREA_REST_FACTOR: Record<Area, number> = balance.itinerary.areaRestFactor
export const dayRestFactor = (night: number) => Math.max(balance.itinerary.dayRestFactorMin, 1 - balance.itinerary.dayRestFactorStep * night)

const overlap = (a: number, b: number, c: number, d: number) => Math.max(0, Math.min(b, d) - Math.max(a, c))

// 숙소에 머문 구간의 가중 시간. 단위는 시간이다.
export function weightedRestHours(from: number, to: number): number {
  if (to <= from) return 0
  const full = overlap(from, to, 0, NIGHT_TO) + overlap(from, to, NIGHT_FROM, DAY_MINUTES)
  return (full + (to - from - full) * DAYTIME_REST_WEIGHT) / 60
}

export interface DayStamina {
  start: number
  stay: number
  move: number
  load: number
  outside: number
  end: number
  // 그날 밤 회복량. 마지막날은 0이다.
  night: number
  // 그날 밤 숙소에서 쉰 시간(숙소에 돌아온 때부터 체크아웃까지, 숙소에 있던 시간). 마지막날은 0이다.
  restMinutes: number
}

export function dayFatigueParts(it: Itinerary, dayIndex: number, places: Place[]): { stay: number; move: number; load: number } {
  const day = it.days[dayIndex]
  const stay = day.placements.reduce((sum, pl) => sum + (placeOf(places, pl.placeId)?.staminaCost ?? 0), 0)
  const move = dayLegs(it, dayIndex, places).reduce((sum, l) => sum + legFatigue(l.fromPlace, l.toPlace, l.mode), 0)
  const load = Math.max(0, day.placements.length - PLACE_LOAD_FREE) * PLACE_LOAD_COST
  return { stay, move, load }
}

export function dayFatigue(it: Itinerary, dayIndex: number, places: Place[]): number {
  const p = dayFatigueParts(it, dayIndex, places)
  return p.stay + p.move + p.load
}

// 날마다 시작 체력과 소모와 회복을 이어서 계산한다.
export function staminaTimeline(it: Itinerary, guest: Guest, places: Place[]): DayStamina[] {
  const out: DayStamina[] = []
  const ranges = it.days.map((_d, i) => dayRange(it, i, places))
  let start = guest.stamina
  for (let d = 0; d < it.days.length; d++) {
    const parts = dayFatigueParts(it, d, places)
    const range = ranges[d]
    const busy = it.days[d].placements.reduce((sum, pl) => sum + pl.durationMinutes, 0) + travelMinutes(it, d, places)
    const idle = range ? Math.max(0, range.end - range.start - busy) : 0
    const outside = (idle / 60) * OUTSIDE_REST_RATE
    const end = start - parts.stay - parts.move - parts.load + outside
    let night = 0
    let restMinutes = 0
    if (d < it.nights) {
      const s = it.stays[d]
      const lodging = stayLodging(it, d)
      const returnAt = range ? range.end : d === 0 ? dayBounds(it, 0).from : 0
      const eveningFrom = Math.max(returnAt, checkInMinuteOf(it, d) ?? 0)
      const nextDepart = ranges[d + 1]?.start ?? DAY_MINUTES
      const morningTo = Math.min(nextDepart, s.checkOut)
      restMinutes = Math.max(0, DAY_MINUTES - eveningFrom) + Math.max(0, morningTo)
      const hours = weightedRestHours(eveningFrom, DAY_MINUTES) + weightedRestHours(0, morningTo)
      night = hours * lodging.restPerHour * AREA_REST_FACTOR[lodging.area] * dayRestFactor(d)
    }
    out.push({ start, ...parts, outside, end, night, restMinutes })
    start = Math.min(guest.stamina, Math.max(0, end) + night)
  }
  return out
}

// 장소에 도착한 순간의 예상 체력이다. 그날 시작 체력에서 앞선 장소의 체류 소모와 도착까지의 이동 소모와 배치 수 부담을 뺀다.
// 숙소 밖 휴식과 이벤트 효과는 넣지 않는다. 장소가 없으면 null이다.
export function arrivalStamina(it: Itinerary, guest: Guest, places: Place[], dayIndex: number, placeId: string): number | null {
  const sorted = sortedPlacements(it.days[dayIndex])
  const idx = sorted.findIndex((p) => p.placeId === placeId)
  if (idx < 0) return null
  const start = staminaTimeline(it, guest, places)[dayIndex].start
  const stay = sorted.slice(0, idx).reduce((sum, pl) => sum + (placeOf(places, pl.placeId)?.staminaCost ?? 0), 0)
  const legs = dayLegs(it, dayIndex, places)
  const upto = legs.findIndex((l) => l.to?.placeId === placeId)
  const move = (upto < 0 ? [] : legs.slice(0, upto + 1)).reduce((sum, l) => sum + legFatigue(l.fromPlace, l.toPlace, l.mode), 0)
  const load = Math.max(0, idx + 1 - PLACE_LOAD_FREE) * PLACE_LOAD_COST
  return start - stay - move - load
}

// 일정을 바꿔서 비행기 시간이나 이동 시간과 겹치게 된 배치를 찾아 문구로 돌려준다. 정상이면 빈 목록이다.
function conflictWarnings(it: Itinerary, dayIndex: number, places: Place[]): string[] {
  const out: string[] = []
  for (const pl of sortedPlacements(it.days[dayIndex])) {
    const p = placeOf(places, pl.placeId)
    const reason = checkSpan(it, dayIndex, pl.placeId, pl.placeId, pl.startMinute, endMinute(pl), places, pl.travelMode)
    if (!p || reason === 'ok') continue
    const flight = dayIndex === 0 ? t('ui.warn.flight_arrive') : t('ui.warn.flight_depart')
    out.push(
      reason === 'flight'
        ? t('ui.warn.span_flight', { place: p.name, flight })
        : reason === 'overlap'
          ? t('ui.warn.span_overlap', { place: p.name })
          : reason === 'checkout'
            ? t('ui.warn.span_checkout', { place: p.name, checkout: formatMinute(it.stays[dayIndex - 1]?.checkOut ?? 0) })
            : t('ui.warn.span_day', { place: p.name }),
    )
  }
  return out
}

// 하루 경고. 체력이 바닥나는 경우와, 일정이 바뀌어 비행기 시간이나 이동 시간과 겹치게 된 경우이다.
export interface DayWarning {
  kind: 'stamina' | 'required' | 'conflict'
  text: string
}

export function dayWarningList(it: Itinerary, dayIndex: number, guest: Guest, places: Place[]): DayWarning[] {
  const warnings: DayWarning[] = []
  const s = staminaTimeline(it, guest, places)[dayIndex]
  if (s.end < 0) warnings.push({ kind: 'stamina', text: t('ui.warn.stamina_out', { start: Math.round(s.start), loss: Math.round(-s.end) }) })
  if (dayIndex === it.days.length - 1) for (const id of missingRequired(it, guest)) {
    warnings.push({ kind: 'required', text: t('ui.warn.must_missing', { place: placeOf(places, id)?.name ?? id }) })
  }
  return [...warnings, ...conflictWarnings(it, dayIndex, places).map((text): DayWarning => ({ kind: 'conflict', text }))]
}

export const dayWarnings = (it: Itinerary, dayIndex: number, guest: Guest, places: Place[]): string[] =>
  dayWarningList(it, dayIndex, guest, places).map((w) => w.text)

// 이동 비용. 숙소 출발과 복귀도 포함한다. 렌터카 대여비는 여기에 넣지 않고 대여 일수로 따로 더한다.
export function dayTravelCost(it: Itinerary, dayIndex: number, partySize: number, places: Place[]): number {
  return dayLegs(it, dayIndex, places).reduce((sum, l) => sum + legCost(l.fromPlace, l.toPlace, l.mode, partySize), 0)
}

// 렌터카 비용은 대여 일수에 하루 대여비를 곱한다. 일정 전체 대여는 모든 날짜, 당일 대여는 고른 날짜만 센다.
export const rentalCost = (it: Itinerary) => rentalDays(it) * RENTAL_DAY_COST

// 비용 등급의 1인 금액과 예산 단계별 기본 예산이다. 예산은 장소와 이동과 렌터카와 숙소와 항공권을 모두 포함한다. 모두 임시값이다. 연장해도 장소 비용은 늘지 않는다.
export const COST_PER_PERSON: Record<CostLevel, number> = balance.itinerary.costPerPerson
export const BUDGET_BASE: Record<BudgetLevel, number> = balance.itinerary.budgetBase
// 인원수만큼 더하는 1인 추가 예산이다. 단계가 높을수록 조금 더 얹는다.
export const BUDGET_PER_PERSON: Record<BudgetLevel, number> = balance.itinerary.budgetPerPerson

export const budgetTotal = (guest: Guest) => BUDGET_BASE[guest.budgetLevel] + BUDGET_PER_PERSON[guest.budgetLevel] * guest.partySize

// 숙소 비용은 박마다 고른 숙소의 1박 비용을 더한 값이다. 얼리 체크인 추가 요금은 따로 센다. 공항에서 숙소까지 이동 비용은 없다.
export const lodgingCost = (it: Itinerary) => it.stays.reduce((sum, s) => sum + nightCost(makeLodging(s.typeId, s.zoneId)), 0)

// 얼리 체크인. 그날 밤 숙소가 새 숙소(첫날이거나 전날 밤과 다른 숙소)이면 유저가 고른 체크인 시각에 들어간다.
// 그 시각이 15시 전이면 숙소별 추가 요금을 낸다. 같은 숙소에서 이어서 묵는 날과 마지막날(밤 숙소 없음)에는 체크인이 없다.
export function checkInMinuteOf(it: Itinerary, dayIndex: number): number | null {
  if (dayIndex >= it.nights) return null
  const s = it.stays[dayIndex]
  const prev = dayIndex > 0 ? it.stays[dayIndex - 1] : null
  if (prev && prev.typeId === s.typeId && prev.zoneId === s.zoneId) return null
  return s.checkIn
}

export const earlyCheckInFee = (it: Itinerary, dayIndex: number): number => {
  const at = checkInMinuteOf(it, dayIndex)
  return at !== null && at < CHECK_IN_MINUTE ? makeLodging(it.stays[dayIndex].typeId, it.stays[dayIndex].zoneId).earlyCheckInFee : 0
}

// 숙소 한 곳의 1박 회복량 예시이다. 21시에 돌아와 다음 날 9시에 나서는 첫 밤을 기준으로 한다. 임시 기준이다.
export const TYPICAL_RETURN_MINUTE = balance.itinerary.typicalReturnMinute
export const TYPICAL_DEPART_MINUTE = balance.itinerary.typicalDepartMinute
export const typicalNightRecovery = (l: Lodging) =>
  Math.round((weightedRestHours(TYPICAL_RETURN_MINUTE, DAY_MINUTES) + weightedRestHours(0, TYPICAL_DEPART_MINUTE)) * l.restPerHour * AREA_REST_FACTOR[l.area] * dayRestFactor(0))

export const earlyCheckInNights = (it: Itinerary): number[] =>
  it.stays.map((_s, i) => i).filter((i) => earlyCheckInFee(it, i) > 0)

export const earlyCheckInCost = (it: Itinerary) => it.stays.reduce((sum, _s, i) => sum + earlyCheckInFee(it, i), 0)

// 항공권 비용은 티켓 1인 가격에 인원수를 곱한다.
export const flightCost = (it: Itinerary, guest: Guest) => ticketOf(it).pricePerPerson * guest.partySize

export function itineraryCostParts(it: Itinerary, guest: Guest, places: Place[]): { places: number; travel: number; rental: number; lodging: number; earlyCheckIn: number; flight: number } {
  const stay = it.days
    .flatMap((d) => d.placements)
    .reduce((sum, pl) => sum + COST_PER_PERSON[placeOf(places, pl.placeId)?.costLevel ?? 'free'] * guest.partySize, 0)
  const travel = it.days.reduce((sum, _d, i) => sum + dayTravelCost(it, i, guest.partySize, places), 0)
  return { places: stay, travel, rental: rentalCost(it), lodging: lodgingCost(it), earlyCheckIn: earlyCheckInCost(it), flight: flightCost(it, guest) }
}

export function itineraryCost(it: Itinerary, guest: Guest, places: Place[]): number {
  const c = itineraryCostParts(it, guest, places)
  return c.places + c.travel + c.rental + c.lodging + c.earlyCheckIn + c.flight
}

export const isOverBudget = (it: Itinerary, guest: Guest, places: Place[]) =>
  itineraryCost(it, guest, places) > budgetTotal(guest)

// 선호 태그 중 일정에 한 번이라도 나온 태그의 비율. 선호 태그가 없으면 0이다.
export function tagMatch(it: Itinerary, guest: Guest, places: Place[]): { matched: number; total: number } {
  const seen = new Set(it.days.flatMap((d) => d.placements).flatMap((pl) => placeOf(places, pl.placeId)?.tags ?? []))
  return { matched: guest.preferredTags.filter((t) => seen.has(t)).length, total: guest.preferredTags.length }
}

// 만 원으로 나누어떨어지면 만 원 단위로, 아니면 원 단위로 쓴다.
export const formatWon = (n: number) => (n % 10000 === 0 ? `${n / 10000}만 원` : `${n.toLocaleString('ko-KR')}원`)

// 날짜별 비용. 장소와 이동과 렌터카와 그날 밤 숙소와 얼리 체크인과 항공권을 날짜에 나눠 담는다. 합계는 itineraryCost와 같다.
export function dayCost(it: Itinerary, dayIndex: number, guest: Guest, places: Place[]): number {
  const placeSum = it.days[dayIndex].placements.reduce((sum, pl) => sum + COST_PER_PERSON[placeOf(places, pl.placeId)?.costLevel ?? 'free'] * guest.partySize, 0)
  const rental = isRentalDay(it, dayIndex) ? RENTAL_DAY_COST : 0
  const stay = it.stays[dayIndex]
  const lodging = stay ? nightCost(makeLodging(stay.typeId, stay.zoneId)) : 0
  const early = stay ? earlyCheckInFee(it, dayIndex) : 0
  const flight = dayIndex === 0 ? flightCost(it, guest) : 0
  return placeSum + dayTravelCost(it, dayIndex, guest.partySize, places) + rental + lodging + early + flight
}

// 만족도는 임시 규칙이다. 밸런스 수치가 아니라 표시용이다. 시작 50에서 날마다 변한다.
export const SATISFACTION_START = balance.itinerary.satisfactionStart
export const SATISFACTION_PER_MATCH = balance.itinerary.satisfactionPerMatch
export interface DaySatisfaction {
  start: number
  match: number
  bonus: number
  penalty: number
  end: number
}

export function satisfactionTimeline(it: Itinerary, guest: Guest, places: Place[]): DaySatisfaction[] {
  const out: DaySatisfaction[] = []
  let value = SATISFACTION_START
  for (let d = 0; d < it.days.length; d++) {
    const match = it.days[d].placements.filter((pl) => { const p = placeOf(places, pl.placeId); return p && matchedTags(p, guest).length > 0 }).length * SATISFACTION_PER_MATCH
    const penalty = dayPenalty(it.days[d], places) + luggagePenalty(it, d) + (d === it.days.length - 1 ? missingRequired(it, guest).length * REQUIRED_MISSING_PENALTY : 0)
    const bonus = dayBonus(it.days[d], places)
    const end = Math.min(100, Math.max(0, value + match + bonus - penalty))
    out.push({ start: value, match, bonus, penalty, end })
    value = end
  }
  return out
}
