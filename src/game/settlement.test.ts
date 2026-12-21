import { afterEach, describe, expect, it, vi } from 'vitest'
import { cities } from '../data/cities'
import { createGuest, guestDefs } from '../data/guests'
import { places as allPlaces } from '../data/places'
import { seedRandom } from '../test/seed'
import { rollItinerary } from './events'
import { autoFill, budgetTotal, createItinerary, newPlacement } from './itinerary'
import { BASE_FEE_BUDGET_CAP, BASE_FEE_PER_NIGHT, GRADE_CUTS, GRADE_FEE_RATE, gradeOf, settle } from './settlement'

const city = cities[0]
const places = allPlaces.filter((p) => p.cityId === city.id)

afterEach(() => vi.restoreAllMocks())

describe('gradeOf', () => {
  it('등급 경계를 지킨다', () => {
    expect(gradeOf(100)).toBe('S')
    expect(gradeOf(85)).toBe('S')
    expect(gradeOf(84)).toBe('A')
    expect(gradeOf(70)).toBe('A')
    expect(gradeOf(69)).toBe('B')
    expect(gradeOf(55)).toBe('B')
    expect(gradeOf(54)).toBe('C')
    expect(gradeOf(40)).toBe('C')
    expect(gradeOf(39)).toBe('D')
    expect(gradeOf(25)).toBe('D')
    expect(gradeOf(24)).toBe('F')
    expect(gradeOf(-500)).toBe('F')
  })

  it('경계 표가 내림차순이고 모든 등급에 가이드비 배율이 있다', () => {
    const cuts = GRADE_CUTS.map(([, cut]) => cut)
    expect([...cuts].sort((a, b) => b - a)).toEqual(cuts)
    for (const [grade] of GRADE_CUTS) expect(GRADE_FEE_RATE[grade]).toBeGreaterThan(0)
  })

  it('높은 등급일수록 가이드비 배율이 크다', () => {
    const rates = GRADE_CUTS.map(([grade]) => GRADE_FEE_RATE[grade])
    expect([...rates].sort((a, b) => b - a)).toEqual(rates)
  })
})

describe('settle', () => {
  for (const def of guestDefs) {
    it(`${def.id} 손님의 정산이 규칙 안에 있다`, () => {
      seedRandom(7)
      const guest = createGuest(def, 99)
      const plan = autoFill(createItinerary(), guest, places)
      const rolled = rollItinerary(plan, guest, places)
      const s = settle(plan, guest, city, places, rolled)
      const budget = budgetTotal(guest)

      expect(Number.isFinite(s.score)).toBe(true)
      expect(s.grade).toBe(gradeOf(s.score))
      expect(s.days).toHaveLength(plan.days.length)
      for (const d of s.days) {
        expect(d.stamina).toBeGreaterThanOrEqual(0)
        expect(d.satisfaction).toBeGreaterThanOrEqual(0)
        expect(d.satisfaction).toBeLessThanOrEqual(100)
      }
      expect(s.baseFee).toBeLessThanOrEqual(BASE_FEE_PER_NIGHT * plan.nights)
      expect(s.baseFee).toBeLessThanOrEqual(Math.round(budget * BASE_FEE_BUDGET_CAP))
      expect(s.fee).toBeGreaterThanOrEqual(0)
      expect(s.fee % 10000).toBe(0)
      expect(s.fee).toBeLessThanOrEqual(Math.floor(budget / 2 / 10000) * 10000)
      expect(s.review.length).toBeGreaterThan(0)
    })
  }

  it('점수는 0 아래로 내려가지 않는다', () => {
    seedRandom(5)
    const guest = createGuest(guestDefs[0], 99)
    // 하루에 장소를 여덟 곳씩 빽빽하게 넣어 체력이 바닥나고 예산이 넘치는 극단 일정을 만든다.
    const plan = createItinerary()
    plan.days = plan.days.map((day) => ({
      ...day,
      placements: places.slice(0, 8).map((p, i) => ({ ...newPlacement(p.id, 4 * 60 + i * 150, places), durationMinutes: 150 })),
    }))
    const s = settle(plan, guest, city, places, {})
    expect(s.score).toBeGreaterThanOrEqual(0)
    expect(s.grade).toBe('F')
    expect(s.staminaPenalty).toBeGreaterThan(0)
  })

  it('같은 시드와 같은 일정은 같은 점수를 낸다', () => {
    const run = () => {
      seedRandom(42)
      const guest = createGuest(guestDefs[0], 99)
      const plan = autoFill(createItinerary(), guest, places)
      return settle(plan, guest, city, places, rollItinerary(plan, guest, places)).score
    }
    const first = run()
    vi.restoreAllMocks()
    expect(run()).toBe(first)
  })
})
