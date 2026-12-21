import { describe, expect, it } from 'vitest'
import { VARIANTS, castFor, scenes } from './scenes'
import facing from './spriteFacing.json'
import layout from './layout.json'
import { SPRITE_UNIT, TITLE_SHEETS, frameCount, loopRange, needsFlip, spriteScale } from './sprites'

describe('스프라이트 규칙', () => {
  it('걷기는 8칸이고 나머지 인물 동작은 4칸이다', () => {
    expect(frameCount('walk')).toBe(8)
    for (const a of ['talk', 'joy', 'disappointment'] as const) expect(frameCount(a)).toBe(4)
  })

  it('걷기는 옆모습 5칸만 반복한다', () => {
    expect(loopRange('walk')).toEqual([3, 7])
    expect(loopRange('talk')).toEqual([0, 3])
  })

  it('오른쪽을 보는 시트는 왼쪽으로 갈 때만 반전한다', () => {
    expect(needsFlip('vehicle-bus', false)).toBe(false)
    expect(needsFlip('vehicle-bus', true)).toBe(true)
  })

  it('왼쪽을 보는 시트는 오른쪽으로 갈 때만 반전한다', () => {
    expect(needsFlip('couple-m-01', false)).toBe(true)
    expect(needsFlip('couple-m-01', true)).toBe(false)
  })

  it('배율은 어린이가 가장 작고 아빠가 가장 크다', () => {
    expect(spriteScale('family-kid-01')).toBeLessThan(spriteScale('family-mom-01'))
    expect(spriteScale('family-mom-01')).toBeLessThan(spriteScale('family-dad-01'))
  })
})

describe('협동 장면 데이터', () => {
  it('역할마다 변형 번호가 붙은 시트 이름을 만든다', () => {
    for (const s of scenes) {
      const cast = castFor(s, '02')
      for (const m of s.members) expect(cast[m.role]).toBe(`${m.base}-02`)
    }
  })

  it('무작위 변형은 허용된 번호만 쓴다', () => {
    for (const s of scenes) {
      const cast = castFor(s, 'random')
      for (const m of s.members) expect(VARIANTS.some((v) => cast[m.role] === `${m.base}-${v}`)).toBe(true)
    }
  })

  it('구성원이 장면 폭 안에 있고 박자가 0에서 1 사이이다', () => {
    for (const s of scenes) {
      for (const m of s.members) {
        expect(m.x).toBeGreaterThanOrEqual(0)
        expect(m.x).toBeLessThanOrEqual(s.width)
        expect(m.phase).toBeGreaterThanOrEqual(0)
        expect(m.phase).toBeLessThanOrEqual(1)
      }
    }
  })
})

describe('배치 표', () => {
  it('방향표의 값은 허용된 방향이다', () => {
    const allowed = ['e', 'w', 'se', 'sw', 's', 'front']
    expect(Object.keys(facing).length).toBeGreaterThan(0)
    for (const [sheet, dir] of Object.entries(facing)) expect(allowed, sheet).toContain(dir)
  })

  it('배율 규칙이 시트 이름으로 배율을 정한다', () => {
    expect(spriteScale('family-kid-01')).toBe(0.4)
    expect(spriteScale('couple-lean-01')).toBe(1.1)
    expect(spriteScale('solo-f-02')).toBe(0.8)
    expect(spriteScale('solo-m-01')).toBe(1.2)
    expect(spriteScale('couple-m-03')).toBe(1.1)
    expect(spriteScale('family-dad-01')).toBe(layout.sprite.defaultScale)
    expect(spriteScale('npc-merchant-02')).toBe(layout.sprite.defaultScale)
  })

  it('기준 크기와 제목 화면 시트는 표에서 온다', () => {
    expect(SPRITE_UNIT).toBe(layout.sprite.unit)
    expect(TITLE_SHEETS).toEqual(layout.sprite.titleSheets)
  })

  it('발바닥 줄은 칸 안의 값이다', () => {
    for (const row of Object.values(layout.sprite.feetRow)) {
      expect(row).toBeGreaterThan(64)
      expect(row).toBeLessThanOrEqual(128)
    }
  })
})
