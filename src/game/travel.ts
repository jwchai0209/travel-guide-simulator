import { distanceKm } from '../data/zones'
import { modeById } from '../data/transport'
// 구역만 있으면 되므로 장소와 숙소를 모두 받는다.
interface HasZone {
  zoneId: string
}

// 이동 시간은 구역 거리와 수단 속도로 계산하고 10분 단위로 올림한다. 최소 10분이다.
export function legMinutes(from: HasZone, to: HasZone, modeId: string): number {
  const raw = (distanceKm(from.zoneId, to.zoneId) / modeById(modeId).speedKmh) * 60
  return Math.max(10, Math.ceil(raw / 10) * 10)
}

// 한 번 이동하는 비용. 렌터카의 하루 고정비는 여기에 넣지 않고 하루 합계에서 한 번만 더한다.
export function legCost(from: HasZone, to: HasZone, modeId: string, partySize: number): number {
  const m = modeById(modeId)
  const base = m.baseCost + m.costPerKm * distanceKm(from.zoneId, to.zoneId)
  return m.perPerson ? base * partySize : base
}

export function legFatigue(from: HasZone, to: HasZone, modeId: string): number {
  return (modeById(modeId).fatiguePer10Min * legMinutes(from, to, modeId)) / 10
}
