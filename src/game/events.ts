import { balance } from '../data/balance'
import { events, kindOf } from '../data/events'
import type { EventKind, GameEvent } from '../data/events'
import type { Guest, Place } from '../data/types'
import type { Rng } from './rng'
import { t } from '../strings'
import { endMinute, extensionMinutes, sortedPlacements, staminaTimeline } from './itinerary'
import type { Itinerary, Placement } from './itinerary'

// 임시 수치이다. 밸런스 조정은 하지 않았다.
// 연장 체류 10분마다 추가 발생 확률은 EXTENSION_BASE_CHANCE에 EXTENSION_COEF를 곱한 값이다.
export const EXTENSION_UNIT_MINUTES = balance.events.extensionUnitMinutes
export const EXTENSION_BASE_CHANCE = balance.events.extensionBaseChance
export const EXTENSION_COEF = balance.events.extensionCoef
export const SPECIAL_CHANCE = balance.events.specialChance
export const VERY_RARE_SHARE = balance.events.veryRareShare
// 히든 손님은 전용 이벤트가 있는 한 이 확률로 전용 이벤트를 먼저 굴린다.
export const HIDDEN_CHANCE = balance.events.hiddenChance

// 종류별 기본 가중치. 체력이 낮거나 일정이 빡빡하면 부정 가중치가 오른다.
const BASE_WEIGHT: Record<Exclude<EventKind, 'special'>, number> = balance.events.baseWeight
const TIER_WEIGHT: number[] = balance.events.tierWeight

export const TIGHT_PLACE_COUNT = balance.events.tightPlaceCount

function pick<T>(list: T[], weight: (t: T) => number, rnd: Rng): T | null {
  const total = list.reduce((s, t) => s + weight(t), 0)
  if (total <= 0) return null
  let r = rnd() * total
  for (const t of list) {
    r -= weight(t)
    if (r < 0) return t
  }
  return list.at(-1) ?? null
}

// 장소 태그와 체류 시간대에 맞는 이벤트만 남긴다.
function eligible(place: Place, from: number, to: number, guestId: string, used: Set<string>): GameEvent[] {
  const hour = (from + to) / 2 / 60
  return events.filter((e) => !used.has(e.id) && (!e.guestIds || e.guestIds.includes(guestId)) && (!e.tags || e.tags.some((t) => place.tags.includes(t))) && (e.fromHour === undefined || hour >= e.fromHour) && (e.toHour === undefined || hour < e.toHour))
}

// 손님 체력 비율과 그날 장소 수로 부정 이벤트 가중치 배율을 구한다.
export function negativeBias(staminaRatio: number, placeCount: number): number {
  const low = staminaRatio < balance.events.negativeBias.lowStaminaRatio ? balance.events.negativeBias.lowStaminaFactor : 1
  const tight = placeCount >= TIGHT_PLACE_COUNT ? balance.events.negativeBias.tightFactor : 1
  return low * tight
}

// used는 이번 판에 이미 나온 이벤트 id이다. 같은 이벤트는 한 판에 한 번만 나온다.
// 풀이 비면 null이고 그 체류에는 이벤트가 없다. 진행은 막히지 않는다.
export function rollOne(place: Place, from: number, to: number, staminaRatio: number, placeCount: number, guestId: string, used: Set<string>, rnd: Rng = Math.random): GameEvent | null {
  const pool = eligible(place, from, to, guestId, used)
  const special = pool.filter((e) => kindOf(e.tier) === 'special')
  const own = special.filter((e) => e.guestIds)
  if (own.length > 0 && rnd() < HIDDEN_CHANCE) {
    const e = pick(own, () => 1, rnd)
    if (e) used.add(e.id)
    return e
  }
  if (special.length > 0 && rnd() < SPECIAL_CHANCE) {
    const veryRare = special.filter((e) => e.tier === 'veryRare')
    const rare = special.filter((e) => e.tier === 'rare')
    const group = veryRare.length > 0 && (rare.length === 0 || rnd() < VERY_RARE_SHARE) ? veryRare : rare
    const e = pick(group, () => 1, rnd)
    if (e) used.add(e.id)
    return e
  }
  const bias = negativeBias(staminaRatio, placeCount)
  const routine = pool.filter((e) => kindOf(e.tier) !== 'special')
  const weightOf = (e: GameEvent) => {
    const kind = kindOf(e.tier) as Exclude<EventKind, 'special'>
    return BASE_WEIGHT[kind] * (kind === 'negative' ? bias : 1) * TIER_WEIGHT[Number(e.tier.slice(-1)) - 1]
  }
  const e = pick(routine, weightOf, rnd)
  if (e) used.add(e.id)
  return e
}

// 체류 한 번의 이벤트. 최소 1회는 발생하고, 연장 10분마다 한 번 더 굴린다.
export function rollStay(place: Place, pl: Placement, places: Place[], staminaRatio: number, placeCount: number, guestId: string, used: Set<string>, rnd: Rng = Math.random): GameEvent[] {
  const out: GameEvent[] = []
  const first = rollOne(place, pl.startMinute, endMinute(pl), staminaRatio, placeCount, guestId, used, rnd)
  if (first) out.push(first)
  const units = Math.floor(extensionMinutes(pl, places) / EXTENSION_UNIT_MINUTES)
  for (let i = 0; i < units; i++) {
    if (rnd() >= EXTENSION_BASE_CHANCE * EXTENSION_COEF) continue
    const e = rollOne(place, pl.startMinute, endMinute(pl), staminaRatio, placeCount, guestId, used, rnd)
    if (e) out.push(e)
  }
  return out
}

// 일정 전체의 이벤트를 한 번에 정한다. 키는 일차와 장소 id이다.
export function rollItinerary(it: Itinerary, guest: Guest, places: Place[], rnd: Rng = Math.random): Record<string, GameEvent[]> {
  const stamina = staminaTimeline(it, guest, places)
  const out: Record<string, GameEvent[]> = {}
  const used = new Set<string>()
  it.days.forEach((day, d) => {
    for (const pl of sortedPlacements(day)) {
      const place = places.find((p) => p.id === pl.placeId)
      if (place) out[eventKey(d, pl.placeId)] = rollStay(place, pl, places, stamina[d].start / guest.stamina, day.placements.length, guest.id, used, rnd)
    }
  })
  return out
}

export const eventKey = (day: number, placeId: string) => `${day}-${placeId}`

// 신뢰가 충분하면 부정 이벤트에 손님이 믿고 따라 주는 선택지가 하나 더 생긴다. 굴린 결과에 덧붙여서 저장과 재현이 같은 선택지를 본다.
export const TRUST_CHOICE_ID = 'trust'
export function withTrustChoices(rolled: Record<string, GameEvent[]>, trust: number): Record<string, GameEvent[]> {
  if (trust < balance.dialogue.unlockAt) return rolled
  const extra = { id: TRUST_CHOICE_ID, label: t('dialogue.plan.trust_choice'), ...balance.dialogue.trustChoice }
  return Object.fromEntries(
    Object.entries(rolled).map(([k, list]) => [k, list.map((e) => (kindOf(e.tier) === 'negative' && !e.choices.some((c) => c.id === TRUST_CHOICE_ID) ? { ...e, choices: [...e.choices, extra] } : e))]),
  )
}
