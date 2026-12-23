import { CHECK_IN, CHECK_OUT, isFixedLodging } from '../data/lodgings'
import { tickets } from '../data/flights'
import { pickableModes } from '../data/transport'
import type { Place } from '../data/types'
import { SLOT_MINUTES, SNAP_MINUTES, TRIP_NIGHTS, checkSpan, dayFrame, endMinute } from './itinerary'
import type { Itinerary } from './itinerary'

// 일정 합법 검사. 규칙은 .shared/itinerary-rules.md 에 있다.
// 불가능은 화면의 조작으로 만들 수 없는 일정이다. 변조나 오류로만 생긴다. 서버 검증은 불가능이 있으면 기록을 받지 않는다.
// 충돌은 화면이 허용하고 경고로 알리는 일정이다(티켓이나 숙소나 이동 수단을 나중에 바꿔서 생긴다). 판정은 정책으로 정한다.
export type RuleCode =
  | 'shape'
  | 'nights'
  | 'ticket'
  | 'rental'
  | 'stay_lodging'
  | 'stay_time'
  | 'unknown_place'
  | 'duration'
  | 'start_snap'
  | 'duplicate_day'
  | 'duplicate_trip'
  | 'mode'
  | 'picks'
  | 'time_range'
  | 'time_overlap'
  | 'time_flight'
  | 'time_checkout'

export interface Violation {
  code: RuleCode
  day?: number
  placeId?: string
  detail?: string
}

export interface RuleReport {
  // 화면으로는 만들 수 없는 위반이다.
  hard: Violation[]
  // 화면이 허용하는 시간 충돌이다.
  conflicts: Violation[]
}

const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
const isStr = (s: unknown): s is string => typeof s === 'string'
const isObj = (o: unknown): o is Record<string, unknown> => !!o && typeof o === 'object' && !Array.isArray(o)

const TICKET_GRADES = tickets.map((t) => t.grade as string)
const RENTAL_PLANS = ['none', 'all', 'day']
const MODE_IDS = pickableModes.map((m) => m.id)

// 맛집 태그가 있는 장소만 날짜가 달라도 다시 넣을 수 있다. itinerary.ts 의 isRepeatable 과 같은 규칙이다.
const repeatable = (p: Place) => p.tags.includes('food')

const SPAN_CODE: Record<string, RuleCode> = { range: 'time_range', overlap: 'time_overlap', flight: 'time_flight', checkout: 'time_checkout' }

