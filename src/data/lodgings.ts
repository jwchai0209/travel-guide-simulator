import { t } from '../strings'
import raw from './lodgings.json'
import { zoneArea, zoneName, zones } from './zones'
import type { Area, Lodging, LodgingType } from './types'

interface LodgingData {
  defaultLodgingId: string
  departureLeadMinutes: number
  checkInMinute: number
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
    if (!(l.checkInMinute > 0 && l.checkInMinute < 1440)) throw new Error(`lodgings.json: ${l.id}의 표준 체크인 시각이 하루 밖`)
    if (!(l.earlyCheckInFee >= 0) || !(l.nightCost >= 0) || !(l.restPerHour > 0)) throw new Error(`lodgings.json: ${l.id}의 비용이나 회복량이 잘못됨`)
  }
  const seen = new Set<string>()
  for (const l of d.lodgings) {
    const t = d.types.find((x) => x.id === l.typeId)
    if (!t) throw new Error(`lodgings.json: 알 수 없는 숙소 종류 ${l.typeId}`)
    if (!zones.some((z) => z.id === l.zoneId)) throw new Error(`lodgings.json: 알 수 없는 지역 ${l.zoneId}`)
    if (zoneArea(l.zoneId) !== t.area) throw new Error(`lodgings.json: ${l.typeId}은 ${t.area}에만 둘 수 있음`)
    const id = `${l.zoneId}-${l.typeId}`
    if (seen.has(id)) throw new Error(`lodgings.json: 중복 숙소 ${id}`)
    seen.add(id)
  }
  if (!seen.has(d.defaultLodgingId)) throw new Error(`lodgings.json: 알 수 없는 기본 숙소 ${d.defaultLodgingId}`)
  if (!(d.departureLeadMinutes > 0)) throw new Error('lodgings.json: 출발 여유 시간이 0 이하')
  if (!(d.checkInMinute > 0)) throw new Error('lodgings.json: 체크인 시각이 0 이하')
  return d
}

const data = validate(raw as LodgingData)

export const lodgingTypes = data.types
// 공항 수속 여유 시간이다. 마지막 날 공항에는 비행기 출발보다 이만큼 일찍 도착해야 한다. 숙소와 공항 사이 이동 시간은 따로 더한다.
export const DEPARTURE_LEAD_MINUTES = data.departureLeadMinutes
// 체크인 입장 가능 시각이다. 이 시각 전에 숙소에 들어가면 얼리 체크인이고 숙소별 추가 요금을 낸다.
export const CHECK_IN_MINUTE = data.checkInMinute
export const CHECK_IN = data.checkIn
export const CHECK_OUT = data.checkOut
export const lodgingTypeById = (id: string) => lodgingTypes.find((l) => l.id === id)!
const DEFAULT_SPLIT = data.defaultLodgingId.lastIndexOf('-')
const DEFAULT_ZONE = data.defaultLodgingId.slice(0, DEFAULT_SPLIT)
const DEFAULT_TYPE = data.defaultLodgingId.slice(DEFAULT_SPLIT + 1)
export const DEFAULT_LODGING_TYPE = DEFAULT_TYPE
export const DEFAULT_LODGING_ZONE = DEFAULT_ZONE

export const AREA_LABEL: Record<Area, string> = { downtown: t('ui.area.downtown'), outskirts: t('ui.area.outskirts') }

// 지도에 고정된 숙소 목록. 모든 종류가 모든 지역에 있지는 않다.
export const lodgingId = (typeId: string, zoneId: string) => `${zoneId}-${typeId}`
export function makeLodging(typeId: string, zoneId: string): Lodging {
  const t = lodgingTypeById(typeId)
  return { id: lodgingId(t.id, zoneId), typeId: t.id, name: `${zoneName(zoneId)} ${t.name}`, zoneId, area: t.area, nightCost: t.nightCost, checkInMinute: t.checkInMinute, earlyCheckInFee: t.earlyCheckInFee, restPerHour: t.restPerHour, icon: t.icon }
}
export const fixedLodgings: Lodging[] = data.lodgings.map((l) => makeLodging(l.typeId, l.zoneId))
export const isFixedLodging = (typeId: string, zoneId: string) => fixedLodgings.some((l) => l.id === lodgingId(typeId, zoneId))
export const nightCost = (l: { nightCost: number }) => l.nightCost
