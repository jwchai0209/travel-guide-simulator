import { describe, expect, it } from 'vitest'
import { cities } from '../data/cities'
import { ACTION_KINDS, PLACE_ONLY_ACTIONS } from '../data/eventActions'
import { events } from '../data/events'
import type { GameEvent } from '../data/events'
import { pickGuest } from '../data/guests'
import { places as allPlaces } from '../data/places'
import { botItinerary } from '../test/bot'
import type { Skill } from '../test/bot'
import { contextBoost, eventKey, rollItinerary } from './events'
import type { StayContext } from './events'
import { effectiveMode, sortedPlacements } from './itinerary'
import { streamRng } from './rng'
import { TIP_ECHO_SATISFACTION, applyRunEffects } from './runEffects'
import { t } from '../strings'

const city = cities[0]
const places = allPlaces.filter((p) => p.cityId === city.id)
const SKILLS: Skill[] = ['good', 'average', 'sloppy']

// 여러 판을 굴려 모은다. 일정은 도우미가 짜고 이벤트는 같은 시드에서 나온다.
function runs() {
  const out: { it: ReturnType<typeof botItinerary>; guest: ReturnType<typeof pickGuest>; rolled: Record<string, GameEvent[]> }[] = []
  for (let seed = 1; seed <= 150; seed++) {
    const guest = pickGuest(undefined, 5, streamRng(seed, 'guest'))
    const it = botItinerary(guest, places, SKILLS[seed % 3], seed)
    out.push({ it, guest, rolled: rollItinerary(it, guest, places, streamRng(seed, 'events')) })
  }
  return out
}

describe('이벤트 맥락 조건과 하루 한 번', () => {
  const all = runs()
  it('하루에 이벤트는 많아야 한 번이다', () => {
    for (const { it, rolled } of all) {
      it.days.forEach((day, d) => {
        const n = sortedPlacements(day).reduce((a, pl) => a + (rolled[eventKey(d, pl.placeId)]?.length ?? 0), 0)
        expect(n).toBeLessThanOrEqual(1)
      })
    }
  })
  it('장소가 있는 날은 대개 이벤트가 하나 나온다', () => {
    let days = 0
    let withEvent = 0
    for (const { it, rolled } of all) {
      it.days.forEach((day, d) => {
        const stays = sortedPlacements(day)
        if (stays.length === 0) return
        days++
        if (stays.some((pl) => (rolled[eventKey(d, pl.placeId)]?.length ?? 0) > 0)) withEvent++
      })
    }
    expect(withEvent / days).toBeGreaterThan(0.85)
  })
  it('맥락 조건이 있는 이벤트는 조건에 맞을 때만 나온다', () => {
    const seen = new Set<string>()
    for (const { it, guest, rolled } of all) {
      it.days.forEach((day, d) => {
        sortedPlacements(day).forEach((pl, i, arr) => {
          for (const e of rolled[eventKey(d, pl.placeId)] ?? []) {
            seen.add(e.id)
            const place = places.find((p) => p.id === pl.placeId)!
            const prev = i > 0 ? places.find((p) => p.id === arr[i - 1].placeId) : undefined
            if (e.afterModes) expect(e.afterModes, e.id).toContain(effectiveMode(it, d, pl.travelMode))
            if (e.minParty !== undefined) expect(guest.partySize, e.id).toBeGreaterThanOrEqual(e.minParty)
            if (e.firstOfDay) expect(i, e.id).toBe(0)
            if (e.zones) expect(e.zones, e.id).toContain(place.zoneId)
            if (e.skipAfterMeal) expect(prev?.tags.includes('food') ?? false, e.id).toBe(false)
          }
        })
      })
    }
    expect(seen.size).toBeGreaterThan(10)
  })
  it('조건이 붙은 이벤트가 데이터에 일곱 개 있다', () => {
    expect(events.filter((e) => (e.afterModes || e.minParty || e.firstOfDay || e.zones || e.skipAfterMeal) && !e.action && !e.id.startsWith('act-'))).toHaveLength(7)
  })
  it('맥락 가중치는 취향 2배와 직전 장소 1.5배이고 3배를 넘지 않는다', () => {
    const e = { tags: ['food'] } as unknown as GameEvent
    const prev = places.find((p) => p.tags.includes('food'))!
    const base: StayContext = { partySize: 1, first: false, prefs: [] }
    expect(contextBoost(e, base)).toBe(1)
    expect(contextBoost(e, { ...base, prefs: ['food'] })).toBe(2)
    expect(contextBoost(e, { ...base, prev })).toBe(1.5)
    expect(contextBoost(e, { ...base, prefs: ['food'], prev })).toBeLessThanOrEqual(3)
    expect(contextBoost({ tags: undefined } as unknown as GameEvent, { ...base, prefs: ['food'] })).toBe(1)
  })
  it('같은 시드는 같은 이벤트를 낸다', () => {
    const guest = pickGuest(undefined, 5, streamRng(9, 'guest'))
    const it = botItinerary(guest, places, 'good', 9)
    expect(rollItinerary(it, guest, places, streamRng(9, 'events'))).toEqual(rollItinerary(it, guest, places, streamRng(9, 'events')))
  })
})

