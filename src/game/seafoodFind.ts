import { balance } from '../data/balance'
import coords from '../../assets/minigame-resources/seafood-find/coordinates.json'

export interface Seafood {
  name: string
  x: number
  y: number
  radius: number
}

export const SEAFOOD: Seafood[] = coords
export const FIND_COUNT = balance.seafood.count
export const FIND_SECS = balance.seafood.secs
export const FIND_WRONG_PENALTY = balance.seafood.wrongPenalty
export const FIND_HINT_AFTER = balance.seafood.hintAfter
export const FIND_PREVIEW_SECS = balance.seafood.previewSecs
export const FIND_HINT_SHOW_SECS = balance.seafood.hintShowSecs

// 12종 가운데 n개를 무작위로 고른다.
export function pickTargets(rnd: () => number = Math.random, n = FIND_COUNT): Seafood[] {
  const b = [...SEAFOOD]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b.slice(0, n)
}

// 진열 그림은 3열 4행 칸이고 칸마다 한 종이 있다. 그림 둘레에 테두리가 있어 칸 경계는 균등 분할이 아니다.
// 경계는 좌표 표의 칸 중심에서 구한다. 이웃한 중심의 가운데가 경계이고 바깥 경계는 안쪽 간격만큼 밖으로 잡는다.
export const FIND_COLS = 3
export const FIND_ROWS = 4
const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length
const colCenters = Array.from({ length: FIND_COLS }, (_c, c) => avg(SEAFOOD.filter((_s, i) => i % FIND_COLS === c).map((s) => s.x)))
const rowCenters = Array.from({ length: FIND_ROWS }, (_r, r) => avg(SEAFOOD.filter((_s, i) => Math.floor(i / FIND_COLS) === r).map((s) => s.y)))
function edgesOf(centers: number[]): number[] {
  const mid = centers.slice(1).map((c, i) => (centers[i] + c) / 2)
  const first = Math.max(0, centers[0] - (mid[0] - centers[0]))
  const last = Math.min(1, centers[centers.length - 1] + (centers[centers.length - 1] - mid[mid.length - 1]))
  return [first, ...mid, last]
}
export const COL_EDGES = edgesOf(colCenters)
export const ROW_EDGES = edgesOf(rowCenters)
const bin = (edges: number[], v: number): number => {
  for (let i = 1; i < edges.length - 1; i++) if (v < edges[i]) return i - 1
  return edges.length - 2
}
export const cellOf = (x: number, y: number): [number, number] => [bin(COL_EDGES, x), bin(ROW_EDGES, y)]
// 칸의 사각형이다. 그림 크기 기준 0에서 1이다.
export const cellRect = (col: number, row: number) => ({ x: COL_EDGES[col], y: ROW_EDGES[row], w: COL_EDGES[col + 1] - COL_EDGES[col], h: ROW_EDGES[row + 1] - ROW_EDGES[row] })

// 정답 표시 사각형이다. 판정 칸과 같은 사각형이고 왼쪽 위 기준 비율(0에서 1)이다.
export function foundRect(s: Seafood) {
  const [c, r] = cellOf(s.x, s.y)
  return cellRect(c, r)
}

// 누른 칸이 아직 못 찾은 대상의 칸이면 그 대상의 번호를 돌려준다. 없으면 -1이다.
export function hitIndex(targets: Seafood[], found: boolean[], px: number, py: number, width: number, height: number): number {
  if (width <= 0 || height <= 0) return -1
  const [cx, cy] = cellOf(px / width, py / height)
  return targets.findIndex((s, i) => {
    if (found[i]) return false
    const [tx, ty] = cellOf(s.x, s.y)
    return tx === cx && ty === cy
  })
}

// 점수(0에서 100). 찾은 개수가 일정 비율을 정하고 모두 찾으면 남은 시간이 나머지를 채운다.
export function findScore(found: number, total: number, leftSecs: number): number {
  if (total <= 0) return 0
  const share = balance.seafood.foundShare
  const base = (found / total) * share
  const time = found >= total ? (1 - share) * Math.min(1, Math.max(0, leftSecs / FIND_SECS)) : 0
  return Math.max(0, Math.min(100, Math.round((base + time) * 100)))
}
