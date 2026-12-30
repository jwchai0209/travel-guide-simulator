import { describe, expect, it } from 'vitest'
import { places } from '../data/places'
import { ACTION_KINDS } from '../data/eventActions'
import { visitActionOf } from '../data/placeActions'
import { createItinerary } from './itinerary'
import { highlightGame } from './highlight'
import { knifeGrade } from './knife'
import { MEAL_ROUNDS, makeMealRounds, mealPoints } from './mealGame'

describe('오늘의 정식', () => {
  it('문제마다 두 조건을 모두 맞는 한 상이 정확히 하나이고 같은 시드는 같은 문제이다', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const rounds = makeMealRounds(seed)
      expect(rounds).toHaveLength(MEAL_ROUNDS)
      expect(makeMealRounds(seed)).toEqual(rounds)
      for (const r of rounds) {
        const full = r.options.filter((d) => mealPoints(r, d.id) === 20)
        expect(full.map((d) => d.id)).toEqual([r.answer])
        expect(r.options).toHaveLength(3)
      }
    }
  })
  it('항구 해산물 식당거리가 하이라이트이면 오늘의 정식이다', () => {
    const base = createItinerary()
    const it = { ...base, days: base.days.map((d, i) => (i === 1 ? { ...d, placements: [{ placeId: 'seafood-street', startMinute: 12 * 60, durationMinutes: 60 }], highlight: 'seafood-street' } : d)) }
    expect(highlightGame(7, it, 1, places)?.kind).toBe('meal')
  })
})

describe('간식 자르기와 새 행동', () => {
  it('표시와 가까우면 좋음이고 멀면 나쁨이며 셋이면 두 표시를 각각 잘라야 한다', () => {
    expect(knifeGrade([51], [50])).toBe('good')
    expect(knifeGrade([58], [50])).toBe('ok')
    expect(knifeGrade([70], [50])).toBe('bad')
    expect(knifeGrade([34, 66], [100 / 3, 200 / 3])).toBe('good')
    expect(knifeGrade([34, 35], [100 / 3, 200 / 3])).toBe('bad')
  })
  it('새 행동 셋이 장소에 붙고 혼자 여행자에게는 간식 나누기가 나오지 않는다', () => {
    expect(ACTION_KINDS).toContain('saddle')
    expect(visitActionOf('coastal-bike-path', null)).toBe('saddle')
    expect(visitActionOf('salt-warehouse-gallery', null)).toBe('light')
    expect(visitActionOf('night-sea-promenade', null)).toBe('flashlight')
    expect(visitActionOf('old-town-cafe-street', null, 1)).not.toBe('snack')
    expect(visitActionOf('old-town-cafe-street', null, 3)).toBe('snack')
  })
})
