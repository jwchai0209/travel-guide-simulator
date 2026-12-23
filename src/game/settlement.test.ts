import { afterEach, describe, expect, it, vi } from 'vitest'
import { cities } from '../data/cities'
import { createGuest, guestDefs } from '../data/guests'
import { places as allPlaces } from '../data/places'
import { seedRandom } from '../test/seed'
import { rollItinerary } from './events'
import { autoFill, budgetTotal, createItinerary, newPlacement } from './itinerary'
import { FEE_FIXED_RATE, FEE_PER_PERSON_FIXED, FEE_TIP_PER_PERSON, GRADE_CUTS, gradeOf, settle } from './settlement'
import { balance } from '../data/balance'

const city = cities[0]
const places = allPlaces.filter((p) => p.cityId === city.id)

afterEach(() => vi.restoreAllMocks())

describe('gradeOf', () => {
  it('등급 경계를 지킨다', () => {
    // 경계는 balance.json 의 gradeCuts 이다. 경계 값 바로 위와 아래에서 등급이 바뀐다.
    const cuts = GRADE_CUTS.filter(([, c]) => Number.isFinite(c))
    for (const [grade, cut] of cuts) {
      expect(gradeOf(cut)).toBe(grade)
      expect(gradeOf(cut - 1)).not.toBe(grade)
    }
    expect(gradeOf(100)).toBe('S')
    expect(gradeOf(99)).toBe('A')
    expect(gradeOf(0)).toBe('F')
  })

  it('경계 표가 내림차순이고 모든 등급에 가이드비 표가 있다', () => {
    const cuts = GRADE_CUTS.map(([, cut]) => cut)
    expect([...cuts].sort((a, b) => b - a)).toEqual(cuts)
    for (const [grade] of GRADE_CUTS) {
      expect(FEE_FIXED_RATE[grade]).toBeGreaterThan(0)
      expect(FEE_TIP_PER_PERSON[grade]).toBeGreaterThanOrEqual(0)
    }
  })

  it('높은 등급일수록 한 명당 가이드비가 크거나 같다', () => {
    const per = GRADE_CUTS.map(([grade]) => FEE_PER_PERSON_FIXED * FEE_FIXED_RATE[grade] + FEE_TIP_PER_PERSON[grade])
    expect([...per].sort((a, b) => b - a)).toEqual(per)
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
      expect(s.baseFee).toBe(Math.round(guest.partySize * FEE_PER_PERSON_FIXED * FEE_FIXED_RATE[s.grade]))
      expect(s.tipFee).toBe(guest.partySize * FEE_TIP_PER_PERSON[s.grade])
      expect(s.fee).toBeGreaterThanOrEqual(0)
      expect(s.fee % balance.settlement.feeRoundUnit).toBe(0)
      expect(s.fee).toBeLessThanOrEqual(Math.floor(budget / 2 / balance.settlement.feeRoundUnit) * balance.settlement.feeRoundUnit)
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
