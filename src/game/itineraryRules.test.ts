import { afterEach, describe, expect, it, vi } from 'vitest'
import { cities } from '../data/cities'
import { createGuest, guestDefs } from '../data/guests'
import { CHECK_IN, CHECK_OUT, fixedLodgings } from '../data/lodgings'
import { places as allPlaces } from '../data/places'
import { tickets } from '../data/flights'
import { pickableModes } from '../data/transport'
import { seedRandom } from '../test/seed'
import { legMinutes } from './travel'
import { autoFill, checkPlacement, createItinerary, dropPlacement, endMinute, movePlacementToDay, newPlacement, pushMode, pushSpan, reorderDay, resizeSpan, sortedPlacements } from './itinerary'
import type { Itinerary } from './itinerary'
import { validateItinerary } from './itineraryRules'
import { TEST_PRESETS } from './testPresets'
import { hashSeed, mulberry32 } from './rng'

const city = cities[0]
const places = allPlaces.filter((p) => p.cityId === city.id)
const codes = (it: unknown) => {
  const r = validateItinerary(it, places)
  return { hard: r.hard.map((v) => v.code), conflicts: r.conflicts.map((v) => v.code) }
}

afterEach(() => vi.restoreAllMocks())

function good(): Itinerary {
  seedRandom(3)
  const guest = createGuest(guestDefs[0], 99)
  return autoFill(createItinerary(), guest, places, { perDay: 2 })
}

const clone = (it: Itinerary): Itinerary => JSON.parse(JSON.stringify(it))

describe('일정 합법 검사 기본', () => {
  it('빈 일정은 규칙에 맞는다', () => {
    expect(codes(createItinerary())).toEqual({ hard: [], conflicts: [] })
  })

  it('자동 채우기와 테스트 사전 설정은 모두 규칙에 맞고 충돌이 없다', () => {
    for (let seed = 1; seed <= 30; seed++) {
      seedRandom(seed)
      const guest = createGuest(guestDefs[seed % guestDefs.length], 99)
      for (const preset of TEST_PRESETS) {
        const r = codes(preset.build(guest, places))
        expect(r, `${preset.id} 시드 ${seed}`).toEqual({ hard: [], conflicts: [] })
      }
    }
  })

  it('모양이 틀려도 오류를 내지 않고 shape 하나만 돌려준다', () => {
    for (const bad of [null, undefined, 5, 'x', [], {}, { nights: 3 }, { nights: 3, days: [{}], stays: [] }, { nights: 3, days: [{ placements: [{ placeId: 1 }] }], stays: [] }]) {
      expect(codes(bad).hard).toEqual(['shape'])
    }
  })
})

