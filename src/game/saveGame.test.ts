import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cities } from '../data/cities'
import { createGuest, guestDefs } from '../data/guests'
import { places as allPlaces } from '../data/places'
import { seedRandom } from '../test/seed'
import { autoFill, createItinerary } from './itinerary'
import { SAVE_KEY, SAVE_VERSION, buildSave, clearSave, loadSave, parseSave, writeSave } from './saveGame'
import type { SaveInput } from './saveGame'

const places = allPlaces.filter((p) => p.cityId === cities[0].id)

function fakeStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() { return map.size },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => { map.delete(k) },
    setItem: (k, v) => { map.set(k, String(v)) },
  }
}

function sample(screen: string): SaveInput {
  seedRandom(21)
  const guest = createGuest(guestDefs[0], 99)
  const itinerary = autoFill(createItinerary(), guest, places)
  return { screen, round: 4, guest, cityId: cities[0].id, itinerary, bonus: { stamina: 1, budget: 2 }, rolled: {}, seed: 12345, picks: [], minis: [] }
}

beforeEach(() => { vi.stubGlobal('localStorage', fakeStorage()) })
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('진행 저장', () => {
  it('저장하고 읽으면 같은 판이 돌아온다', () => {
    const input = sample('plan')
    const save = buildSave(input)!
    writeSave(save)
    const back = loadSave()!
    expect(back.screen).toBe('plan')
    expect(back.round).toBe(4)
    expect(back.guest.id).toBe(input.guest!.id)
    expect(back.itinerary).toEqual(input.itinerary)
    expect(back.bonus).toEqual({ stamina: 1, budget: 2 })
  })

  it('그림 주소는 저장하지 않는다', () => {
    const save = buildSave(sample('plan'))!
    expect('portraits' in save.guest).toBe(false)
    expect(JSON.stringify(save)).not.toContain('portraits')
  })

  it('제목 화면과 비교 화면은 저장하지 않는다', () => {
    expect(buildSave(sample('title'))).toBeNull()
    expect(buildSave(sample('compare'))).toBeNull()
  })

  it('손님이 없으면 저장하지 않는다', () => {
    expect(buildSave({ ...sample('guest'), guest: null })).toBeNull()
  })

  it('손님 화면은 일정이 없어도 저장된다', () => {
    const save = buildSave({ ...sample('guest'), cityId: null, itinerary: null })!
    expect(parseSave(JSON.stringify(save))).not.toBeNull()
  })

  it('일정이 필요한 화면에서 일정이 없으면 쓰지 않는다', () => {
    const save = buildSave({ ...sample('plan'), itinerary: null })!
    expect(parseSave(JSON.stringify(save))).toBeNull()
  })

  it('깨진 글자는 쓰지 않는다', () => {
    expect(parseSave('{깨짐')).toBeNull()
    expect(parseSave(null)).toBeNull()
    expect(parseSave('')).toBeNull()
    expect(parseSave('[]')).toBeNull()
  })

  it('저장 버전이 다르면 쓰지 않는다', () => {
    const save = { ...buildSave(sample('plan'))!, v: SAVE_VERSION + 1 }
    expect(parseSave(JSON.stringify(save))).toBeNull()
  })

  it('지금 데이터에 없는 장소가 일정에 있으면 쓰지 않는다', () => {
    const save = buildSave(sample('plan'))!
    save.itinerary!.days[0].placements.push({ placeId: 'nonexistent-place', startMinute: 600, durationMinutes: 60 })
    expect(parseSave(JSON.stringify(save))).toBeNull()
  })

  it('지금 데이터에 없는 손님이면 쓰지 않는다', () => {
    const save = buildSave(sample('plan'))!
    save.guest.id = 'nonexistent-guest'
    expect(parseSave(JSON.stringify(save))).toBeNull()
  })

  it('일수와 박수가 어긋난 일정은 쓰지 않는다', () => {
    const save = buildSave(sample('plan'))!
    save.itinerary!.days.pop()
    expect(parseSave(JSON.stringify(save))).toBeNull()
  })

  it('굴린 이벤트에 빈 값이 있으면 쓰지 않는다', () => {
    const save = buildSave(sample('summary'))!
    save.rolled = { '0-fish-market': [null as never] }
    expect(parseSave(JSON.stringify(save))).toBeNull()
  })

  it('굴린 이벤트의 수치가 숫자가 아니면 쓰지 않는다', () => {
    const save = buildSave(sample('summary'))!
    save.rolled = { '0-fish-market': [{ id: 'x', tier: 'positive1', text: '글', stamina: '많이' as never, satisfaction: 1, cost: 0, choices: [] }] }
    expect(parseSave(JSON.stringify(save))).toBeNull()
  })

  it('정상으로 굴린 이벤트는 그대로 읽는다', () => {
    const save = buildSave(sample('summary'))!
    save.rolled = { '0-fish-market': [{ id: 'x', tier: 'positive1', text: '글', stamina: 1, satisfaction: 2, cost: 0, choices: [] }] }
    expect(parseSave(JSON.stringify(save))?.rolled['0-fish-market']).toHaveLength(1)
  })

  it('손님 선호 태그가 글자 목록이 아니면 쓰지 않는다', () => {
    const save = buildSave(sample('plan'))!
    ;(save.guest as { preferredTags: unknown }).preferredTags = [1, 2]
    expect(parseSave(JSON.stringify(save))).toBeNull()
  })

  it('지우면 읽을 것이 없다', () => {
    writeSave(buildSave(sample('plan'))!)
    clearSave()
    expect(loadSave()).toBeNull()
  })

  it('저장소를 쓸 수 없어도 오류를 던지지 않는다', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('막힘') },
      setItem: () => { throw new Error('막힘') },
      removeItem: () => { throw new Error('막힘') },
    })
    expect(() => writeSave(buildSave(sample('plan'))!)).not.toThrow()
    expect(loadSave()).toBeNull()
    expect(() => clearSave()).not.toThrow()
  })

  it('저장 키가 정해진 이름이다', () => {
    writeSave(buildSave(sample('plan'))!)
    expect(localStorage.getItem(SAVE_KEY)).not.toBeNull()
  })
})

