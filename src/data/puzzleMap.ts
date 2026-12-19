import raw from './mapRegions.json'
import iconPoints from './mapIcons.json'
import { places } from './places'
import { fixedLodgings } from './lodgings'
import { AIRPORT } from './zones'
import type { Point } from './types'

// 전체 맵 일러스트 지도의 위치 계산. 지역 경계는 mapRegions.json에 있고 일러스트 파일과 따로 바꿀 수 있다.
// 각 장소와 숙소와 공항은 일러스트 위의 다각형 지역 하나를 차지한다. 이동 거리는 두 지역 중심점 사이 거리를 한 조각 길이(unit)로 나눈 값이다.
interface MapData {
  viewBox: [number, number]
  unit: number
  regions: Record<string, [number, number][]>
}
const data = raw as unknown as MapData

for (const id of [...places.map((p) => p.id), ...fixedLodgings.map((l) => l.id), AIRPORT.id]) {
  if (!data.regions[id] || data.regions[id].length < 3) throw new Error(`mapRegions.json: ${id}의 지역 경계가 없음`)
}

export const MAP_SIZE = data.viewBox
export const regionOf = (id: string): Point[] => data.regions[id] as Point[]
export const regionPath = (id: string) => `M ${regionOf(id).map(([x, y]) => `${x} ${y}`).join(' L ')} Z`

// 지도 그림 위에 아이콘을 그리는 자리이다. 그림 속 건물 위치에 맞춰 눈으로 확인해 정했다.
// 이동 거리와 균형 계산은 아래 centerOf(지역 중심)를 그대로 쓰고, 화면에 그리는 일만 이 자리를 쓴다.
export const displayOf = (id: string): Point => {
  const p = (iconPoints as Record<string, number[]>)[id]
  return p ? [p[0], p[1]] : centerOf(id)
}

export const centerOf = (id: string): Point => {
  const pts = regionOf(id)
  return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length]
}

interface HasPos {
  id: string
}

// 건너는 조각 수. 최소 1이다.
export const pieceCount = (a: HasPos, b: HasPos): number => {
  const [ax, ay] = centerOf(a.id)
  const [bx, by] = centerOf(b.id)
  return Math.max(1, Math.round(Math.hypot(ax - bx, ay - by) / data.unit))
}

// 이동 경로는 두 중심점을 잇는 직선이다.
export const routePoints = (a: HasPos, b: HasPos): Point[] => [centerOf(a.id), centerOf(b.id)]
