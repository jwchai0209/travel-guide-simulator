import { afterEach, describe, expect, it, vi } from 'vitest'
import { cities } from '../data/cities'
import { createGuest, guestDefs } from '../data/guests'
import { places as allPlaces } from '../data/places'
import { seedRandom } from '../test/seed'
import { legMinutes } from './travel'
import { DAY_BANDS, partRange } from '../data/dayParts'
import {
  DAY_END, DAY_START, arrivalStamina, sortedPlacements, staminaTimeline, SLOT_MINUTES, SNAP_MINUTES, TRIP_NIGHTS, autoFill, budgetTotal, createItinerary, dayBounds, endMinute,
  AUTO_TRANSIT_MAX_MINUTES, AUTO_WALK_MAX_MINUTES, autoMode, checkPlacement, missingRequired, newPlacement, nextBandSlot, requiredIds, slotCount, snap,
} from './itinerary'

const places = allPlaces.filter((p) => p.cityId === cities[0].id)

afterEach(() => vi.restoreAllMocks())

describe('시간 계산', () => {
  it('시간은 10분 단위로 맞춘다', () => {
    expect(SNAP_MINUTES).toBe(10)
    expect(snap(14)).toBe(10)
    expect(snap(15)).toBe(20)
    expect(snap(600)).toBe(600)
  })

  it('칸 수는 올림으로 센다', () => {
    expect(slotCount(1)).toBe(1)
    expect(slotCount(SLOT_MINUTES)).toBe(1)
    expect(slotCount(SLOT_MINUTES + 1)).toBe(2)
  })

  it('끝나는 시각은 시작과 길이의 합이다', () => {
    const pl = newPlacement(places[0].id, 600, places)
    expect(endMinute(pl)).toBe(pl.startMinute + pl.durationMinutes)
    expect(pl.durationMinutes).toBeGreaterThan(0)
  })
})

describe('일정 뼈대', () => {
  it('3박 4일이고 날마다 하루 범위가 올바르다', () => {
    const it = createItinerary()
    expect(it.nights).toBe(TRIP_NIGHTS)
    expect(it.days).toHaveLength(TRIP_NIGHTS + 1)
    for (let d = 0; d < it.days.length; d++) {
      const b = dayBounds(it, d)
      expect(b.from).toBeGreaterThanOrEqual(DAY_START)
      expect(b.to).toBeLessThanOrEqual(DAY_END)
      expect(b.from).toBeLessThan(b.to)
    }
  })

  it('처음에는 장소가 하나도 없다', () => {
    const it = createItinerary()
    expect(it.days.every((d) => d.placements.length === 0)).toBe(true)
  })
})

describe('손님과 일정', () => {
  for (const def of guestDefs) {
    it(`${def.id} 손님은 예산과 필수 장소가 있다`, () => {
      seedRandom(3)
      const guest = createGuest(def, 99)
      expect(budgetTotal(guest)).toBeGreaterThan(0)
      expect(guest.stamina).toBeGreaterThan(0)
      const required = requiredIds(guest)
      expect(required.length).toBeGreaterThan(0)
      for (const id of required) expect(places.some((p) => p.id === id)).toBe(true)
    })
  }

  it('자동 완성은 일정에 장소를 넣고 시간이 겹치지 않는다', () => {
    seedRandom(11)
    const guest = createGuest(guestDefs[0], 99)
    const plan = autoFill(createItinerary(), guest, places)
    const total = plan.days.reduce((n, d) => n + d.placements.length, 0)
    expect(total).toBeGreaterThan(0)
    for (const day of plan.days) {
      const sorted = [...day.placements].sort((a, b) => a.startMinute - b.startMinute)
      for (let i = 1; i < sorted.length; i++) expect(endMinute(sorted[i - 1])).toBeLessThanOrEqual(sorted[i].startMinute)
    }
  })

  it('빈 일정은 필수 장소를 모두 빠뜨린 것으로 본다', () => {
    seedRandom(5)
    const guest = createGuest(guestDefs[0], 99)
    expect([...missingRequired(createItinerary(), guest)].sort()).toEqual([...requiredIds(guest)].sort())
  })
})

describe('장소 도착 시 체력', () => {
  it('첫 장소는 시작 체력에서 이동 소모만큼 줄고 뒤 장소일수록 낮다', () => {
    seedRandom(5)
    const guest = createGuest(guestDefs[0], 99)
    const plan = autoFill(createItinerary(), guest, places)
    const timeline = staminaTimeline(plan, guest, places)
    // 장소가 둘 이상인 날을 고른다.
    const day = plan.days.findIndex((d) => d.placements.length > 1)
    expect(day).toBeGreaterThanOrEqual(0)
    const sorted = sortedPlacements(plan.days[day])
    const first = arrivalStamina(plan, guest, places, day, sorted[0].placeId) as number
    const last = arrivalStamina(plan, guest, places, day, sorted[sorted.length - 1].placeId) as number
    expect(first).toBeLessThanOrEqual(timeline[day].start)
    expect(last).toBeLessThan(first)
    expect(last).toBeGreaterThanOrEqual(timeline[day].end - timeline[day].outside - 1e-6)
  })
  it('없는 장소는 null이다', () => {
    const guest = createGuest(guestDefs[0], 99)
    expect(arrivalStamina(createItinerary(), guest, places, 0, 'none')).toBeNull()
  })
})

