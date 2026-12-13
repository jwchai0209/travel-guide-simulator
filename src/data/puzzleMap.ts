import { places } from './places'
import { zoneAnchor, zoneCells } from './zones'
import type { Cell } from './types'

// 퍼즐 지도의 위치 계산. 장소는 지역 안의 조각을 데이터 순서대로 하나씩 차지하고, 숙소는 지역의 첫 조각에 놓인다.
// 이동 거리는 두 조각 사이에서 건너는 조각 수이다. 지역 사이가 멀수록 빈 조각이 더 끼어 건너는 수가 늘어난다.
const placeCells = new Map<string, Cell>()
const counts = new Map<string, number>()
for (const p of places) {
  const i = counts.get(p.zoneId) ?? 0
  counts.set(p.zoneId, i + 1)
  const cells = zoneCells(p.zoneId)
  placeCells.set(p.id, cells[i % cells.length])
}

interface HasPos {
  id: string
  zoneId: string
}

// 장소 id가 지도에 있으면 그 조각이고, 아니면(숙소) 지역의 첫 조각이다.
export const cellOf = (x: HasPos): Cell => placeCells.get(x.id) ?? zoneAnchor(x.zoneId)

export const pieceCount = (a: HasPos, b: HasPos): number => {
  const [c1, r1] = cellOf(a)
  const [c2, r2] = cellOf(b)
  return Math.abs(c1 - c2) + Math.abs(r1 - r2)
}

// 이동 경로. 먼저 가로로, 다음에 세로로 조각을 하나씩 건넌다. 시작과 끝 조각을 포함한다.
export function routeCells(a: HasPos, b: HasPos): Cell[] {
  const [c1, r1] = cellOf(a)
  const [c2, r2] = cellOf(b)
  const out: Cell[] = [[c1, r1]]
  let c = c1
  let r = r1
  while (c !== c2) {
    c += Math.sign(c2 - c)
    out.push([c, r])
  }
  while (r !== r2) {
    r += Math.sign(r2 - r)
    out.push([c, r])
  }
  return out
}
