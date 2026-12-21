import { describe, expect, it } from 'vitest'
import { events } from './events'
import { guestDefs } from './guests'
import { places } from './places'
import { TAG_KEY, tagLabel } from './tags'

const known = Object.keys(TAG_KEY)

describe('태그', () => {
  it('식별자는 영문 소문자이다', () => {
    for (const tag of known) expect(tag).toMatch(/^[a-z]+$/)
  })

  it('표시 이름은 문구 표에서 온다', () => {
    expect(tagLabel('food')).toBe('맛집')
    expect(tagLabel('photo')).toBe('사진')
    expect(tagLabel('experience')).toBe('체험')
  })

  it('알 수 없는 값은 그대로 돌려준다', () => {
    expect(tagLabel('unknown-tag')).toBe('unknown-tag')
  })

  it('장소와 이벤트와 손님 데이터의 태그는 모두 알려진 식별자이다', () => {
    const used = new Set<string>()
    for (const p of places) p.tags.forEach((t) => used.add(t))
    for (const e of events) (e.tags ?? []).forEach((t) => used.add(t))
    for (const g of guestDefs) [...g.fixedTags, ...g.tagPool].forEach((t) => used.add(t))
    for (const tag of used) expect(known).toContain(tag)
  })

  it('데이터에 한글 태그가 남아 있지 않다', () => {
    const hangul = /[가-힣]/
    for (const p of places) for (const t of p.tags) expect(hangul.test(t)).toBe(false)
  })
})
