import raw from './lodgings.json'
import { zoneName, zones } from './zones'
import type { CostLevel, Lodging, LodgingType } from './types'

interface LodgingData {
  defaultTypeId: string
  defaultZoneId: string
  nightCost: Record<CostLevel, number>
  airportTransferMinutes: number
  departureLeadMinutes: number
  types: LodgingType[]
}

const GRADES = ['low', 'medium', 'high']
const COSTS = ['free', 'low', 'medium', 'high']

function validate(d: LodgingData): LodgingData {
  const ids = new Set<string>()
  for (const l of d.types) {
    if (ids.has(l.id)) throw new Error(`lodgings.json: 중복 id ${l.id}`)
    ids.add(l.id)
    if (!GRADES.includes(l.grade)) throw new Error(`lodgings.json: ${l.id}의 알 수 없는 등급 ${l.grade}`)
    if (!COSTS.includes(l.costLevel)) throw new Error(`lodgings.json: ${l.id}의 알 수 없는 비용 단계 ${l.costLevel}`)
  }
  if (!ids.has(d.defaultTypeId)) throw new Error(`lodgings.json: 알 수 없는 기본 숙소 종류 ${d.defaultTypeId}`)
  if (!zones.some((z) => z.id === d.defaultZoneId)) throw new Error(`lodgings.json: 알 수 없는 기본 구역 ${d.defaultZoneId}`)
  for (const c of COSTS) if (!(d.nightCost[c as CostLevel] >= 0)) throw new Error(`lodgings.json: 1박 비용 ${c}가 없거나 음수`)
  if (!(d.airportTransferMinutes > 0) || !(d.departureLeadMinutes > 0)) throw new Error('lodgings.json: 공항 이동 시간이나 출발 여유 시간이 0 이하')
  return d
}

const data = validate(raw as LodgingData)

export const lodgingTypes = data.types
export const DEFAULT_LODGING_TYPE = data.defaultTypeId
export const DEFAULT_LODGING_ZONE = data.defaultZoneId
// 공항에서 숙소까지 이동은 고정이다. 마지막 날 숙소 출발은 비행기 출발보다 이만큼 이르다.
export const AIRPORT_TRANSFER_MINUTES = data.airportTransferMinutes
export const DEPARTURE_LEAD_MINUTES = data.departureLeadMinutes
export const lodgingTypeById = (id: string) => lodgingTypes.find((l) => l.id === id) ?? lodgingTypes.find((l) => l.id === DEFAULT_LODGING_TYPE)!

// 숙소 종류와 지역을 합쳐 숙소 하나를 만든다. 이름은 지역 이름과 종류 이름을 붙인 것이다.
export function makeLodging(typeId: string, zoneId: string): Lodging {
  const t = lodgingTypeById(typeId)
  return { id: `${t.id}@${zoneId}`, typeId: t.id, name: `${zoneName(zoneId)} ${t.name}`, zoneId, grade: t.grade, costLevel: t.costLevel, icon: t.icon }
}

export const nightCost = (l: { costLevel: CostLevel }) => data.nightCost[l.costLevel]
