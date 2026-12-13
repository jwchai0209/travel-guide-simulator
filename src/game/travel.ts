import { pieceCount } from '../data/puzzleMap'
import { modeById } from '../data/transport'
import { AIRPORT } from '../data/zones'

// 구역과 id만 있으면 되므로 장소와 숙소를 모두 받는다.
interface HasPos {
  id: string
  zoneId: string
}

// 이동 시간은 건너는 조각 수와 수단의 조각당 시간으로 계산하고 10분 단위로 올림한다. 최소 10분이다.
export function legMinutes(from: HasPos, to: HasPos, modeId: string): number {
  const raw = pieceCount(from, to) * modeById(modeId).minutesPerPiece
  return Math.max(10, Math.ceil(raw / 10) * 10)
}

// 한 번 이동하는 비용. 렌터카의 대여 비용은 여기에 넣지 않고 대여 일수로 따로 더한다.
export function legCost(from: HasPos, to: HasPos, modeId: string, partySize: number): number {
  const m = modeById(modeId)
  const base = m.baseCost + m.costPerPiece * pieceCount(from, to)
  return m.perPerson ? base * partySize : base
}

export function legFatigue(from: HasPos, to: HasPos, modeId: string): number {
  return (modeById(modeId).fatiguePer10Min * legMinutes(from, to, modeId)) / 10
}

// 공항과 숙소 사이 이동 시간. 숙소 위치와 공항 조각의 거리, 이동 수단으로 계산한다.
export const airportMinutes = (lodging: HasPos, modeId: string): number => legMinutes(AIRPORT, lodging, modeId)
