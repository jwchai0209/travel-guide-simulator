import raw from './zones.json'
import type { Area, Tone, Zone } from './types'

interface ZoneData {
  airport: { id: string; name: string }
  zones: Zone[]
}

function validate(d: ZoneData): ZoneData {
  const ids = new Set<string>()
  for (const z of d.zones) {
    if (ids.has(z.id)) throw new Error(`zones.json: 중복 id ${z.id}`)
    ids.add(z.id)
  }
  return d
}

const data = validate(raw as unknown as ZoneData)

export const zones = data.zones
// 공항은 지도에 고정된 한 곳이다. 어느 지역에도 속하지 않는다. 위치는 mapRegions.json에 있다.
export const AIRPORT = { id: data.airport.id, name: data.airport.name, zoneId: 'airport' }
export const zoneName = (id: string) => zones.find((z) => z.id === id)?.name ?? id
export const zoneTone = (id: string): Tone => zones.find((z) => z.id === id)?.tone ?? 'sea'
export const zoneArea = (id: string): Area => zones.find((z) => z.id === id)?.area ?? 'downtown'
