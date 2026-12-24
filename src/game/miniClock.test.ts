import { describe, expect, it } from 'vitest'
import { balance } from '../data/balance'
import { MINI_MAX_MS, newClock, remainingSecs, tickClock } from './miniClock'

describe('미니게임 전체 시계', () => {
  it('상한은 30초이다', () => {
    expect(MINI_MAX_MS).toBe(30000)
    expect(balance.minigames.maxSecs).toBe(30)
  })

  it('무입력이어도 상한 시각에 만료된다', () => {
    let c = newClock()
    for (let i = 0; i < 1999; i++) c = tickClock(c, 16, false)
    expect(c.expired).toBe(true)
    expect(c.activeMs).toBe(MINI_MAX_MS)
  })

  it('경계. 29.9초는 아직 아니고 정각에 만료된다', () => {
    let c = tickClock(newClock(), 29900, false)
    expect(c.expired).toBe(false)
    expect(remainingSecs(c)).toBeCloseTo(0.1, 5)
    c = tickClock(c, 100, false)
    expect(c.expired).toBe(true)
    expect(remainingSecs(c)).toBe(0)
  })

  it('느린 입력 간격으로도 시간은 정확히 쌓인다', () => {
    let c = newClock()
    for (let i = 0; i < 10; i++) c = tickClock(c, 1500, false)
    expect(c.activeMs).toBe(15000)
    expect(c.expired).toBe(false)
  })

  it('숨겨진 시간은 놀이 시간에 넣지 않는다', () => {
    let c = tickClock(newClock(), 10000, false)
    c = tickClock(c, 20000, true)
    expect(c.activeMs).toBe(10000)
    expect(c.hiddenMs).toBe(20000)
    expect(c.expired).toBe(false)
    expect(c.skipped).toBe(false)
  })

  it('숨김이 60초를 넘으면 건너뛰기로 본다', () => {
    let c = tickClock(newClock(), 5000, false)
    c = tickClock(c, 60000, true)
    expect(c.skipped).toBe(false)
    c = tickClock(c, 1, true)
    expect(c.skipped).toBe(true)
  })

  it('끝난 시계는 더 바뀌지 않는다', () => {
    const done = tickClock(newClock(), MINI_MAX_MS, false)
    expect(tickClock(done, 5000, false)).toBe(done)
    expect(tickClock(done, 5000, true)).toBe(done)
  })
})
