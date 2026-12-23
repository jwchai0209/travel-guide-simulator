import { describe, expect, it } from 'vitest'
import { cities } from '../data/cities'
import { createGuest, guestDefs } from '../data/guests'
import { places as allPlaces } from '../data/places'
import type { Tag } from '../data/types'
import { tagLabel } from '../data/tags'
import { seedRandom } from '../test/seed'
import { HINT_KEY, MAX_HINT_LINES, hintTagOf, missingHintTags } from './hints'
import { autoFill, createItinerary, missingRequired, newPlacement, requiredIds } from './itinerary'
import type { Itinerary } from './itinerary'
import { t } from '../strings'

const places = allPlaces.filter((p) => p.cityId === cities[0].id)
const TAGS: Tag[] = ['food', 'shopping', 'photo', 'nature', 'rest', 'history', 'family', 'experience']

// 필수 장소를 모두 넣은 일정이다. 시간은 맞지 않아도 힌트 계산에는 상관없다.
function withAll(guest: ReturnType<typeof createGuest>): Itinerary {
  const it = createItinerary()
  requiredIds(guest).forEach((id, i) => it.days[i % it.days.length].placements.push(newPlacement(id, 10 * 60, places)))
  return it
}

describe('빠진 장소의 분야 힌트', () => {
  it('모든 태그에 힌트 문구가 있고 손님 이름이 들어간다', () => {
    for (const tag of TAGS) {
      expect(HINT_KEY[tag]).toBeTruthy()
      const line = t(HINT_KEY[tag], { name: '가족' })
      expect(line).toContain('가족')
      expect(line).not.toContain('{')
    }
    expect(Object.keys(HINT_KEY).sort()).toEqual([...TAGS].sort())
  })

  it('빠진 곳이 없으면 힌트가 없다', () => {
    seedRandom(3)
    const g = createGuest(guestDefs[0], 99)
    expect(missingHintTags(withAll(g), g, places)).toEqual([])
  })

  it('힌트는 분야만 알리고 장소 이름을 담지 않는다', () => {
    seedRandom(4)
    const g = createGuest(guestDefs[1], 99)
    const tags = missingHintTags(createItinerary(), g, places)
    expect(tags.length).toBeGreaterThan(0)
    for (const tag of tags) {
      const line = t(HINT_KEY[tag], { name: g.name })
      for (const p of places) expect(line).not.toContain(p.name)
    }
  })

  it('힌트 줄 수는 상한을 넘지 않고 빠진 곳이 있는 분야만 나온다', () => {
    for (let seed = 1; seed <= 40; seed++) {
      seedRandom(seed)
      const g = createGuest(guestDefs[seed % guestDefs.length], 99)
      const it = autoFill(createItinerary(), g, places, { perDay: 1 })
      const tags = missingHintTags(it, g, places)
      expect(tags.length).toBeLessThanOrEqual(MAX_HINT_LINES)
      const missingTags = new Set(missingRequired(it, g).map((id) => hintTagOf(places.find((p) => p.id === id)!, g)))
      for (const tag of tags) expect(missingTags.has(tag)).toBe(true)
      if (missingRequired(it, g).length > 0) expect(tags.length).toBeGreaterThan(0)
    }
  })

  it('손님이 좋아하는 태그를 우선하고 늘 같은 순서이다', () => {
    seedRandom(5)
    const g = createGuest(guestDefs[0], 99)
    const a = missingHintTags(createItinerary(), g, places)
    const b = missingHintTags(createItinerary(), g, places)
    expect(a).toEqual(b)
    for (const id of requiredIds(g)) {
      const p = places.find((x) => x.id === id)!
      const tag = hintTagOf(p, g)
      expect(p.tags).toContain(tag)
      if (p.tags.some((x) => g.preferredTags.includes(x))) expect(g.preferredTags).toContain(tag)
    }
    expect(tagLabel(a[0] ?? 'food')).toBeTruthy()
  })
})
