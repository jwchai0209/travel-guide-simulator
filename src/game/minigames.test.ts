import { describe, expect, it } from 'vitest'
import { balance } from '../data/balance'
import { MINIGAMES, minigameOf, penalizedScore, staminaPenalty } from './minigames'
import { places } from '../data/places'

describe('체력 불이익 계수', () => {
  const max = 60
  const { fullRatio, lowRatio, lowFactor, veryLowFactor } = balance.minigames
  it('충분 비율 이상이면 계수가 1이다', () => {
    expect(staminaPenalty(max * fullRatio, max)).toBe(1)
    expect(staminaPenalty(max, max)).toBe(1)
  })
  it('낮음 비율 이상이고 충분 비율 아래이면 낮음 계수이다', () => {
    expect(staminaPenalty(max * lowRatio, max)).toBe(lowFactor)
    expect(staminaPenalty(max * fullRatio - 0.01, max)).toBe(lowFactor)
  })
  it('낮음 비율 아래이고 0보다 크면 아주 낮음 계수이다', () => {
    expect(staminaPenalty(max * lowRatio - 0.01, max)).toBe(veryLowFactor)
    expect(staminaPenalty(0.5, max)).toBe(veryLowFactor)
  })
  it('체력이 0 이하이면 점수를 얻지 못한다', () => {
    expect(staminaPenalty(0, max)).toBe(0)
    expect(staminaPenalty(-10, max)).toBe(0)
    expect(penalizedScore(100, 0, max)).toBe(0)
  })
  it('체력이 낮을수록 계수가 작거나 같다', () => {
    const f = [max, max * fullRatio, max * lowRatio, 1, 0].map((s) => staminaPenalty(s, max))
    for (let k = 1; k < f.length; k++) expect(f[k]).toBeLessThanOrEqual(f[k - 1])
  })
  it('점수에 계수를 곱해 반올림한다', () => {
    expect(penalizedScore(100, max * lowRatio, max)).toBe(Math.round(100 * lowFactor))
    expect(penalizedScore(80, max, max)).toBe(80)
  })
  it('값은 범위 안에 있다', () => {
    expect(fullRatio).toBeGreaterThan(lowRatio)
    expect(lowRatio).toBeGreaterThan(0)
    expect(lowFactor).toBeGreaterThan(veryLowFactor)
    expect(veryLowFactor).toBeGreaterThan(0)
    expect(lowFactor).toBeLessThanOrEqual(1)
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
    expect([count('pick'), count('shutter'), count('swipe'), count('find'), count('merge'), count('card'), count('menu'), count('sequence'), count('puzzle'), count('run')]).toEqual([0, 7, 0, 1, 1, 2, 2, 1, 3, 3])
  })
})

describe('미니게임 한 판 길이', () => {
  it('한 판은 목표 최대 시간 30초를 넘지 않는다', () => {
    for (const m of MINIGAMES) {
      const total = m.kind === 'find' ? m.secs + balance.seafood.previewSecs : ['pick', 'shutter', 'swipe'].includes(m.kind) ? m.secs * balance.minigames.attempts : m.secs
      expect(total, m.placeId).toBeLessThanOrEqual(balance.minigames.maxSecs)
    }
  })
})

describe('사진찍기 안내와 변형', () => {
  it('안내와 이름이 실제 변형과 맞는다', () => {
    for (const m of MINIGAMES.filter((x) => x.kind === 'shutter')) {
      expect(m.photo, m.placeId).toBeDefined()
      // 손님이라고 하는 놀이는 손님 초점뿐이다.
      if (m.rule.includes('손님')) expect(m.photo, m.placeId).toBe('guest')
      if (m.photo === 'guest') expect(m.rule, m.placeId).toContain('손님')
      if (m.photo === 'passing') expect(m.rule).toContain('기차 중심')
      if (m.photo === 'passerby') expect(m.rule).toContain('지나가는 사람')
    }
    const by = (id: string) => MINIGAMES.find((m) => m.placeId === id)!
    expect(by('lighthouse').rule).toContain('고양이')
    expect(by('lighthouse').name).toContain('고양이')
    expect(by('yacht-pier').rule).toContain('요트')
    expect(by('fishing-village-walk').rule).toContain('부표')
  })
})