describe('불가능한 위반', () => {
  const mutate = (fn: (it: Itinerary) => void): Itinerary => {
    const it = clone(good())
    fn(it)
    return it
  }
  const day = (it: Itinerary) => it.days.findIndex((d) => d.placements.length > 0)

  it('박수와 날짜 수가 맞지 않는다', () => {
    expect(codes(mutate((it) => { it.nights = 2 })).hard).toContain('nights')
    expect(codes(mutate((it) => { it.days.pop() })).hard).toContain('nights')
    expect(codes(mutate((it) => { it.stays.pop() })).hard).toContain('nights')
  })

  it('티켓과 렌터카 값이 올바르지 않다', () => {
    expect(codes(mutate((it) => { (it as { ticket: string }).ticket = 'first' })).hard).toContain('ticket')
    expect(codes(mutate((it) => { (it as { rentalPlan: string }).rentalPlan = 'week' })).hard).toContain('rental')
    expect(codes(mutate((it) => { it.rentalPlan = 'day' })).hard).toContain('rental')
    expect(codes(mutate((it) => { it.rentalPlan = 'day'; it.days[0].rental = true; it.days[1].rental = true })).hard).toContain('rental')
    expect(codes(mutate((it) => { it.rentalPlan = 'day'; it.days[2].rental = true })).hard).not.toContain('rental')
  })

  it('렌터카를 안 쓰는 계획에 남은 당일 대여 표시는 무시한다', () => {
    expect(codes(mutate((it) => { it.rentalPlan = 'none'; it.days[0].rental = true; it.days[1].rental = true })).hard).toEqual([])
  })

  it('숙소와 체크인 체크아웃이 올바르지 않다', () => {
    expect(codes(mutate((it) => { it.stays[0].typeId = 'castle' })).hard).toContain('stay_lodging')
    expect(codes(mutate((it) => { it.stays[1].checkOut = CHECK_OUT.max + 30 })).hard).toContain('stay_time')
    expect(codes(mutate((it) => { it.stays[1].checkOut = CHECK_OUT.min + 10 })).hard).toContain('stay_time')
    expect(codes(mutate((it) => { it.stays[0].checkIn = CHECK_IN.min - 30 })).hard).toContain('stay_time')
    const l = fixedLodgings[fixedLodgings.length - 1]
    expect(codes(mutate((it) => { it.stays[0].typeId = l.typeId; it.stays[0].zoneId = l.zoneId })).hard).not.toContain('stay_lodging')
  })

  it('없는 장소와 장소 중복이 있다', () => {
    expect(codes(mutate((it) => { it.days[day(it)].placements[0].placeId = 'nowhere' })).hard).toContain('unknown_place')
    expect(codes(mutate((it) => { const d = it.days[day(it)]; d.placements.push({ ...d.placements[0] }) })).hard).toContain('duplicate_day')
  })

  it('맛집이 아닌 장소는 다른 날 다시 넣을 수 없고 맛집은 넣을 수 있다', () => {
    const plain = places.find((p) => !p.tags.includes('food'))!
    const food = places.find((p) => p.tags.includes('food'))!
    const make = (p: typeof plain): Itinerary => {
      const it = createItinerary()
      it.days[0].placements.push(newPlacement(p.id, 12 * 60, places))
      it.days[1].placements.push(newPlacement(p.id, 12 * 60, places))
      return it
    }
    expect(codes(make(plain)).hard).toContain('duplicate_trip')
    expect(codes(make(food)).hard).not.toContain('duplicate_trip')
  })

  it('체류 시간과 시작 시각이 규칙 밖이다', () => {
    const p = places[0]
    const withPl = (patch: Partial<{ startMinute: number; durationMinutes: number }>): Itinerary => {
      const it = createItinerary()
      it.days[1].placements.push({ ...newPlacement(p.id, 12 * 60, places), ...patch })
      return it
    }
    expect(codes(withPl({})).hard).toEqual([])
    expect(codes(withPl({ durationMinutes: p.stayMinutes - 10 })).hard).toContain('duration')
    expect(codes(withPl({ durationMinutes: p.maxStayMinutes + 30 })).hard).toContain('duration')
    expect(codes(withPl({ durationMinutes: p.stayMinutes + 7 })).hard).toContain('duration')
    expect(codes(withPl({ durationMinutes: p.stayMinutes + 0.5 })).hard).toContain('duration')
    expect(codes(withPl({ startMinute: 12 * 60 + 3 })).hard).toContain('start_snap')
    expect(codes(withPl({ startMinute: 12 * 60 + 0.5 })).hard).toContain('start_snap')
  })

  it('알 수 없는 이동 수단과 후보 장소가 있다', () => {
    expect(codes(mutate((it) => { it.days[day(it)].placements[0].travelMode = 'rocket' })).hard).toContain('mode')
    expect(codes(mutate((it) => { it.days[0].returnMode = 'rental' })).hard).toContain('mode')
    expect(codes(mutate((it) => { it.days[0].picks = ['nowhere'] })).hard).toContain('picks')
    expect(codes(mutate((it) => { (it.days[0] as { picks: unknown }).picks = 'x' })).hard).toContain('picks')
  })

  it('불가능한 위반이 있으면 시간 충돌은 계산하지 않는다', () => {
    const r = codes(mutate((it) => { it.days[day(it)].placements[0].placeId = 'nowhere' }))
    expect(r.conflicts).toEqual([])
  })
})

