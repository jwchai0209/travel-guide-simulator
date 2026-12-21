import { describe, expect, it } from 'vitest'
import { balance } from '../data/balance'
import { MINIGAMES, minigameCanStart, minigameOf } from './minigames'
import { PHOTO_MAX_PER_RUN } from './photo'
import { places } from '../data/places'

describe('미니게임 발동 조건', () => {
  const max = 60
  const need = max * balance.minigames.minStaminaRatio

  it('체력이 최소 비율 이상이면 시작할 수 있다', () => {
    expect(minigameCanStart(need, max, 0)).toBe(true)
    expect(minigameCanStart(max, max, 0)).toBe(true)
  })

  it('체력이 최소 비율 미만이면 시작할 수 없다', () => {
    expect(minigameCanStart(need - 0.01, max, 0)).toBe(false)
    expect(minigameCanStart(0, max, 0)).toBe(false)
    expect(minigameCanStart(-5, max, 0)).toBe(false)
  })

  it('이미 상한 횟수를 했으면 시작할 수 없다', () => {
    expect(minigameCanStart(max, max, PHOTO_MAX_PER_RUN - 1)).toBe(true)
    expect(minigameCanStart(max, max, PHOTO_MAX_PER_RUN)).toBe(false)
  })

  it('최소 비율은 0과 1 사이이다', () => {
    expect(balance.minigames.minStaminaRatio).toBeGreaterThan(0)
    expect(balance.minigames.minStaminaRatio).toBeLessThan(1)
  })

  it('손님 체력이 클수록 필요한 체력도 크다', () => {
    expect(minigameCanStart(25, 50, 0)).toBe(true)
    expect(minigameCanStart(25, 110, 0)).toBe(false)
  })
})

describe('미니게임 등록', () => {
  it('장소 20곳 모두 미니게임이 있다', () => {
    const ids = places.map((p) => p.id)
    expect(MINIGAMES).toHaveLength(ids.length)
    for (const p of places) expect(minigameOf(p)).toBeDefined()
  })

  it('종류별 곳 수가 확정표와 같다', () => {
    const count = (k: string) => MINIGAMES.filter((m) => m.kind === k).length
    expect([count('pick'), count('shutter'), count('swipe'), count('find')]).toEqual([9, 7, 3, 1])
  })
})
