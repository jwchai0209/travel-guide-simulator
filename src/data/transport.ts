import raw from './transport.json'
import type { TransportMode } from './types'

interface TransportData {
  defaultMode: string
  modes: TransportMode[]
}

// 렌터카는 구간마다 고르지 않는다. 대여한 날의 모든 이동에 고정된다.
export const RENTAL_MODE = 'rental'

function validate(d: TransportData): TransportData {
  const ids = new Set<string>()
  for (const m of d.modes) {
    if (ids.has(m.id)) throw new Error(`transport.json: 중복 id ${m.id}`)
    ids.add(m.id)
    if (!(m.minutesPerPiece > 0)) throw new Error(`transport.json: ${m.id}의 조각당 시간이 0 이하`)
    for (const [k, v] of [['baseCost', m.baseCost], ['costPerPiece', m.costPerPiece], ['dayFixedCost', m.dayFixedCost], ['fatiguePer10Min', m.fatiguePer10Min]] as const) {
      if (!(v >= 0)) throw new Error(`transport.json: ${m.id}의 ${k}가 음수`)
    }
  }
  if (!ids.has(d.defaultMode)) throw new Error(`transport.json: 알 수 없는 기본 수단 ${d.defaultMode}`)
  if (!ids.has(RENTAL_MODE)) throw new Error('transport.json: 렌터카 수단이 없음')
  if (d.defaultMode === RENTAL_MODE) throw new Error('transport.json: 기본 수단이 렌터카일 수 없음')
  return d
}

const data = validate(raw as TransportData)

export const modes = data.modes
// 구간마다 고를 수 있는 수단. 렌터카는 빠진다.
export const pickableModes = data.modes.filter((m) => m.id !== RENTAL_MODE)
export const DEFAULT_MODE = data.defaultMode
export const modeById = (id: string) => modes.find((m) => m.id === id) ?? modes.find((m) => m.id === DEFAULT_MODE)!
export const RENTAL_DAY_COST = modeById(RENTAL_MODE).dayFixedCost
