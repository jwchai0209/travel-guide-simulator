import { balance } from '../data/balance'
import { events, kindOf } from '../data/events'
import type { EventKind, GameEvent } from '../data/events'
import type { Guest, Place } from '../data/types'
import type { Rng } from './rng'
import { t } from '../strings'
import { effectiveMode, endMinute, extensionMinutes, sortedPlacements, staminaTimeline } from './itinerary'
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

// 한 체류의 맥락이다. 방금 온 이동 수단과 인원과 그날 첫 장소 여부와 직전 장소이다.
export interface StayContext {
  mode?: string
  partySize: number
  first: boolean
  prev?: Place
  // 손님이 상담에서 밝힌 취향이다. 이 태그가 맞는 이벤트가 더 잘 나온다.
  prefs: string[]
}

// 장소 태그와 체류 시간대와 맥락 조건에 맞는 이벤트만 남긴다. 맥락을 모르는 조건(ctx 없음)은 막지 않는다.
function eligible(place: Place, from: number, to: number, guestId: string, used: Set<string>, ctx?: StayContext): GameEvent[] {
  const hour = (from + to) / 2 / 60
  return events.filter(
    (e) =>
      !used.has(e.id) &&
      (!e.guestIds || e.guestIds.includes(guestId)) &&
      (!e.tags || e.tags.some((t) => place.tags.includes(t))) &&
      (e.fromHour === undefined || hour >= e.fromHour) &&
      (e.toHour === undefined || hour < e.toHour) &&
      (!ctx || contextOk(e, place, ctx)),
  )
}
function contextOk(e: GameEvent, place: Place, ctx: StayContext): boolean {
  if (e.afterModes && !(ctx.mode && e.afterModes.includes(ctx.mode))) return false
  if (e.minParty !== undefined && ctx.partySize < e.minParty) return false
  if (e.firstOfDay && !ctx.first) return false
  if (e.zones && !e.zones.includes(place.zoneId)) return false
  if (e.skipAfterMeal && ctx.prev?.tags.includes('food')) return false
  return true
}
// 맥락 가중치이다. 손님이 밝힌 취향과 맞으면 2배이고 직전 장소와 이어지는 태그가 있으면 1.5배이다. 합쳐서 3배를 넘지 않는다.
export function contextBoost(e: GameEvent, ctx: StayContext): number {
  if (!e.tags) return 1
  const pref = e.tags.some((t) => ctx.prefs.includes(t)) ? balance.events.contextPrefBoost : 1
  const follow = ctx.prev && e.tags.some((t) => ctx.prev?.tags.includes(t)) ? balance.events.contextFollowBoost : 1
  return Math.min(balance.events.contextMax, pref * follow)
}

// 손님 체력 비율과 그날 장소 수로 부정 이벤트 가중치 배율을 구한다.
export function negativeBias(staminaRatio: number, placeCount: number): number {
  const low = staminaRatio < balance.events.negativeBias.lowStaminaRatio ? balance.events.negativeBias.lowStaminaFactor : 1
  const tight = placeCount >= TIGHT_PLACE_COUNT ? balance.events.negativeBias.tightFactor : 1
  return low * tight
}

