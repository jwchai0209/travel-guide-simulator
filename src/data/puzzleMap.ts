import { places } from './places'
import { AIRPORT, zoneCells } from './zones'
import { fixedLodgings } from './lodgings'
import type { Cell } from './types'

// 퍼즐 지도의 위치 계산. 조각은 육각형이고 가로줄을 홀수 행마다 반 칸 밀어 놓은 배치이다.
// 장소는 지역의 앞 조각부터 데이터 순서대로 하나씩 차지하고, 숙소는 지역의 뒤 조각부터 차지한다. 공항은 고정 조각이다.
// 이동 거리는 두 조각 사이에서 건너는 조각 수이다. 지역 사이가 멀수록 빈 조각이 더 끼어 건너는 수가 늘어난다.
const fixedCells = new Map<string, Cell>()
const counts = new Map<string, number>()
for (const p of places) {
  const i = counts.get(p.zoneId) ?? 0
  counts.set(p.zoneId, i + 1)
  fixedCells.set(p.id, zoneCells(p.zoneId)[i])
}
const lodgingCount = new Map<string, number>()
for (const l of fixedLodgings) {
  const i = lodgingCount.get(l.zoneId) ?? 0
  lodgingCount.set(l.zoneId, i + 1)
  const cells = zoneCells(l.zoneId)
  const cell = cells[cells.length - 1 - i]
  if (!cell || cells.length - 1 - i < (counts.get(l.zoneId) ?? 0)) throw new Error(`지도 조각 부족: ${l.zoneId}에 장소와 숙소가 다 들어가지 않음`)
  fixedCells.set(l.id, cell)
}
fixedCells.set(AIRPORT.id, AIRPORT.cell)

interface HasPos {
  id: string
  zoneId: string
}

export const cellOf = (x: HasPos): Cell => fixedCells.get(x.id) ?? zoneCells(x.zoneId)[0]

// 행 번호가 홀수이면 반 칸 오른쪽으로 민 배치를 큐브 좌표로 바꾼다.
type Cube = [number, number, number]
const cube = ([c, r]: Cell): Cube => {
  const x = c - (r - (r & 1)) / 2
  return [x, -x - r, r]
}
export const hexDistance = (a: Cell, b: Cell): number => {
  const A = cube(a)
  const B = cube(b)
  return Math.max(Math.abs(A[0] - B[0]), Math.abs(A[1] - B[1]), Math.abs(A[2] - B[2]))
}
const fromCube = ([x, , z]: Cube): Cell => [x + (z - (z & 1)) / 2, z]

export const pieceCount = (a: HasPos, b: HasPos): number => hexDistance(cellOf(a), cellOf(b))

// 이동 경로. 두 조각 사이를 잇는 직선이 지나는 조각을 하나씩 건넌다. 시작과 끝 조각을 포함하고 길이는 건너는 수 더하기 1이다.
export function routeCells(a: HasPos, b: HasPos): Cell[] {
  const from = cellOf(a)
  const to = cellOf(b)
  const n = hexDistance(from, to)
  const A = cube(from)
  const B = cube(to)
  const out: Cell[] = []
  for (let i = 0; i <= n; i++) {
    const t = n === 0 ? 0 : i / n
    const f = [0, 1, 2].map((k) => A[k] + (B[k] - A[k]) * t + 1e-6 * (k + 1))
    const r = f.map(Math.round)
    const diff = f.map((v, k) => Math.abs(v - r[k]))
    const worst = diff.indexOf(Math.max(...diff))
    r[worst] = -r.reduce((s, v, k) => (k === worst ? s : s + v), 0)
    out.push(fromCube(r as Cube))
  }
  return out
}