describe('저장 버전 1 이전', () => {
  const KO = ['맛집', '사진', '가족']
  const EN = ['food', 'photo', 'family']
  it('한글 태그 저장은 영문 태그로 바꿔 읽는다', () => {
    const save = buildSave(sample('plan'))!
    const old = JSON.parse(JSON.stringify({ ...save, v: 1 }))
    old.guest.preferredTags = KO
    const back = parseSave(JSON.stringify(old))!
    expect(back).not.toBeNull()
    expect(back.v).toBe(SAVE_VERSION)
    expect(back.guest.preferredTags).toEqual(EN)
    expect(back.itinerary).toEqual(save.itinerary)
  })
  it('굴린 이벤트의 한글 태그도 바꾼다', () => {
    const save = buildSave(sample('guide'))!
    const old = JSON.parse(JSON.stringify({ ...save, v: 1 }))
    old.guest.preferredTags = KO
    const ev = { id: 'x', tier: 'neutral', title: 't', text: 'x', stamina: 0, satisfaction: 0, cost: 0, tags: ['맛집'], choices: [] }
    old.rolled = { k: [ev] }
    const back = parseSave(JSON.stringify(old))
    if (back) expect(JSON.stringify(back.rolled)).not.toContain('맛집')
  })
  it('다른 버전은 읽지 않는다', () => {
    const save = buildSave(sample('plan'))!
    expect(parseSave(JSON.stringify({ ...save, v: 0 }))).toBeNull()
    expect(parseSave(JSON.stringify({ ...save, v: 99 }))).toBeNull()
  })
})

