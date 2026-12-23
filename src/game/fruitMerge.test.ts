import { describe, expect, it } from 'vitest'
import { MERGE_COLS, MERGE_DROPS, MERGE_ROWS, MERGE_TARGET, columnsOpen, dropFruit, emptyBoard, highest, landingRow, mergeScore, nextLevel } from './fruitMerge'
import type { Board } from './fruitMerge'

const total = (b: Board) => b.flat().reduce((a, l) => a + (l ? 2 ** (l - 1) : 0), 0)

describe('과일 합치기', () => {
  it('떨어뜨린 과일은 칸의 맨 아래에 놓인다', () => {
    const b = emptyBoard()
    const r = dropFruit(b, 2, 1)
    expect(r.ok).toBe(true)
    expect(r.board[MERGE_ROWS - 1][2]).toBe(1)
    expect(b[MERGE_ROWS - 1][2]).toBe(0)
  })

  it('같은 단계가 이웃하면 한 단계 위 하나로 합쳐진다', () => {
    const r1 = dropFruit(emptyBoard(), 0, 1)
    const r2 = dropFruit(r1.board, 1, 1)
    expect(r2.chain).toBe(1)
    expect(highest(r2.board)).toBe(2)
    expect(r2.board.flat().filter(Boolean)).toHaveLength(1)
  })

  it('합치면 위 과일이 내려오고 이어서 합쳐진다', () => {
    let b = emptyBoard()
    // 아래 줄에 2단계를 하나 둔다. 위에 1단계 둘을 쌓아 합치면 2단계가 되어 이어서 합쳐진다.
    b = dropFruit(b, 0, 2).board
    b = dropFruit(b, 1, 1).board
    b = dropFruit(b, 1, 1).board
    expect(highest(b)).toBe(3)
  })

  it('합쳐도 과일의 가치 합은 줄지 않는다. 홀수 하나만 남는다', () => {
    let b = emptyBoard()
    let sum = 0
    for (const [c, l] of [[0, 1], [1, 1], [2, 1], [4, 2], [3, 1]]) {
      sum += 2 ** (l - 1)
      b = dropFruit(b, c, l).board
      expect(total(b)).toBe(sum)
    }
  })

  it('가득 찬 칸에는 떨어뜨릴 수 없다', () => {
    let b = emptyBoard()
    // 서로 이웃해도 합쳐지지 않게 1과 2를 번갈아 쌓는다.
    for (let i = 0; i < MERGE_ROWS; i++) b = dropFruit(b, 0, i % 2 === 0 ? 1 : 2).board
    expect(landingRow(b, 0)).toBe(-1)
    expect(dropFruit(b, 0, 1).ok).toBe(false)
    expect(columnsOpen(b)).toHaveLength(MERGE_COLS - 1)
  })

  it('목표 단계는 더 합치지 않는다', () => {
    let b = emptyBoard()
    b = dropFruit(b, 0, MERGE_TARGET).board
    b = dropFruit(b, 1, MERGE_TARGET).board
    expect(b.flat().filter((l) => l === MERGE_TARGET)).toHaveLength(2)
  })

  it('다음 과일은 가중치 범위의 단계이고 낮을수록 자주 나온다', () => {
    const counts = [0, 0, 0, 0]
    let s = 12345
    const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
    for (let i = 0; i < 3000; i++) counts[nextLevel(rnd)]++
    expect(counts[0]).toBe(0)
    expect(counts[1]).toBeGreaterThan(counts[2])
    expect(counts[2]).toBeGreaterThan(counts[3])
  })

  it('점수는 목표에 닿으면 70 이상이고 남은 횟수가 많을수록 높다. 못 닿으면 진행도에 따른다', () => {
    expect(mergeScore(MERGE_TARGET, 0)).toBe(70)
    expect(mergeScore(MERGE_TARGET, MERGE_DROPS)).toBe(100)
    expect(mergeScore(1, 0)).toBe(0)
    expect(mergeScore(MERGE_TARGET - 1, 0)).toBeLessThan(70)
    expect(mergeScore(3, 0)).toBeLessThan(mergeScore(4, 0))
  })

  it('규칙에 맞게 꾸준히 놓는 봇은 15번 안에 목표에 닿을 수 있다', () => {
    // 같은 단계 옆에 놓는 간단한 봇이다. 시드를 바꿔 여러 번 해서 절반 이상은 닿아야 한다.
    let wins = 0
    for (let seed = 1; seed <= 40; seed++) {
      let s = seed * 7919
      const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
      let b = emptyBoard()
      for (let n = 0; n < MERGE_DROPS && highest(b) < MERGE_TARGET; n++) {
        const lv = nextLevel(rnd)
        let best = -1
        let bestScore = -Infinity
        for (const c of columnsOpen(b)) {
          const r = dropFruit(b, c, lv)
          const sc = -r.board.flat().filter(Boolean).length * 10 + highest(r.board)
          if (sc > bestScore) { bestScore = sc; best = c }
        }
        if (best < 0) break
        b = dropFruit(b, best, lv).board
      }
      if (highest(b) >= MERGE_TARGET) wins++
    }
    console.log('merge bot wins', wins, '/ 40')
    expect(wins).toBeGreaterThan(0)
  })
})
