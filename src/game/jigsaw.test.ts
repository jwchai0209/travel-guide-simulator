import { describe, expect, it } from 'vitest'
import { balance } from '../data/balance'
import { PUZZLE_PIECES, PUZZLE_SECS, correctCount, isSolved, puzzleScore, shufflePerm, solvedPerm, swapPieces } from './jigsaw'

const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }

describe('조각 퍼즐', () => {
  it('열두 조각이고 풀린 배치는 모두 제자리이다', () => {
    expect(PUZZLE_PIECES).toBe(12)
    expect(isSolved(solvedPerm())).toBe(true)
    expect(correctCount(solvedPerm())).toBe(12)
  })

  it('섞은 배치는 모든 조각이 한 번씩 있고 풀린 채 시작하지 않으며 제자리 조각이 적다', () => {
    for (let s = 1; s <= 200; s++) {
      const p = shufflePerm(seeded(s))
      expect([...p].sort((a, b) => a - b)).toEqual(solvedPerm())
      expect(isSolved(p)).toBe(false)
      expect(correctCount(p)).toBeLessThanOrEqual(balance.puzzle.maxFixed)
    }
  })

  it('두 조각을 바꾸면 그 둘만 달라지고 같은 자리나 범위 밖은 그대로이다', () => {
    const p = [3, 1, 2, 0, 4, 5, 6, 7]
    expect(swapPieces(p, 0, 3)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(swapPieces(p, 2, 2)).toBe(p)
    expect(swapPieces(p, -1, 3)).toBe(p)
    expect(swapPieces(p, 0, 9)).toBe(p)
    expect(p).toEqual([3, 1, 2, 0, 4, 5, 6, 7])
  })

  it('점수는 제자리 조각 비율과 모두 맞췄을 때 남은 시간으로 정한다', () => {
    const share = balance.puzzle.foundShare
    expect(puzzleScore(0, 8, PUZZLE_SECS)).toBe(0)
    expect(puzzleScore(4, 8, PUZZLE_SECS)).toBe(puzzleScore(4, 8, 0))
    expect(puzzleScore(8, 8, 0)).toBe(Math.round(share * 100))
    expect(puzzleScore(8, 8, PUZZLE_SECS)).toBe(100)
  })

  it('한 판 길이가 30초 상한 이내이다', () => {
    expect(PUZZLE_SECS).toBeLessThanOrEqual(balance.minigames.maxSecs)
  })
})