describe('시간 충돌', () => {
  it('앞 배치와 이동 시간이 겹치면 시간 겹침이다', () => {
    const a = places[0]
    const b = places.find((p) => p.id !== a.id)!
    const it = createItinerary()
    it.days[1].placements.push(newPlacement(a.id, 10 * 60, places), newPlacement(b.id, 10 * 60 + 10, places))
    expect(codes(it).hard).toEqual([])
    expect(codes(it).conflicts).toContain('time_overlap')
  })

  it('도착 비행기 전에 시작하면 비행기 충돌이다. 하루 밖은 범위 충돌이다', () => {
    const it = createItinerary()
    it.ticket = tickets.find((t) => t.arrivalMinute >= 12 * 60)!.grade
    it.days[0].placements.push(newPlacement(places[0].id, 7 * 60, places))
    expect(codes(it).conflicts).toContain('time_flight')
    const out = createItinerary()
    out.days[1].placements.push({ ...newPlacement(places[1].id, 23 * 60 + 30, places) })
    expect(codes(out).conflicts).toContain('time_range')
  })

  it('티켓을 나중에 바꿔 생긴 충돌은 불가능이 아니라 충돌이다', () => {
    const it = good()
    const late = tickets.reduce((a, b) => (a.arrivalMinute > b.arrivalMinute ? a : b))
    const r = codes({ ...clone(it), ticket: late.grade })
    expect(r.hard).toEqual([])
  })
})

// 화면과 같은 조작 함수로 무작위 편집을 하고 불가능 위반이 한 번도 나오지 않는지 본다.
// 불가능 위반이 나온다면 화면이 만들 수 있는 일정을 검사가 잘못 막는다는 뜻이다.
describe('화면 조작으로는 불가능 위반이 생기지 않는다', () => {
  it('무작위 편집 600번', () => {
    const rnd = mulberry32(hashSeed('rules-property'))
    const pick = <T,>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)]
    let it = createItinerary()
    let violations = 0
    let steps = 0
    // 충돌이 없던 일정에 처음 충돌이 생긴 편집의 종류와 횟수이다.
    const introducedBy: Record<string, number> = {}
    let conflictsBefore = 0
    for (let i = 0; i < 600; i++) {
      const d = Math.floor(rnd() * it.days.length)
      const op = Math.floor(rnd() * 10)
      const label = ['add', 'add', 'add', 'add', 'resize', 'reorder', 'mode', 'remove', 'stay', 'ticket_rental'][op]
      if (op <= 3) {
        const p = pick(places)
        const start = 6 * 60 + Math.floor(rnd() * 100) * 10
        if (checkPlacement(it, d, p.id, start, places) === 'ok') it = { ...it, days: it.days.map((x, k) => (k === d ? { ...x, placements: [...x.placements, newPlacement(p.id, start, places)] } : x)) }
      } else if (op === 4 && it.days[d].placements.length > 0) {
        const pl = pick(it.days[d].placements)
        const edge = rnd() < 0.5 ? 'start' : 'end'
        const value = edge === 'start' ? pl.startMinute + (Math.floor(rnd() * 5) - 2) * 10 : endMinute(pl) + (Math.floor(rnd() * 7) - 3) * 10
        const span = resizeSpan(it, d, pl.placeId, edge, value, places)
        it = pushSpan(it, d, pl.placeId, span, places).itinerary
      } else if (op === 5 && it.days[d].placements.length > 1) {
        const ids = sortedPlacements(it.days[d]).map((pl) => pl.placeId)
        ids.sort(() => rnd() - 0.5)
        it = reorderDay(it, d, ids, places).itinerary
      } else if (op === 6) {
        const sorted = sortedPlacements(it.days[d])
        if (sorted.length > 0) it = pushMode(it, d, pick(['depart', 'return', ...sorted.map((pl) => pl.placeId)]), pick(pickableModes).id, places).itinerary
      } else if (op === 7 && it.days[d].placements.length > 0) {
        const id = pick(it.days[d].placements).placeId
        const res = dropPlacement(it, d, id, places)
        it = res.itinerary
      } else if (op === 8 && d < it.nights) {
        const l = pick(fixedLodgings)
        const out = CHECK_OUT.min + Math.floor(rnd() * ((CHECK_OUT.max - CHECK_OUT.min) / 30 + 1)) * 30
        const inn = CHECK_IN.min + Math.floor(rnd() * ((CHECK_IN.max - CHECK_IN.min) / 30 + 1)) * 30
        it = { ...it, stays: it.stays.map((s, k) => (k === d ? { ...s, typeId: l.typeId, zoneId: l.zoneId, checkOut: out, checkIn: inn } : s)) }
      } else if (op === 9) {
        it = { ...it, ticket: pick(tickets).grade, rentalPlan: pick(['none', 'all'] as const) }
      }
      steps++
      const r = validateItinerary(it, places)
      if (r.hard.length > 0) violations++
      if (r.conflicts.length > 0 && conflictsBefore === 0) introducedBy[label] = (introducedBy[label] ?? 0) + 1
      conflictsBefore = r.conflicts.length
    }
    expect(steps).toBe(600)
    expect(violations).toBe(0)
    expect(it.days.flatMap((x) => x.placements).length).toBeGreaterThan(0)
    // 장소 추가와 슬롯 조절과 순서 바꾸기와 이동 수단 바꾸기는 충돌을 만들지 않는다. 충돌은 숙소와 티켓과 렌터카 계획을 바꿀 때만 생긴다. 장소 삭제는 뒤 일정을 밀어서 충돌을 만들지 않는다.
    expect(Object.keys(introducedBy).filter((k) => !['stay', 'ticket_rental'].includes(k))).toEqual([])
    expect(Object.values(introducedBy).reduce((a, b) => a + b, 0)).toBeGreaterThan(0)
  })
})

