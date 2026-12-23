import { balance } from '../data/balance'

// 과일 합치기(칸형). 칸에 과일을 떨어뜨리고 같은 단계가 이웃하면 한 단계 위로 합쳐진다.
// 이 모듈은 순수 계산이다. 난수는 바깥에서 받는다.
export const MERGE_COLS = 5
export const MERGE_ROWS = 6
export const MERGE_DROPS = balance.fruitMerge.drops
export const MERGE_TARGET = balance.fruitMerge.target

// 칸 값은 과일 단계이다. 0은 빈 칸이다. 첫 줄이 맨 위이다.
export type Board = number[][]

export const emptyBoard = (): Board => Array.from({ length: MERGE_ROWS }, () => Array.from({ length: MERGE_COLS }, () => 0))

const clone = (b: Board): Board => b.map((r) => [...r])

// 칸에 떨어뜨렸을 때 놓이는 줄이다. 칸이 가득 차면 -1이다.
export function landingRow(b: Board, col: number): number {
  for (let r = MERGE_ROWS - 1; r >= 0; r--) if (b[r][col] === 0) return r
  return -1
}

export const columnsOpen = (b: Board): number[] => Array.from({ length: MERGE_COLS }, (_c, i) => i).filter((c) => landingRow(b, c) >= 0)

// 비어 있는 칸 위의 과일이 아래로 내려온다.
function gravity(b: Board): void {
  for (let c = 0; c < MERGE_COLS; c++) {
    const stack: number[] = []
    for (let r = MERGE_ROWS - 1; r >= 0; r--) if (b[r][c] !== 0) stack.push(b[r][c])
    for (let r = MERGE_ROWS - 1; r >= 0; r--) b[r][c] = stack[MERGE_ROWS - 1 - r] ?? 0
  }
}

// 이웃한 같은 단계의 덩이를 찾아 둘씩 합친다. 합친 과일은 덩이의 가장 아래 왼쪽 칸에 놓인다. 홀수 하나는 남는다.
// 목표 단계는 더 합치지 않는다. 하나라도 합쳤으면 true이다.
function mergeOnce(b: Board): boolean {
  const seen = b.map((r) => r.map(() => false))
  let any = false
  for (let r = 0; r < MERGE_ROWS; r++) {
    for (let c = 0; c < MERGE_COLS; c++) {
      const level = b[r][c]
      if (level === 0 || level >= MERGE_TARGET || seen[r][c]) continue
      const group: [number, number][] = []
      const todo: [number, number][] = [[r, c]]
      seen[r][c] = true
      while (todo.length) {
        const [y, x] = todo.pop() as [number, number]
        group.push([y, x])
        for (const [dy, dx] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ny = y + dy
          const nx = x + dx
          if (ny < 0 || ny >= MERGE_ROWS || nx < 0 || nx >= MERGE_COLS || seen[ny][nx] || b[ny][nx] !== level) continue
          seen[ny][nx] = true
          todo.push([ny, nx])
        }
      }
      if (group.length < 2) continue
      group.sort((p, q) => q[0] - p[0] || p[1] - q[1])
      for (let i = 0; i + 1 < group.length; i += 2) {
        b[group[i][0]][group[i][1]] = level + 1
        b[group[i + 1][0]][group[i + 1][1]] = 0
        any = true
      }
    }
  }
  return any
}

export const highest = (b: Board): number => b.reduce((m, row) => Math.max(m, ...row), 0)

export interface DropResult {
  board: Board
  ok: boolean
  // 이어서 합쳐진 횟수이다.
  chain: number
}

// 칸에 과일을 떨어뜨리고 더 합칠 것이 없을 때까지 합친다. 가득 찬 칸이면 ok가 false이다.
export function dropFruit(board: Board, col: number, level: number): DropResult {
  const row = landingRow(board, col)
  if (row < 0) return { board, ok: false, chain: 0 }
  const b = clone(board)
  b[row][col] = level
  let chain = 0
  while (mergeOnce(b)) {
    gravity(b)
    chain++
  }
  return { board: b, ok: true, chain }
}

// 다음에 나올 과일 단계이다. 낮은 단계일수록 자주 나온다.
export function nextLevel(rnd: () => number = Math.random): number {
  const w = balance.fruitMerge.weights
  const total = w.reduce((a, b) => a + b, 0)
  let x = rnd() * total
  for (let i = 0; i < w.length; i++) {
    x -= w[i]
    if (x < 0) return i + 1
  }
  return 1
}

// 점수(0에서 100). 목표에 닿으면 70에 남은 횟수 비율 30을 더한다. 닿지 못하면 가장 높은 단계의 진행도에 70을 곱한다.
export function mergeScore(top: number, dropsLeft: number): number {
  if (top >= MERGE_TARGET) return Math.min(100, Math.round(70 + 30 * (dropsLeft / MERGE_DROPS)))
  return Math.max(0, Math.round((Math.max(0, top - 1) / (MERGE_TARGET - 1)) * 70))
}