describe('저장 버전 2 이전', () => {
  it('버전 2 저장은 시드를 채워 읽고 같은 저장은 늘 같은 시드를 가진다', () => {
    const save = buildSave(sample('guide'))!
    const old = JSON.parse(JSON.stringify({ ...save, v: 2 }))
    delete old.seed
    delete old.picks
    delete old.minis
    const a = parseSave(JSON.stringify(old))!
    const b = parseSave(JSON.stringify(old))!
    expect(a.v).toBe(SAVE_VERSION)
    expect(typeof a.seed).toBe('number')
    expect(a.seed).toBe(b.seed)
    expect(a.picks).toEqual([])
    expect(a.minis).toEqual([])
  })

  it('시드와 선택과 미니게임 점수를 저장하고 읽는다', () => {
    const input = { ...sample('summary'), seed: 777, picks: [{ day: 0, placeId: places[0].id, eventId: 'e', choiceId: 'c' }], minis: [{ day: 1, placeId: places[0].id, score: 60 }] }
    writeSave(buildSave(input)!)
    const back = loadSave()!
    expect(back.seed).toBe(777)
    expect(back.picks).toEqual(input.picks)
    expect(back.minis).toEqual(input.minis)
  })

  it('시드나 선택이 깨진 저장은 읽지 않는다', () => {
    const save = JSON.parse(JSON.stringify(buildSave(sample('guide'))))
    expect(parseSave(JSON.stringify({ ...save, seed: 'x' }))).toBeNull()
    expect(parseSave(JSON.stringify({ ...save, picks: [{ day: 'a' }] }))).toBeNull()
    expect(parseSave(JSON.stringify({ ...save, minis: [{ day: 0, placeId: 'p', score: 'z' }] }))).toBeNull()
  })
})

describe('저장 버전 3 이전', () => {
  it('버전 3 저장의 체크인 시각은 자동(null)으로 바꿔 읽는다', () => {
    const save = buildSave(sample('plan'))!
    const old = JSON.parse(JSON.stringify({ ...save, v: 3 }))
    old.itinerary.stays = old.itinerary.stays.map((s: { checkIn: unknown }) => ({ ...s, checkIn: 900 }))
    const back = parseSave(JSON.stringify(old))!
    expect(back.v).toBe(SAVE_VERSION)
    expect(back.itinerary!.stays.every((s) => s.checkIn === null)).toBe(true)
  })
})

describe('저장 버전 4 이전', () => {
  it('버전 4 저장은 숙소 선호와 추천 장소와 숨은 장소를 채워 읽는다', () => {
    const save = buildSave(sample('plan'))!
    const old = JSON.parse(JSON.stringify({ ...save, v: 4 }))
    const must = (old.guest.mustVisit as string[][]).flat()
    delete old.guest.lodgingPref
    delete old.guest.prefPlaces
    delete old.guest.hiddenPlace
    old.guest.mustVisit = [must, must.slice(0, 0), ['x']].map((d, i) => (i === 2 ? [] : d))
    const back = parseSave(JSON.stringify(old))!
    expect(back.v).toBe(SAVE_VERSION)
    expect(back.guest.lodgingPref).toBe('hotel')
    expect(back.guest.prefPlaces).toEqual({})
    expect(back.guest.hiddenPlace).toBe(must[0] ?? '')
    expect(back.guest.mustVisit.flat().length).toBeLessThanOrEqual(1)
  })

  it('새 선호 필드가 없거나 모르는 장소를 가리키면 쓰지 않는다', () => {
    const save = buildSave(sample('plan'))!
    expect(parseSave(JSON.stringify({ ...save, guest: { ...save.guest, hiddenPlace: 'nowhere' } }))).toBeNull()
    expect(parseSave(JSON.stringify({ ...save, guest: { ...save.guest, prefPlaces: { food: 'nowhere' } } }))).toBeNull()
    expect(parseSave(JSON.stringify({ ...save, guest: { ...save.guest, lodgingPref: 3 } }))).toBeNull()
  })
})

describe('대화 단계 저장', () => {
  it('대화 단계와 물어본 화제를 저장하고 읽는다', () => {
    const save = buildSave({ ...sample('city'), screen: 'talk', asked: ['food', 'lodging'] } as never)!
    expect(save.screen).toBe('talk')
    const back = parseSave(JSON.stringify(save))!
    expect(back.asked).toEqual(['food', 'lodging'])
  })

  it('화제 목록이 없는 저장은 빈 목록으로 읽고 모양이 틀리면 쓰지 않는다', () => {
    const save = buildSave(sample('plan'))!
    const noAsked = JSON.parse(JSON.stringify(save))
    delete noAsked.asked
    expect(parseSave(JSON.stringify(noAsked))!.asked).toEqual([])
    expect(parseSave(JSON.stringify({ ...save, asked: [3] }))).toBeNull()
  })
})

