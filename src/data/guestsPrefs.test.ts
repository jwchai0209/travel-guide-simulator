import { describe, expect, it } from 'vitest'
import { streamRng } from '../game/rng'
import { createGuest, guestDefs } from './guests'
import { lodgingTypes } from './lodgings'
import { places } from './places'

// 손님의 선호 구조 시험. 장소 선호 셋과 숙소 선호 하나와 선호별 추천 장소와 숨은 장소 하나이다.
const lodgingIds = lodgingTypes.map((l) => l.id)

describe('손님 선호 구조', () => {
  it('모든 손님 유형은 장소 선호가 정확히 셋이다', () => {
    for (const d of guestDefs) expect(d.fixedTags.length + d.pickCount, d.id).toBe(3)
  })

  it('손님마다 선호 셋과 선호별 서로 다른 추천 장소와 숨은 장소 하나와 숙소 선호 하나를 가진다', () => {
    for (const d of guestDefs) {
      for (let seed = 1; seed <= 60; seed++) {
        const g = createGuest(d, 5, streamRng(seed, 'guest'))
        expect(g.preferredTags, d.id).toHaveLength(3)
        expect(new Set(g.preferredTags).size).toBe(3)
        // 추천 장소는 선호 태그마다 한 곳이고 그 태그를 가진 서로 다른 장소이다.
        expect(Object.keys(g.prefPlaces).sort()).toEqual([...g.preferredTags].sort())
        const ids = Object.values(g.prefPlaces)
        expect(new Set(ids).size).toBe(ids.length)
        for (const [tag, id] of Object.entries(g.prefPlaces)) expect(places.find((p) => p.id === id)?.tags, `${d.id} ${tag}`).toContain(tag)
        // 숨은 장소는 추천 장소와 겹치지 않고 낮에 갈 수 있다. 필수 장소는 이것 하나뿐이다.
        expect(ids).not.toContain(g.hiddenPlace)
        const hp = places.find((p) => p.id === g.hiddenPlace)!
        expect(hp.bestStartHour).toBeLessThanOrEqual(11)
        expect(hp.bestEndHour).toBeGreaterThanOrEqual(16)
        expect(g.mustVisit.flat()).toEqual([g.hiddenPlace])
        expect(lodgingIds).toContain(g.lodgingPref)
      }
    }
  })

  it('같은 시드는 같은 선호를 낸다', () => {
    // 그림 배정은 난수를 따로 쓰므로 선호 필드만 비교한다.
    const pick = (g: ReturnType<typeof createGuest>) => ({ t: g.preferredTags, l: g.lodgingPref, p: g.prefPlaces, h: g.hiddenPlace, m: g.mustVisit, b: g.budgetLevel, s: g.stamina })
    for (const d of guestDefs) expect(pick(createGuest(d, 5, streamRng(7, 'guest')))).toEqual(pick(createGuest(d, 5, streamRng(7, 'guest'))))
  })

  it('숙소 선호는 손님 유형의 가중치를 따른다', () => {
    const count = (id: string, kind: string) => Array.from({ length: 400 }, (_x, i) => createGuest(guestDefs.find((d) => d.id === id)!, 5, streamRng(i + 1, 'guest')).lodgingPref).filter((v) => v === kind).length
    expect(count('solo-m', 'guesthouse')).toBeGreaterThan(count('solo-m', 'resort'))
    expect(count('couple', 'resort')).toBeGreaterThan(count('couple', 'pension'))
  })
})
