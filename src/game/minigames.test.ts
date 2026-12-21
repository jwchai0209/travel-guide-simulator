import { describe, expect, it } from 'vitest'
import { balance } from '../data/balance'
import { MINIGAMES, minigameCanStart, minigameOf, penalizedScore, staminaPenalty } from './minigames'
import { PHOTO_MAX_PER_RUN } from './photo'
import { places } from '../data/places'

describe('미니게임 횟수 상한', () => {
  it('상한 횟수 미만이면 체력과 관계없이 시작할 수 있다', () => {
    expect(minigameCanStart(0)).toBe(true)
    expect(minigameCanStart(PHOTO_MAX_PER_RUN - 1)).toBe(true)
  })
  it('상한 횟수를 했으면 시작할 수 없다', () => {
    expect(minigameCanStart(PHOTO_MAX_PER_RUN)).toBe(false)
  })
})

describe('체력 불이익 계수', () => {
  const max = 60
  const { fullRatio, minFactor } = balance.minigames
  it('충분 비율 이상이면 계수가 1이다', () => {
    expect(staminaPenalty(max * fullRatio, max)).toBe(1)
    expect(staminaPenalty(max, max)).toBe(1)
  })
  it('체력이 0이면 최소 계수이다', () => {
    expect(staminaPenalty(0, max)).toBeCloseTo(minFactor)
    expect(staminaPenalty(-10, max)).toBeCloseTo(minFactor)
  })
  it('사이에서는 체력이 낮을수록 계수가 작다', () => {
    const a = staminaPenalty(max * fullRatio * 0.75, max)
    const b = staminaPenalty(max * fullRatio * 0.25, max)
    expect(a).toBeLessThan(1)
    expect(b).toBeLessThan(a)
    expect(b).toBeGreaterThan(minFactor)
  })
  it('점수에 계수를 곱해 반올림하고 점수는 0 아래로 내려가지 않는다', () => {
    expect(penalizedScore(100, 0, max)).toBe(Math.round(100 * minFactor))
    expect(penalizedScore(0, 0, max)).toBe(0)
    expect(penalizedScore(80, max, max)).toBe(80)
  })
  it('값은 범위 안에 있다', () => {
    expect(fullRatio).toBeGreaterThan(0)
    expect(fullRatio).toBeLessThanOrEqual(1)
    expect(minFactor).toBeGreaterThan(0)
    expect(minFactor).toBeLessThanOrEqual(1)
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
