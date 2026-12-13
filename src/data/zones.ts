import raw from './zones.json'
import type { Area, Cell, Tone, Zone } from './types'

interface ZoneData {
  map: { cols: number; rows: number }
  airport: { id: string; name: string; cell: [number, number] }
  zones: Zone[]
}

function validate(d: ZoneData): ZoneData {
  const ids = new Set<string>()
  const used = new Set<string>([`${d.airport.cell[0]},${d.airport.cell[1]}`])
  for (const z of d.zones) {
    if (ids.has(z.id)) throw new Error(`zones.json: 중복 id ${z.id}`)
    ids.add(z.id)
    if (z.cells.length === 0) throw new Error(`zones.json: ${z.id}에 조각이 없음`)
    for (const [c, r] of z.cells) {
      if (!(c >= 0 && c < d.map.cols && r >= 0 && r < d.map.rows)) throw new Error(`zones.json: ${z.id}의 조각 ${c},${r}이 지도 밖`)
      if (used.has(`${c},${r}`)) throw new Error(`zones.json: 조각 ${c},${r}이 두 곳에 걸침`)
      used.add(`${c},${r}`)
    }
  }
  return d
}

const data = validate(raw as unknown as ZoneData)

export const zones = data.zones
export const MAP_COLS = data.map.cols
export const MAP_ROWS = data.map.rows
// 공항은 지도에 고정된 한 조각이다. 어느 지역에도 속하지 않는다.
export const AIRPORT = { id: data.airport.id, name: data.airport.name, zoneId: 'airport', cell: data.airport.cell as Cell }
export const zoneName = (id: string) => zones.find((z) => z.id === id)?.name ?? id
export const zoneTone = (id: string): Tone => zones.find((z) => z.id === id)?.tone ?? 'sea'
export const zoneArea = (id: string): Area => zones.find((z) => z.id === id)?.area ?? 'downtown'
export const zoneCells = (id: string): Cell[] => zones.find((z) => z.id === id)?.cells ?? []
export const zoneAt = (c: number, r: number): string | null => zones.find((z) => z.cells.some(([cc, rr]) => cc === c && rr === r))?.id ?? null