// used는 이번 판에 이미 나온 이벤트 id이다. 같은 이벤트는 한 판에 한 번만 나온다.
// 풀이 비면 null이고 그 체류에는 이벤트가 없다. 진행은 막히지 않는다.
export function rollOne(place: Place, from: number, to: number, staminaRatio: number, placeCount: number, guestId: string, used: Set<string>, rnd: Rng = Math.random, ctx?: StayContext): GameEvent | null {
  const pool = eligible(place, from, to, guestId, used, ctx)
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
    return BASE_WEIGHT[kind] * (kind === 'negative' ? bias : 1) * TIER_WEIGHT[Number(e.tier.slice(-1)) - 1] * (ctx ? contextBoost(e, ctx) : 1)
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
// 하루에 직접 수습하는 이벤트는 한 번이다. 그날 장소 하나를 가중 추첨한다. 가중치는 1이고 연장 10분마다 기존 확률에 성공하면 1 늘어난다.
// 나머지 장소에는 이벤트가 없다. 맥락 조건과 가중치는 방금 온 이동 수단과 인원과 직전 장소로 정한다.
export function rollItinerary(it: Itinerary, guest: Guest, places: Place[], rnd: Rng = Math.random): Record<string, GameEvent[]> {
  const stamina = staminaTimeline(it, guest, places)
  const out: Record<string, GameEvent[]> = {}
  const used = new Set<string>()
  it.days.forEach((day, d) => {
    const stays = sortedPlacements(day)
    const entries = stays.map((pl, i) => ({ pl, i, place: places.find((p) => p.id === pl.placeId) }))
    const weights = entries.map(({ pl }) => {
      let w = 1
      const units = Math.floor(extensionMinutes(pl, places) / EXTENSION_UNIT_MINUTES)
      for (let u = 0; u < units; u++) if (rnd() < EXTENSION_BASE_CHANCE * EXTENSION_COEF) w++
      return w
    })
    for (const { pl } of entries) out[eventKey(d, pl.placeId)] = []
    const candidates = entries.filter((x) => x.place)
    const chosen = pick(candidates, (x) => weights[x.i], rnd)
    if (!chosen || !chosen.place) return
    const prev = chosen.i > 0 ? places.find((p) => p.id === stays[chosen.i - 1].placeId) : undefined
    const ctx: StayContext = { mode: effectiveMode(it, d, chosen.pl.travelMode), partySize: guest.partySize, first: chosen.i === 0, prev, prefs: guest.preferredTags }
    const e = rollOne(chosen.place, chosen.pl.startMinute, endMinute(chosen.pl), stamina[d].start / guest.stamina, stays.length, guest.id, used, rnd, ctx)
    out[eventKey(d, chosen.pl.placeId)] = e ? [e] : []
  })
  return out
}

export const eventKey = (day: number, placeId: string) => `${day}-${placeId}`

// 신뢰가 충분하면 부정 이벤트에 손님이 믿고 따라 주는 선택지가 하나 더 생긴다. 굴린 결과에 덧붙여서 저장과 재현이 같은 선택지를 본다.
export const TRUST_CHOICE_ID = 'trust'
// 2026-12-31 바뀐 규칙이다(코덱스 .report/plan-play-fx-2026-12-30.md). 한 판에 한 번만 나온다.
// 일정 순서로 부정 이벤트를 살펴 기본 선택지 중 만족도가 trustLoss 이상 떨어지는 것이 있는 첫 이벤트에만 붙인다. 행동 이벤트는 뺀다.
// 일정을 주지 않으면 이벤트 키 순서(날짜, 장소 id)로 본다.
export const isTrustTarget = (e: GameEvent): boolean =>
  kindOf(e.tier) === 'negative' && !e.action && e.choices.some((c) => c.id !== TRUST_CHOICE_ID && c.satisfaction <= -balance.dialogue.trustLoss)
export function withTrustChoices(rolled: Record<string, GameEvent[]>, trust: number, it?: Itinerary): Record<string, GameEvent[]> {
  if (trust < balance.dialogue.unlockAt) return rolled
  if (Object.values(rolled).some((list) => list.some((e) => e.choices.some((c) => c.id === TRUST_CHOICE_ID)))) return rolled
  const extra = { id: TRUST_CHOICE_ID, label: t('dialogue.plan.trust_choice'), ...balance.dialogue.trustChoice }
  const order = (k: string): [number, number] => {
    const [d, ...rest] = k.split('-')
    const day = Number(d)
    const pid = rest.join('-')
    const at = it?.days[day]?.placements.find((pl) => pl.placeId === pid)?.startMinute ?? 0
    return [day, at]
  }
  const keys = Object.keys(rolled).sort((a, b) => order(a)[0] - order(b)[0] || order(a)[1] - order(b)[1] || a.localeCompare(b))
  for (const k of keys) {
    const idx = rolled[k].findIndex(isTrustTarget)
    if (idx < 0) continue
    return { ...rolled, [k]: rolled[k].map((e, i) => (i === idx ? { ...e, choices: [...e.choices, extra] } : e)) }
  }
  return rolled
}
