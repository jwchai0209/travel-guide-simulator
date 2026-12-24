import { describe, expect, it } from 'vitest'
import { balance } from '../data/balance'
import { FIND_COUNT, FIND_PREVIEW_SECS, FIND_SECS, SEAFOOD, cellOf, cellRect, findScore, foundRect, hitIndex, pickTargets } from './seafoodFind'

describe('해산물 찾기', () => {
  it('대상은 서로 다른 5종이다', () => {
    const t = pickTargets()
    expect(t).toHaveLength(FIND_COUNT)
    expect(FIND_COUNT).toBe(5)
    expect(new Set(t.map((s) => s.name)).size).toBe(FIND_COUNT)
    expect(SEAFOOD.length).toBeGreaterThanOrEqual(FIND_COUNT)
  })

  it('대상이 있는 칸 어디를 눌러도 맞고 다른 칸은 틀린다. 순서는 상관없다', () => {
    const t = pickTargets(() => 0.3)
    const found = t.map(() => false)
    const last = t[FIND_COUNT - 1]
    const [cx, cy] = cellOf(last.x, last.y)
    // 칸의 네 모서리 근처도 맞는다.
    for (const [fx, fy] of [[0.05, 0.05], [0.95, 0.05], [0.05, 0.95], [0.95, 0.95]]) {
      const q = cellRect(cx, cy)
      expect(hitIndex(t, found, (q.x + q.w * fx) * 100, (q.y + q.h * fy) * 100, 100, 100)).toBe(FIND_COUNT - 1)
    }
    found[FIND_COUNT - 1] = true
    expect(hitIndex(t, found, last.x * 100, last.y * 100, 100, 100)).toBe(-1)
    expect(hitIndex(t, found, 0, 0, 0, 0)).toBe(-1)
  })

  it('모든 어종은 서로 다른 칸에 있다', () => {
    const cells = SEAFOOD.map((s) => cellOf(s.x, s.y).join(','))
    expect(new Set(cells).size).toBe(SEAFOOD.length)
  })

  it('칸 사각형은 겹치지 않고 어종 중심을 품는다', () => {
    for (const s of SEAFOOD) {
      const [c, r] = cellOf(s.x, s.y)
      const q = cellRect(c, r)
      expect(s.x).toBeGreaterThan(q.x)
      expect(s.x).toBeLessThan(q.x + q.w)
      expect(s.y).toBeGreaterThan(q.y)
      expect(s.y).toBeLessThan(q.y + q.h)
    }
  })

  it('정답 표시 사각형은 판정 칸과 같고 서로 겹치지 않으며 그림 안에 있다', () => {
    const seen: string[] = []
    for (const s of SEAFOOD) {
      const r = foundRect(s)
      const [c, row] = cellOf(s.x, s.y)
      expect(r).toEqual(cellRect(c, row))
      expect(r.x).toBeGreaterThanOrEqual(0)
      expect(r.y).toBeGreaterThanOrEqual(0)
      expect(r.x + r.w).toBeLessThanOrEqual(1 + 1e-9)
      expect(r.y + r.h).toBeLessThanOrEqual(1 + 1e-9)
      // 칸 안 어디를 눌러도 이 어종이 맞는다.
      for (const [fx, fy] of [[0.02, 0.02], [0.98, 0.98], [0.5, 0.5]]) expect(hitIndex([s], [false], (r.x + r.w * fx) * 100, (r.y + r.h * fy) * 100, 100, 100)).toBe(0)
      seen.push(`${c},${row}`)
    }
    expect(new Set(seen).size).toBe(SEAFOOD.length)
  })

  it('점수는 찾은 개수와 모두 찾았을 때 남은 시간으로 정한다', () => {
    const share = balance.seafood.foundShare
    expect(findScore(0, 5, FIND_SECS)).toBe(0)
    expect(findScore(2, 5, FIND_SECS)).toBe(Math.round((2 / 5) * share * 100))
    // 모두 찾지 못하면 남은 시간은 점수가 되지 않는다.
    expect(findScore(4, 5, FIND_SECS)).toBe(findScore(4, 5, 0))
    expect(findScore(5, 5, 0)).toBe(Math.round(share * 100))
    expect(findScore(5, 5, FIND_SECS)).toBe(100)
    expect(findScore(5, 5, FIND_SECS * 2)).toBe(100)
  })

  it('미리보기와 찾는 시간을 합쳐 한 판 최대 시간을 넘지 않는다', () => {
    expect(FIND_PREVIEW_SECS + FIND_SECS).toBeLessThanOrEqual(balance.minigames.maxSecs)
  })
})