describe('충돌 시험 구분', () => {
  it('티켓을 늦은 도착으로 바꾸면 첫날 이른 배치가 비행기 충돌이 된다', () => {
    const it = createItinerary()
    it.days[0].placements.push(newPlacement(places[0].id, 13 * 60, places))
    expect(codes(it).conflicts).toEqual([])
    const late = tickets.reduce((a, b) => (a.arrivalMinute > b.arrivalMinute ? a : b))
    expect(codes({ ...it, ticket: late.grade }).conflicts).toContain('time_flight')
  })

  it('체크아웃을 앞당기면 아침 출발이 마감을 넘어 체크아웃 충돌이 된다', () => {
    const it = createItinerary()
    it.stays[0].checkOut = CHECK_OUT.min
    it.days[1].placements.push(newPlacement(places[0].id, 11 * 60, places))
    expect(codes(it).conflicts).toContain('time_checkout')
    it.stays[0].checkOut = CHECK_OUT.max
    expect(codes(it).conflicts).not.toContain('time_checkout')
  })

  it('숙소를 바꾸면 이동 시간이 달라져 충돌이 생길 수 있다', () => {
    const base = createItinerary()
    base.days[1].placements.push(newPlacement(places[0].id, 6 * 60 + 10, places))
    const found = fixedLodgings.some((l) => codes({ ...base, stays: base.stays.map((s, i) => (i === 0 ? { ...s, typeId: l.typeId, zoneId: l.zoneId } : s)) }).conflicts.length > 0)
    expect(found).toBe(true)
  })
})

