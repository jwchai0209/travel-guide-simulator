import { describe, expect, it } from 'vitest'
import { places } from './places'
import { visitActionOf } from './placeActions'

describe('장소 행동 배정', () => {
  it('모든 장소에 행동이 있고 우산은 쓰지 않으며 바로 앞 행동과 겹치지 않는다', () => {
    for (const p of places) {
      const first = visitActionOf(p.id, null)
      expect(first, p.id).not.toBeNull()
      expect(first).not.toBe('umbrella')
      const second = visitActionOf(p.id, first)
      expect(second, p.id).not.toBe('umbrella')
    }
    expect(visitActionOf('fish-market', 'price')).toBe('queue')
    expect(visitActionOf('wave-beach-promenade', null)).toBe('lost')
  })
})
