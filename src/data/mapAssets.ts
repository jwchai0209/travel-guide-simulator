// 미항 지도 그림 모음이다. 파일은 assets/map/mihang-v2 안에 있고 전체 지도와 4분할 조각과 아이콘이 있다.
// 좌표계는 mapRegions.json의 1000 곱하기 750이다. 전체 그림은 이 좌표에 그대로 겹치고 조각은 네 사분면에 겹친다.
import { regionOf } from './puzzleMap'
import type { Point } from './types'

const files = import.meta.glob('../../assets/map/mihang-v2/**/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const urls = new Map(Object.entries(files).map(([path, url]) => [path.slice(path.indexOf('mihang-v2/') + 'mihang-v2/'.length).replace(/\.png$/, ''), url]))

export type Quadrant = 'nw' | 'ne' | 'sw' | 'se'
export const QUADRANTS: Quadrant[] = ['nw', 'ne', 'sw', 'se']

const [FULL_W, FULL_H] = [1000, 750]
export const HALF_W = FULL_W / 2
export const HALF_H = FULL_H / 2

// 사분면이 차지하는 지도 좌표 영역이다. 가로 세로 순서는 x y w h이다.
export const quadrantRect = (q: Quadrant): [number, number, number, number] => [q[1] === 'e' ? HALF_W : 0, q[0] === 's' ? HALF_H : 0, HALF_W, HALF_H]

export const fullMapUrl = (): string => urls.get('full') ?? ''
export const quadrantMapUrl = (q: Quadrant): string => urls.get(q) ?? ''
// 아이콘과 같은 모양의 흰 마스크이다. 아이콘 뒤에 조금 크게 깔면 외곽선이 된다.
export const mapMaskUrl = (id: string): string | null => urls.get(`masks/${id}`) ?? null
export const mapIconUrl = (id: string): string | null => urls.get(`icons/${id}`) ?? null

// 중심점이 있는 사분면이다. 경계 위의 공항은 서쪽에 속한다.
export const quadrantOfPoint = ([x, y]: Point): Quadrant => `${y < HALF_H ? 'n' : 's'}${x < HALF_W ? 'w' : 'e'}` as Quadrant
export const quadrantOf = (id: string): Quadrant => {
  const pts = regionOf(id)
  return quadrantOfPoint([pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length])
}