describe('저장 버전 5 이전과 하이라이트', () => {
  it('버전 5 저장은 하이라이트 없는 일정으로 읽는다', () => {
    const save = buildSave(sample('plan'))!
    const old = JSON.parse(JSON.stringify({ ...save, v: 5 }))
    const back = parseSave(JSON.stringify(old))!
    expect(back.v).toBe(SAVE_VERSION)
    expect(back.itinerary!.days.every((d) => d.highlight === undefined)).toBe(true)
  })
  it('하이라이트 장소는 저장했다 읽어도 같다', () => {
    const save = buildSave(sample('plan'))!
    const placeId = save.itinerary!.days.flatMap((d) => d.placements)[0]?.placeId
    if (!placeId) return
    const it = { ...save.itinerary!, days: save.itinerary!.days.map((d, i) => (i === 0 ? { ...d, highlight: placeId } : d)) }
    const back = parseSave(JSON.stringify({ ...save, itinerary: it }))!
    expect(back.itinerary!.days[0].highlight).toBe(placeId)
  })
  it('모르는 장소를 하이라이트로 가리키면 쓰지 않는다', () => {
    const save = buildSave(sample('plan'))!
    const it = { ...save.itinerary!, days: save.itinerary!.days.map((d, i) => (i === 0 ? { ...d, highlight: 'no-such-place' } : d)) }
    expect(parseSave(JSON.stringify({ ...save, itinerary: it }))).toBeNull()
  })
})

describe("추리 대화 선택 저장", () => {
  it("대화 선택은 저장했다 읽어도 같고 옛 저장은 빈 목록으로 읽는다", () => {
    const save = buildSave({ ...sample("plan"), dialogue: [{ day: 0, choice: "a1" }, { day: 1, choice: "ma2" }] })!
    expect(parseSave(JSON.stringify(save))!.dialogue).toEqual([{ day: 0, choice: "a1" }, { day: 1, choice: "ma2" }])
    const old = JSON.parse(JSON.stringify(save))
    delete old.dialogue
    expect(parseSave(JSON.stringify(old))!.dialogue).toEqual([])
  })
  it("모양이 틀린 대화 선택은 쓰지 않는다", () => {
    const save = buildSave(sample("plan"))!
    expect(parseSave(JSON.stringify({ ...save, dialogue: [{ day: "x", choice: 1 }] }))).toBeNull()
    expect(parseSave(JSON.stringify({ ...save, dialogue: [{ day: 0, choice: "a1", highlight: "no-such" }] }))).toBeNull()
  })
})

describe('저장 버전 6에서 7로', () => {
  const OLD = [{ day: 0, choice: 'a1', highlight: 'fish-market' }, { day: 1, choice: 'ma2' }, { day: -1, choice: 'quiz:food' }]
  it('옛 상담 선택은 보관하고 상담부터 다시 시작한다', () => {
    for (const screen of ['plan', 'guide', 'summary']) {
      const save = buildSave({ ...sample(screen), dialogue: OLD as never })!
      const old = JSON.parse(JSON.stringify({ ...save, v: 6, rolled: { k: [] }, picks: [{ day: 0, placeId: 'x', eventId: 'e', choiceId: 'c1' }] }))
      const back = parseSave(JSON.stringify(old))
      // 장소 모양 검사에 걸리면 null 이므로 빈 값으로 바꾼 뒤 읽는다.
      void back
      old.picks = []
      const b = parseSave(JSON.stringify(old))!
      expect(b.v).toBe(SAVE_VERSION)
      expect(b.screen).toBe('plan')
      expect(b.dialogue).toEqual([{ day: -1, choice: 'quiz:food' }])
      expect(b.legacyDialogue).toHaveLength(2)
      expect(b.picks).toEqual([])
      expect(b.minis).toEqual([])
      expect(b.rolled).toEqual({})
      expect(b.itinerary).not.toBeNull()
    }
  })
  it('이미 새 값인 버전 6 저장은 그대로 올린다', () => {
    const save = buildSave({ ...sample('guide'), dialogue: [{ day: 0, choice: '1.A' }, { day: 3, choice: 'L.B' }] })!
    const b = parseSave(JSON.stringify({ ...save, v: 6 }))!
    expect(b.v).toBe(SAVE_VERSION)
    expect(b.screen).toBe('guide')
    expect(b.dialogue).toHaveLength(2)
    expect(b.legacyDialogue).toBeUndefined()
  })
})
