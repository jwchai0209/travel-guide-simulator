import raw from './places.json'
import { cities } from './cities'
import { zones } from './zones'
import type { CostLevel, Place, Tag } from './types'

const TAGS: Tag[] = ['food', 'shopping', 'photo', 'nature', 'rest', 'history', 'family', 'experience']
const COSTS: CostLevel[] = ['free', 'low', 'medium', 'high']

function validate(list: Place[]): Place[] {
  const ids = new Set<string>()
  for (const p of list) {
    if (ids.has(p.id)) throw new Error(`places.json: 중복 id ${p.id}`)
    ids.add(p.id)
    if (!cities.some((c) => c.id === p.cityId)) throw new Error(`places.json: ${p.id}의 알 수 없는 도시 ${p.cityId}`)
    for (const t of p.tags) if (!TAGS.includes(t)) throw new Error(`places.json: ${p.id}의 알 수 없는 태그 ${t}`)
    if (!COSTS.includes(p.costLevel)) throw new Error(`places.json: ${p.id}의 알 수 없는 비용 ${p.costLevel}`)
    if (!(p.bestStartHour >= 0 && p.bestEndHour <= 24 && p.bestStartHour < p.bestEndHour)) throw new Error(`places.json: ${p.id}의 적합 시간대가 역전되었거나 범위 밖`)
    if (!zones.some((z) => z.id === p.zoneId)) throw new Error(`places.json: ${p.id}의 알 수 없는 구역 ${p.zoneId}`)
    if (!(p.staminaCost >= 0)) throw new Error(`places.json: ${p.id}의 체력 소모가 음수`)
    if (!(p.stayMinutes > 0)) throw new Error(`places.json: ${p.id}의 체류 시간이 0 이하`)
    if (!(p.maxStayMinutes >= p.stayMinutes)) throw new Error(`places.json: ${p.id}의 최대 체류 시간이 최소보다 짧음`)
  }
  return list
}

export const places = validate(raw as Place[])
