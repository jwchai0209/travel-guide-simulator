import { afterEach, describe, expect, it, vi } from 'vitest'
import { cities } from './cities'
import { createGuest, guestDefs } from './guests'
import { KIND_NAME, kindOf, tierName } from './events'
import { AREA_LABEL } from './lodgings'
import { places as allPlaces } from './places'
import { dayWarningList, dayWarnings, createItinerary } from '../game/itinerary'
import { seedRandom } from '../test/seed'

const places = allPlaces.filter((p) => p.cityId === cities[0].id)

afterEach(() => vi.restoreAllMocks())

describe('이벤트 이름', () => {
  it('종류 이름은 문구 표에서 온다', () => {
    expect(KIND_NAME.positive).toBe('긍정')
    expect(KIND_NAME.special).toBe('특별')
  })

  it('단계 이름을 만든다', () => {
    expect(tierName('positive2')).toBe('긍정 2단계')
    expect(tierName('negative1')).toBe('부정 1단계')
    expect(tierName('rare')).toBe('희소')
    expect(tierName('veryRare')).toBe('매우 희소')
  })

  it('희소 단계는 특별 종류이다', () => {
    expect(kindOf('rare')).toBe('special')
    expect(kindOf('neutral3')).toBe('neutral')
  })

  it('숙소 위치 이름은 문구 표에서 온다', () => {
    expect(AREA_LABEL.downtown).toBe('도심지')
    expect(AREA_LABEL.outskirts).toBe('외곽')
  })
})

describe('하루 경고', () => {
  it('마지막날에 숨은 장소가 빠져도 경고로 이름을 드러내지 않는다', () => {
    seedRandom(9)
    const guest = createGuest(guestDefs[0], 99)
    const it = createItinerary()
    const last = it.days.length - 1
    const list = dayWarningList(it, last, guest, places)
    expect(list.some((w) => w.kind === 'required')).toBe(false)
    const hidden = places.find((p) => p.id === guest.hiddenPlace)?.name ?? ''
    expect(list.every((w) => !w.text.includes(hidden))).toBe(true)
  })

  it('첫날에는 필수 장소 경고가 나오지 않는다', () => {
    seedRandom(9)
    const guest = createGuest(guestDefs[0], 99)
    expect(dayWarningList(createItinerary(), 0, guest, places).some((w) => w.kind === 'required')).toBe(false)
  })

  it('글자 목록은 종류 목록과 같은 순서의 문구이다', () => {
    seedRandom(9)
    const guest = createGuest(guestDefs[0], 99)
    const it = createItinerary()
    const last = it.days.length - 1
    expect(dayWarnings(it, last, guest, places)).toEqual(dayWarningList(it, last, guest, places).map((w) => w.text))
  })
})