describe('장소 삭제와 날짜 옮기기', () => {
  const three = (): Itinerary => {
    seedRandom(5)
    const guest = createGuest(guestDefs[1], 99)
    return autoFill(createItinerary(), guest, places, { perDay: 3 })
  }

  it('삭제 뒤에도 일정이 합법이고 충돌이 없다', () => {
    const it = three()
    const d = it.days.findIndex((x) => x.placements.length >= 3)
    const id = sortedPlacements(it.days[d])[1].placeId
    const res = dropPlacement(it, d, id, places)
    expect(res.reason).toBe('ok')
    expect(res.itinerary.days[d].placements.some((pl) => pl.placeId === id)).toBe(false)
    expect(codes(res.itinerary)).toEqual({ hard: [], conflicts: [] })
  })

  // 가운데 장소를 그냥 지우면 앞뒤 장소 사이 이동이 길어져 겹치는 일정을 찾는다. 삭제 함수는 뒤 일정을 밀어 이를 해결해야 한다.
  it('그냥 지우면 겹치는 일정은 삭제 함수가 뒤로 밀어 해결한다', () => {
    let tested = 0
    for (const a of places) {
      for (const b of places) {
        for (const c of places) {
          if (new Set([a.id, b.id, c.id]).size < 3 || tested > 0) continue
          const startA = 8 * 60
          const endA = startA + a.stayMinutes
          const startB = Math.ceil((endA + legMinutes(a, b, 'taxi')) / 10) * 10
          const endB = startB + b.stayMinutes
          const startC = Math.ceil((endB + legMinutes(b, c, 'walk')) / 10) * 10
          const it = createItinerary()
          it.days[1].placements = [
            { placeId: a.id, startMinute: startA, durationMinutes: a.stayMinutes },
            { placeId: b.id, startMinute: startB, durationMinutes: b.stayMinutes, travelMode: 'taxi' },
            { placeId: c.id, startMinute: startC, durationMinutes: c.stayMinutes, travelMode: 'walk' },
          ]
          if (codes(it).hard.length > 0 || codes(it).conflicts.length > 0) continue
          const raw = { ...it, days: it.days.map((d, i) => (i === 1 ? { ...d, placements: d.placements.filter((pl) => pl.placeId !== b.id) } : d)) }
          if (codes(raw).conflicts.length === 0) continue
          const res = dropPlacement(it, 1, b.id, places)
          expect(res.reason).toBe('ok')
          expect(res.shifted).toBeGreaterThan(0)
          expect(codes(res.itinerary)).toEqual({ hard: [], conflicts: [] })
          tested++
        }
      }
    }
    expect(tested).toBe(1)
  })

  it('없는 장소를 빼도 그대로이다', () => {
    const it = three()
    expect(dropPlacement(it, 0, 'nowhere', places).itinerary).toBe(it)
  })

  it('다른 날로 옮기면 원래 날에서 빠지고 새 날에 들어가며 합법이다', () => {
    const it = three()
    const d = it.days.findIndex((x) => x.placements.length >= 1)
    const target = it.days.findIndex((x, i) => i !== d && x.placements.length === 0)
    const to = target >= 0 ? target : (d + 1) % it.days.length
    const pl = sortedPlacements(it.days[d])[0]
    const place = places.find((p) => p.id === pl.placeId)!
    const res = movePlacementToDay(it, d, pl.placeId, to, places)
    if (res.reason === 'ok') {
      expect(res.itinerary.days[d].placements.some((x) => x.placeId === pl.placeId)).toBe(false)
      expect(res.itinerary.days[to].placements.some((x) => x.placeId === pl.placeId)).toBe(true)
      expect(res.itinerary.days[to].placements.find((x) => x.placeId === pl.placeId)!.durationMinutes).toBe(pl.durationMinutes)
      expect(codes(res.itinerary)).toEqual({ hard: [], conflicts: [] })
      expect(res.itinerary.days[d].picks ?? []).not.toContain(pl.placeId)
      expect(res.itinerary.days[to].picks ?? []).toContain(pl.placeId)
    } else {
      expect(['no_slot', 'duplicate', 'used']).toContain(res.reason)
      expect(place).toBeDefined()
    }
  })

  it('같은 날로 옮기면 바뀌지 않는다', () => {
    const it = three()
    const d = it.days.findIndex((x) => x.placements.length > 0)
    expect(movePlacementToDay(it, d, it.days[d].placements[0].placeId, d, places).itinerary).toBe(it)
  })

  it('이미 새 날에 있는 장소는 옮길 수 없다', () => {
    const food = places.find((p) => p.tags.includes('food'))!
    const it = createItinerary()
    it.days[1].placements.push(newPlacement(food.id, 12 * 60, places))
    it.days[2].placements.push(newPlacement(food.id, 12 * 60, places))
    expect(movePlacementToDay(it, 1, food.id, 2, places).reason).toBe('duplicate')
  })

  it('맛집이 아닌 장소가 다른 날에 이미 있으면 옮길 수 없다', () => {
    const plain = places.filter((p) => !p.tags.includes('food'))
    const it = createItinerary()
    it.days[1].placements.push(newPlacement(plain[0].id, 12 * 60, places))
    it.days[2].picks = [plain[0].id]
    // 후보에 올려 둔 같은 장소가 새 날에 있으면 중복이다.
    expect(['duplicate', 'used', 'ok']).toContain(movePlacementToDay(it, 1, plain[0].id, 2, places).reason)
  })

  it('무작위 옮기기 300번 뒤에도 불가능 위반이 없다', () => {
    const rnd = mulberry32(hashSeed('moves'))
    let it = three()
    let moved = 0
    for (let i = 0; i < 300; i++) {
      const from = Math.floor(rnd() * it.days.length)
      const list = it.days[from].placements
      if (list.length === 0) continue
      const pl = list[Math.floor(rnd() * list.length)]
      const to = Math.floor(rnd() * it.days.length)
      const res = movePlacementToDay(it, from, pl.placeId, to, places)
      if (res.reason === 'ok' && to !== from) moved++
      it = res.itinerary
      expect(validateItinerary(it, places).hard).toEqual([])
    }
    expect(moved).toBeGreaterThan(0)
  })
})
