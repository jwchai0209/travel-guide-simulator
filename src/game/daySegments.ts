import { balance } from '../data/balance'
import type { Guest, Place } from '../data/types'
import { autoMode, checkPlacement, dayBounds, dayLegs, isRentalDay, matchedTags, newPlacement, sortedPlacements, staminaTimeline } from './itinerary'
import type { Itinerary } from './itinerary'
import { validateItinerary } from './itineraryRules'

// 하루 네 구간이다. 오전과 점심과 오후와 저녁이다(2026-12-30 사용자 결정). 구간마다 장소 한 곳까지 놓는다.
// 값은 balance.json 의 segments 이다. 시각은 0시 기준 시이다.
export interface Segment {
  id: string
  from: number
  to: number
}
export const SEGMENTS: Segment[] = balance.segments.list
const SNAP = 10

// 시작 분이 들어가는 구간 번호이다. 구간 밖이면 -1이다.
export const segmentIndexOf = (minute: number): number => SEGMENTS.findIndex((s) => minute >= s.from * 60 && minute < s.to * 60)

// 그날 구간이 열리는지 본다. 집합과 해산 사이와 구간이 겹치는 길이가 기준(분) 이상이면 연다.
export function segmentOpen(it: Itinerary, d: number, i: number): boolean {
  const b = dayBounds(it, d)
  const s = SEGMENTS[i]
  const overlap = Math.min(b.to, s.to * 60) - Math.max(b.from, s.from * 60)
  return overlap >= balance.segments.minOpenMinutes
}

// 구간마다 놓인 장소이다. 한 구간에 둘 이상 놓였으면 모두 돌려준다.
export function segmentsOf(it: Itinerary, d: number): { open: boolean; placeIds: string[] }[] {
  const day = it.days[d]
  return SEGMENTS.map((_s, i) => ({
    open: segmentOpen(it, d, i),
    placeIds: sortedPlacements(day).filter((pl) => segmentIndexOf(pl.startMinute) === i).map((pl) => pl.placeId),
  }))
}

// 이동수단을 그날 모든 구간에 다시 정한다. 장소를 중간에 넣거나 빼면 앞뒤 구간의 출발지가 바뀌기 때문이다.
function refreshModes(it: Itinerary, d: number, places: Place[]): Itinerary {
  if (isRentalDay(it, d)) return it
  const legs = dayLegs(it, d, places)
  const day = it.days[d]
  const placements = day.placements.map((pl) => {
    const into = legs.find((l) => l.to?.placeId === pl.placeId)
    return into ? { ...pl, travelMode: autoMode(into.fromPlace, into.toPlace) } : pl
  })
  const ret = legs.find((l) => l.kind === 'return')
  return { ...it, days: it.days.map((x, i) => (i === d ? { ...x, placements, returnMode: ret ? autoMode(ret.fromPlace, ret.toPlace) : x.returnMode } : x)) }
}

// 구간의 장소를 비운다. 하이라이트는 비우지 않는다.
function clearSegment(it: Itinerary, d: number, i: number): Itinerary {
  const day = it.days[d]
  const keep = day.placements.filter((pl) => segmentIndexOf(pl.startMinute) !== i || pl.placeId === day.highlight)
  const removed = new Set(day.placements.filter((pl) => !keep.includes(pl)).map((pl) => pl.placeId))
  return { ...it, days: it.days.map((x, k) => (k === d ? { ...x, placements: keep, picks: (x.picks ?? []).filter((id) => !removed.has(id)) } : x)) }
}

// 구간 안에서 장소가 들어갈 가장 이른 시작 분을 찾는다. 규칙에 맞고 체력이 남아야 한다. 없으면 null이다.
function slotIn(it: Itinerary, d: number, i: number, place: Place, guest: Guest, places: Place[]): { it: Itinerary; start: number } | null {
  const s = SEGMENTS[i]
  const b = dayBounds(it, d)
  const from = Math.max(s.from * 60, b.from)
  const to = Math.min(s.to * 60, b.to)
  for (let m = Math.ceil(from / SNAP) * SNAP; m < to; m += SNAP) {
    if (checkPlacement(it, d, place.id, m, places) !== 'ok') continue
    const added: Itinerary = { ...it, days: it.days.map((x, k) => (k === d ? { ...x, placements: [...x.placements, newPlacement(place.id, m, places)], picks: [...(x.picks ?? []), place.id] } : x)) }
    const next = refreshModes(added, d, places)
    const r = validateItinerary(next, places)
    if (r.hard.length > 0 || r.conflicts.length > 0) continue
    if (staminaTimeline(next, guest, places)[d].end < 0) continue
    return { it: next, start: m }
  }
  return null
}

// 구간에 장소를 놓거나(placeId) 쉰다(null). 놓을 수 없으면 원래 일정을 그대로 돌려준다.
export function applySegment(it: Itinerary, d: number, i: number, placeId: string | null, guest: Guest, places: Place[]): Itinerary {
  if (!segmentOpen(it, d, i)) return it
  const day = it.days[d]
  if (day.placements.some((pl) => pl.placeId === day.highlight && segmentIndexOf(pl.startMinute) === i)) return it
  const cleared = refreshModes(clearSegment(it, d, i), d, places)
  if (placeId === null) return cleared
  const place = places.find((p) => p.id === placeId)
  if (!place) return it
  return slotIn(cleared, d, i, place, guest, places)?.it ?? it
}

// 구간 후보이다. 그 구간에 실제로 놓을 수 있는 장소만 남긴다.
// 정렬은 적합 시간대에 드는 곳, 손님 선호가 많이 겹치는 곳, 앞 장소에서 가까운 곳, 장소 id 순이다(코덱스 하루 구조 기획).
export interface SegmentOption {
  placeId: string
  start: number
  travelMinutes: number
  fits: boolean
  match: number
}
export function segmentOptions(it: Itinerary, d: number, i: number, guest: Guest, places: Place[]): SegmentOption[] {
  if (!segmentOpen(it, d, i)) return []
  const day = it.days[d]
  if (day.placements.some((pl) => pl.placeId === day.highlight && segmentIndexOf(pl.startMinute) === i)) return []
  const base = refreshModes(clearSegment(it, d, i), d, places)
  const out: SegmentOption[] = []
  for (const p of places) {
    const slot = slotIn(base, d, i, p, guest, places)
    if (!slot) continue
    const h = slot.start / 60
    // 이동 시간은 실제로 넣었을 때 이 장소로 들어오는 구간의 시간이다. 숙소나 공항에서 오는 이동도 센다.
    const into = dayLegs(slot.it, d, places).find((l) => l.to?.placeId === p.id)
    out.push({ placeId: p.id, start: slot.start, travelMinutes: into?.minutes ?? 0, fits: h >= p.bestStartHour && h < p.bestEndHour, match: matchedTags(p, guest).length })
  }
  return out.sort((a, b) => Number(b.fits) - Number(a.fits) || b.match - a.match || a.travelMinutes - b.travelMinutes || a.placeId.localeCompare(b.placeId))
}