// 일정이 규칙에 맞는지 본다. 값이 어떤 모양이어도 오류를 내지 않는다. 모양이 틀리면 shape 하나만 돌려준다.
export function validateItinerary(raw: unknown, places: Place[]): RuleReport {
  const hard: Violation[] = []
  const conflicts: Violation[] = []
  const bad = (code: RuleCode, extra: Omit<Violation, 'code'> = {}) => hard.push({ code, ...extra })

  // 1. 모양
  if (!isObj(raw)) return { hard: [{ code: 'shape', detail: 'itinerary' }], conflicts }
  const it = raw as unknown as Itinerary
  if (!isNum(it.nights) || !Array.isArray(it.days) || !Array.isArray(it.stays)) return { hard: [{ code: 'shape', detail: 'nights days stays' }], conflicts }
  for (const day of it.days) {
    if (!isObj(day) || !Array.isArray(day.placements)) return { hard: [{ code: 'shape', detail: 'day' }], conflicts }
    for (const pl of day.placements) {
      if (!isObj(pl) || !isStr(pl.placeId) || !isNum(pl.startMinute) || !isNum(pl.durationMinutes)) return { hard: [{ code: 'shape', detail: 'placement' }], conflicts }
    }
  }
  for (const s of it.stays) {
    if (!isObj(s) || !isStr(s.typeId) || !isStr(s.zoneId) || !(s.checkIn === null || isNum(s.checkIn)) || !isNum(s.checkOut)) return { hard: [{ code: 'shape', detail: 'stay' }], conflicts }
  }

  // 2. 박수와 날짜 수. 지금은 모든 여행이 같은 박수이다.
  if (it.nights !== TRIP_NIGHTS) bad('nights', { detail: `nights ${it.nights}` })
  if (it.days.length !== it.nights + 1 || it.stays.length !== it.nights) {
    bad('nights', { detail: 'days stays length' })
    return { hard, conflicts }
  }

  // 3. 티켓과 렌터카
  if (!TICKET_GRADES.includes(it.ticket as string)) bad('ticket', { detail: String(it.ticket) })
  if (!RENTAL_PLANS.includes(it.rentalPlan as string)) bad('rental', { detail: String(it.rentalPlan) })
  else if (it.rentalPlan === 'day' && it.days.filter((d) => d.rental === true).length !== 1) bad('rental', { detail: 'day plan needs exactly one day' })

  // 4. 숙소
  it.stays.forEach((s, i) => {
    if (!isFixedLodging(s.typeId, s.zoneId)) bad('stay_lodging', { day: i, detail: `${s.zoneId}-${s.typeId}` })
    const stepOk = (v: number, r: { min: number; max: number }) => v >= r.min && v <= r.max && (v - r.min) % SLOT_MINUTES === 0
    if (s.checkInMode !== undefined && !MODE_IDS.includes(s.checkInMode)) bad('mode', { day: i, detail: String(s.checkInMode) })
    if ((s.checkIn !== null && !stepOk(s.checkIn, CHECK_IN)) || !stepOk(s.checkOut, CHECK_OUT)) bad('stay_time', { day: i, detail: `in ${s.checkIn} out ${s.checkOut}` })
  })

  // 5. 장소 배치
  const byId = new Map(places.map((p) => [p.id, p]))
  const seenTrip = new Map<string, number>()
  it.days.forEach((day, d) => {
    const ids = new Set<string>()
    for (const pl of day.placements) {
      const p = byId.get(pl.placeId)
      if (!p) {
        bad('unknown_place', { day: d, placeId: pl.placeId })
        continue
      }
      if (ids.has(pl.placeId)) bad('duplicate_day', { day: d, placeId: pl.placeId })
      ids.add(pl.placeId)
      if (!repeatable(p)) {
        const first = seenTrip.get(pl.placeId)
        if (first !== undefined && first !== d) bad('duplicate_trip', { day: d, placeId: pl.placeId, detail: `day ${first}` })
        seenTrip.set(pl.placeId, d)
      }
      const extra = pl.durationMinutes - p.stayMinutes
      if (!Number.isInteger(pl.durationMinutes) || pl.durationMinutes < p.stayMinutes || pl.durationMinutes > p.maxStayMinutes || extra % SLOT_MINUTES !== 0) bad('duration', { day: d, placeId: pl.placeId, detail: String(pl.durationMinutes) })
      if (!Number.isInteger(pl.startMinute) || pl.startMinute % SNAP_MINUTES !== 0) bad('start_snap', { day: d, placeId: pl.placeId, detail: String(pl.startMinute) })
      if (pl.travelMode !== undefined && !MODE_IDS.includes(pl.travelMode)) bad('mode', { day: d, placeId: pl.placeId, detail: String(pl.travelMode) })
    }
    if (day.returnMode !== undefined && !MODE_IDS.includes(day.returnMode)) bad('mode', { day: d, detail: String(day.returnMode) })
    if (day.picks !== undefined && !(Array.isArray(day.picks) && day.picks.every((id) => isStr(id) && byId.has(id)))) bad('picks', { day: d })
  })

  // 6. 시간 충돌. 모양과 장소가 맞을 때만 계산한다.
  if (hard.length === 0) {
    it.days.forEach((_day, d) => {
      for (const pl of dayFrame(it, d, places).stops) {
        const reason = checkSpan(it, d, pl.placeId, pl.placeId, pl.startMinute, endMinute(pl), places, pl.travelMode)
        if (reason !== 'ok') conflicts.push({ code: SPAN_CODE[reason], day: d, placeId: pl.placeId })
      }
    })
  }
  return { hard, conflicts }
}