describe('구간 단위 자동 배치', () => {
  it('방문이 시작 구간을 넘어가면 다음 구간의 시작에 놓는다', () => {
    const base = createItinerary()
    // 장소를 하나 놓고 그 뒤에 다음 장소를 구간 단위로 놓는다. 어느 장소든 결과 시각의 구간 끝을 넘지 않는다.
    let it = base
    const order = places.filter((p) => p.bestStartHour <= 11 && p.stayMinutes >= 50).slice(0, 4)
    for (const p of order) {
      const s = nextBandSlot(it, 1, p, places)
      if (s === null) continue
      const band = DAY_BANDS.find((b) => s >= b.from * 60 && s < b.to * 60)
      if (band) expect(s + p.stayMinutes).toBeLessThanOrEqual(band.to * 60 + 1e-9)
      it = { ...it, days: it.days.map((d, i) => (i === 1 ? { ...d, placements: [...d.placements, newPlacement(p.id, s, places)] } : d)) }
    }
    expect(it.days[1].placements.length).toBeGreaterThan(1)
  })
  it('구간 안에 들어가지 못하는 마지막 자리는 기존 자리로 대신한다', () => {
    const p = places[0]
    expect(nextBandSlot(createItinerary(), 1, p, places)).not.toBeNull()
  })
})

describe('자동 배치 이동수단', () => {
  it('가까우면 도보이고 멀면 대중교통이나 택시이다', () => {
    const near = places.find((p) => p.id === 'fish-market')!
    const far = places.find((p) => p.id === 'lighthouse')!
    // 자기 자신과의 거리는 최소 시간이라 도보이다.
    expect(autoMode(near, near)).toBe('walk')
    const modes = places.flatMap((a) => places.map((b) => ({ a, b, m: autoMode(a, b) })))
    expect(modes.some((x) => x.m === 'transit')).toBe(true)
    expect(modes.some((x) => x.m === 'walk')).toBe(true)
    expect(['walk', 'transit', 'taxi']).toContain(autoMode(near, far))
  })

  it('도보 30분 이내는 도보, 90분 이내는 대중교통, 그 위는 택시이고 고른 수단은 도보보다 느리지 않다', () => {
    const seen = new Set<string>()
    for (const a of places) for (const b of places) {
      const m = autoMode(a, b)
      const walk = legMinutes(a, b, 'walk')
      seen.add(m)
      expect(m).toBe(walk <= AUTO_WALK_MAX_MINUTES ? 'walk' : walk <= AUTO_TRANSIT_MAX_MINUTES ? 'transit' : 'taxi')
      expect(legMinutes(a, b, m)).toBeLessThanOrEqual(walk)
    }
    expect(AUTO_WALK_MAX_MINUTES).toBe(30)
    expect(AUTO_TRANSIT_MAX_MINUTES).toBe(90)
    expect(seen.has('walk')).toBe(true)
    expect(seen.has('transit')).toBe(true)
  })
})

describe('추천 시간대 자동 배치', () => {
  it('추천 구간 안에서 시작할 자리가 있으면 항상 그 안에 놓는다', () => {
    const it0 = createItinerary()
    for (const p of places) {
      const s = nextBandSlot(it0, 1, p, places)
      if (s === null) continue
      const r = partRange(p.bestStartHour, p.bestEndHour)
      if (s >= r.from && s < r.to) continue
      // 추천 구간 밖에 놓였다면 그 안에서 시작할 수 있는 자리가 정말 없어야 한다.
      let possible = false
      for (let m = r.from; m < r.to; m += SNAP_MINUTES) if (checkPlacement(it0, 1, p.id, m, places) === 'ok') possible = true
      expect(possible, p.id).toBe(false)
    }
  })

  it('이른 아침에 열지 않는 장소를 연달아 넣어도 추천 시작 시각 전에 놓지 않는다', () => {
    const gallery = places.find((p) => p.id === 'salt-warehouse-gallery')!
    const s = nextBandSlot(createItinerary(), 1, gallery, places)
    expect(s).not.toBeNull()
    expect(s!).toBeGreaterThanOrEqual(gallery.bestStartHour * 60)
  })
})

describe('이벤트 체력 변화의 날짜별 계산', () => {
  it('전날 이벤트 손실은 밤 휴식으로 회복되어 다음 날로 쌓이지 않는다', async () => {
    const { staminaWithEvents, staminaTimeline } = await import('./itinerary')
    const g = createGuest(guestDefs[0])
    const it0 = createItinerary()
    const base = staminaTimeline(it0, g, places)
    const withLoss = staminaWithEvents(it0, g, places, [-5, 0, 0, 0])
    // 첫날 끝은 5만큼 낮다. 밤 회복이 충분하면 둘째 날 시작은 기본과 같다.
    expect(withLoss[0].end).toBeCloseTo(base[0].end - 5)
    expect(withLoss[1].start).toBeCloseTo(base[1].start)
    expect(withLoss[1].end).toBeCloseTo(base[1].end)
    // 이벤트가 없으면 기본 계산과 같다.
    const none = staminaWithEvents(it0, g, places, [0, 0, 0, 0])
    expect(none.map((s) => s.end)).toEqual(base.map((s) => s.end))
  })
})
