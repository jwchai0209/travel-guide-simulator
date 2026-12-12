import raw from './transport.json'
import type { TransportMode } from './types'

interface TransportData {
  defaultMode: string
  modes: TransportMode[]
}

function validate(d: TransportData): TransportData {
  const ids = new Set<string>()
  for (const m of d.modes) {
    if (ids.has(m.id)) throw new Error(`transport.json: 중복 id ${m.id}`)
    ids.add(m.id)
    if (!(m.speedKmh > 0)) throw new Error(`transport.json: ${m.id}의 속도가 0 이하`)
    for (const [k, v] of [['baseCost', m.baseCost], ['costPerKm', m.costPerKm], ['dayFixedCost', m.dayFixedCost], ['fatiguePer10Min', m.fatiguePer10Min]] as const) {
      if (!(v >= 0)) throw new Error(`transport.json: ${m.id}의 ${k}가 음수`)
    }
  }
  if (!ids.has(d.defaultMode)) throw new Error(`transport.json: 알 수 없는 기본 수단 ${d.defaultMode}`)
  return d
}

const data = validate(raw as TransportData)

export const modes = data.modes
export const DEFAULT_MODE = data.defaultMode
export const modeById = (id: string) => modes.find((m) => m.id === id) ?? modes.find((m) => m.id === DEFAULT_MODE)!
