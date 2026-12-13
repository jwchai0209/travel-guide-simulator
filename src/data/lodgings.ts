import raw from './lodgings.json'
import { zoneArea, zoneName, zones } from './zones'
import type { Area, Lodging, LodgingType } from './types'

interface LodgingData {
  defaultLodgingId: string
  airportTransferMinutes: number
  departureLeadMinutes: number
  checkIn: { min: number; max: number; default: number }
  checkOut: { min: number; max: number; default: number }
  types: LodgingType[]
  lodgings: { typeId: string; zoneId: string }[]
}

function validate(d: LodgingData): LodgingData {
  const ids = new Set<string>()
  for (const l of d.types) {
    if (ids.has(l.id)) throw new Error(`lodgings.json: 중복 id ${l.id}`)
    ids.add(l.id)
    if (!(l.nightCost >= 0) || !(l.restPerHour > 0)) throw new Error(`lodgings.json: ${l.id}의 비용이나 회복량이 잘못됨`)
  }
  const seen = new Set<string>()
  for (const l of d.lodgings) {
    const t = d.types.find((x) => x.id === l.typeId)
    if (!t) throw new Error(`lodgings.json: 알 수 없는 숙소 종류 ${l.typeId}`)
    if (!zones.some((z) => z.id === l.zoneId)) throw new Error(`lodgings.json: 알 수 없는 지역 ${l.zoneId}`)
    if (zoneArea(l.zoneId) !== t.area) throw new Error(`lodgings.json: ${l.typeId}은 ${t.area}에만 둘 수 있음`)
    const id = `${l.typeId}@${l.zoneId}`
    if (seen.has(id)) throw new Error(`lodgings.json: 중복 숙소 ${id}`)
    seen.add(id)
  }
  if (!seen.has(d.defaultLodgingId)) throw new Error(`lodgings.json: 알 수 없는 기본 숙소 ${d.defaultLodgingId}`)
  if (!(d.airportTransferMinutes > 0) || !(d.departureLeadMinutes > 0)) throw new Error('lodgings.json: 공항 이동 시간이나 출발 여유 시간이 0 이하')
  return d
}

const data = validate(raw as LodgingData)

export const lodgingTypes = data.types
// 공항에서 숙소까지 이동은 고정이다. 마지막 날 숙소 출발은 비행기 출발보다 이만큼 이르다.
export const AIRPORT_TRANSFER_MINUTES = data.airportTransferMinutes
export const DEPARTURE_LEAD_MINUTES = data.departureLeadMinutes
export const CHECK_IN = data.checkIn
export const CHECK_OUT = data.checkOut
export const lodgingTypeById = (id: string) => lodgingTypes.find((l) => l.id === id)!
const [DEFAULT_TYPE, DEFAULT_ZONE] = data.defaultLodgingId.split('@')
export const DEFAULT_LODGING_TYPE = DEFAULT_TYPE
export const DEFAULT_LODGING_ZONE = DEFAULT_ZONE

export const AREA_LABEL: Record<Area, string> = { downtown: '도심지', outskirts: '외곽' }

// 지도에 고정된 숙소 목록. 모든 종류가 모든 지역에 있지는 않다.
export const lodgingId = (typeId: string, zoneId: string) => `${typeId}@${zoneId}`
export function makeLodging(typeId: string, zoneId: string): Lodging {
  const t = lodgingTypeById(typeId)
  return { id: lodgingId(t.id, zoneId), typeId: t.id, name: `${zoneName(zoneId)} ${t.name}`, zoneId, area: t.area, nightCost: t.nightCost, restPerHour: t.restPerHour, icon: t.icon }
}
export const fixedLodgings: Lodging[] = data.lodgings.map((l) => makeLodging(l.typeId, l.zoneId))
export const isFixedLodging = (typeId: string, zoneId: string) => fixedLodgings.some((l) => l.id === lodgingId(typeId, zoneId))
export const nightCost = (l: { nightCost: number }) => l.nightCost
