import { balance } from '../data/balance'

// 조각 퍼즐. 그림을 4열 2행 여덟 조각으로 자르고 섞는다. 두 조각을 차례로 눌러 자리를 바꿔 그림을 맞춘다. 순수 계산이다.
const B = balance.puzzle
export const PUZZLE_COLS = B.cols
export const PUZZLE_ROWS = B.rows
export const PUZZLE_PIECES = B.cols * B.rows
export const PUZZLE_SECS = B.secs

// 자리 번호(0에서 7)마다 그 자리에 놓인 조각 번호이다. 조각 번호는 제자리 번호와 같다. 풀린 상태는 [0, 1, 2, ...]이다.
export type Perm = number[]

export const solvedPerm = (n = PUZZLE_PIECES): Perm => Array.from({ length: n }, (_x, i) => i)

export const correctCount = (p: Perm): number => p.filter((piece, at) => piece === at).length
export const isSolved = (p: Perm): boolean => correctCount(p) === p.length

// 섞는다. 제자리에 있는 조각이 maxFixed개 이하가 되도록 한다. 이미 맞춰진 채 시작하지 않는다.
export function shufflePerm(rnd: () => number = Math.random, n = PUZZLE_PIECES, maxFixed = B.maxFixed): Perm {
  let p = solvedPerm(n)
  for (let guard = 0; guard < 200; guard++) {
    p = solvedPerm(n)
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1))
      ;[p[i], p[j]] = [p[j], p[i]]
    }
    if (correctCount(p) <= maxFixed) return p
  }
  // 드물게 조건을 못 맞추면 한 칸씩 밀어 모두 어긋나게 한다.
  return p.map((_x, i) => (i + 1) % n)
}

// 두 자리의 조각을 바꾼 새 배치를 돌려준다.
export function swapPieces(p: Perm, a: number, b: number): Perm {
  if (a === b || a < 0 || b < 0 || a >= p.length || b >= p.length) return p
  const q = [...p]
  ;[q[a], q[b]] = [q[b], q[a]]
  return q
}

// 점수(0에서 100). 제자리 조각 비율이 일정 몫을 정하고 모두 맞추면 남은 시간이 나머지를 채운다.
export function puzzleScore(correct: number, total: number, leftSecs: number, secs = PUZZLE_SECS): number {
  if (total <= 0) return 0
  const share = B.foundShare
  const time = correct >= total ? (1 - share) * Math.min(1, Math.max(0, leftSecs / secs)) : 0
  return Math.max(0, Math.min(100, Math.round(((correct / total) * share + time) * 100)))
}
