import raw from './zones.json'
import type { Tone, Zone } from './types'

interface ZoneData {
  zones: Zone[]
  distanceKm: Record<string, Record<string, number>>
}

function validate(d: ZoneData): ZoneData {
  const ids = new Set<string>()
  for (const z of d.zones) {
    if (ids.has(z.id)) throw new Error(`zones.json: 중복 id ${z.id}`)
    ids.add(z.id)
  }
  for (const a of d.zones) {
    for (const b of d.zones) {
      const v = d.distanceKm[a.id]?.[b.id]
      if (!(v > 0)) throw new Error(`zones.json: ${a.id}와 ${b.id}의 거리가 없거나 0 이하`)
      if (v !== d.distanceKm[b.id]?.[a.id]) throw new Error(`zones.json: ${a.id}와 ${b.id}의 거리가 서로 다름`)
    }
  }
  return d
}

const data = validate(raw as ZoneData)

export const zones = data.zones
export const zoneName = (id: string) => zones.find((z) => z.id === id)?.name ?? id
export const zoneTone = (id: string): Tone => zones.find((z) => z.id === id)?.tone ?? 'sea'
export const distanceKm = (a: string, b: string) => data.distanceKm[a][b]
