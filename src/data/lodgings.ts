import raw from './lodgings.json'
import { zones } from './zones'
import type { CostLevel, Lodging } from './types'

interface LodgingData {
  defaultId: string
  nightCost: Record<CostLevel, number>
  airportTransferMinutes: number
  departureLeadMinutes: number
  lodgings: Lodging[]
}

const GRADES = ['low', 'medium', 'high']
const COSTS = ['free', 'low', 'medium', 'high']

function validate(d: LodgingData): LodgingData {
  const ids = new Set<string>()
  for (const l of d.lodgings) {
    if (ids.has(l.id)) throw new Error(`lodgings.json: 중복 id ${l.id}`)
    ids.add(l.id)
    if (!zones.some((z) => z.id === l.zoneId)) throw new Error(`lodgings.json: ${l.id}의 알 수 없는 구역 ${l.zoneId}`)
    if (!GRADES.includes(l.grade)) throw new Error(`lodgings.json: ${l.id}의 알 수 없는 등급 ${l.grade}`)
    if (!COSTS.includes(l.costLevel)) throw new Error(`lodgings.json: ${l.id}의 알 수 없는 비용 단계 ${l.costLevel}`)
  }
  if (!ids.has(d.defaultId)) throw new Error(`lodgings.json: 알 수 없는 기본 숙소 ${d.defaultId}`)
  for (const c of COSTS) if (!(d.nightCost[c as CostLevel] >= 0)) throw new Error(`lodgings.json: 1박 비용 ${c}가 없거나 음수`)
  if (!(d.airportTransferMinutes > 0) || !(d.departureLeadMinutes > 0)) throw new Error('lodgings.json: 공항 이동 시간이나 출발 여유 시간이 0 이하')
  return d
}

const data = validate(raw as LodgingData)

export const lodgings = data.lodgings
export const DEFAULT_LODGING = data.defaultId
// 공항에서 숙소까지 이동은 고정이다. 마지막 날 숙소 출발은 비행기 출발보다 이만큼 이르다.
export const AIRPORT_TRANSFER_MINUTES = data.airportTransferMinutes
export const DEPARTURE_LEAD_MINUTES = data.departureLeadMinutes
export const lodgingById = (id: string) => lodgings.find((l) => l.id === id) ?? lodgings.find((l) => l.id === DEFAULT_LODGING)!
export const nightCost = (l: Lodging) => data.nightCost[l.costLevel]