describe('이벤트 행동과 제보 이어가기', () => {
  it('행동 이벤트는 장소 전용을 뺀 열한 종이 하나씩 있고 결과 셋이 선택지에 이어진다', () => {
    const acts = events.filter((e) => e.action)
    expect(acts.map((e) => e.action!.kind).sort()).toEqual(ACTION_KINDS.filter((k) => !PLACE_ONLY_ACTIONS.includes(k)).sort())
    for (const e of acts) {
      for (const r of ['good', 'ok', 'bad'] as const) expect(e.choices.some((c) => c.id === e.action!.map[r]), `${e.id} ${r}`).toBe(true)
      // 좋은 결과가 나쁜 결과보다 만족도와 체력 합이 낮지 않다.
      const v = (id: string) => e.choices.find((c) => c.id === id)!
      const sum = (id: string) => v(id).satisfaction + v(id).stamina - v(id).cost / 5000
      expect(sum(e.action!.map.good), e.id).toBeGreaterThanOrEqual(sum(e.action!.map.bad))
    }
  })
  it('행동 문구가 모두 채워져 있다', () => {
    for (const k of ACTION_KINDS) {
      expect(t(`dialogue.event.act.${k}.title`)).not.toContain('dialogue.')
      expect(t(`dialogue.event.act.${k}.rule`)).not.toContain('dialogue.')
    }
  })
  it('제보를 표시하면 다음 날 첫 장소에 만족도가 붙고 표시하지 않으면 붙지 않는다', () => {
    const guest = pickGuest(undefined, 5, streamRng(3, 'guest'))
    const it = botItinerary(guest, places, 'good', 3)
    const d = it.days.findIndex((x, i) => x.placements.length > 0 && (it.days[i + 1]?.placements.length ?? 0) > 0)
    expect(d).toBeGreaterThanOrEqual(0)
    const place = sortedPlacements(it.days[d])[0].placeId
    const rolled: Record<string, GameEvent[]> = { [eventKey(d, place)]: [events.find((e) => e.id === 'act-tip')!] }
    const mark = applyRunEffects(rolled, it, guest, { stamina: 0, budget: 0 }, [{ day: d, placeId: place, eventId: 'act-tip', choiceId: 'c1' }], [])
    const skip = applyRunEffects(rolled, it, guest, { stamina: 0, budget: 0 }, [{ day: d, placeId: place, eventId: 'act-tip', choiceId: 'c2' }], [])
    const nextKey = eventKey(d + 1, sortedPlacements(it.days[d + 1])[0].placeId)
    expect((mark[nextKey] ?? []).some((e) => e.satisfaction === TIP_ECHO_SATISFACTION)).toBe(true)
    expect((skip[nextKey] ?? []).some((e) => e.id.startsWith('tip-echo'))).toBe(false)
  })
})

describe('찾기 행동 정답 데이터', () => {
  it('가격 검산은 가격표와 다른 줄만 정답이다', () => {
    const rule = t('dialogue.event.act.price.rule')
    const items = t('dialogue.event.act.price.items').split('|')
    const rights = Number(t('dialogue.event.act.price.rights'))
    items.forEach((item, i) => {
      const [name, price] = item.split(' ')
      const listed = rule.includes(`${name} ${price}`)
      expect(i < rights, item).toBe(!listed)
    })
  })
})
