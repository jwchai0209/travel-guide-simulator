import raw from './cities.json'
import { guestDefs } from './guests'
import type { City } from './types'

function validate(list: City[]): City[] {
  const ids = new Set<string>()
  for (const c of list) {
    if (ids.has(c.id)) throw new Error(`cities.json: 중복 id ${c.id}`)
    ids.add(c.id)
    for (const g of guestDefs) {
      if (typeof c.guestAffinity[g.id] !== 'number') throw new Error(`cities.json: ${c.id}의 ${g.id} 궁합 계수 누락`)
    }
  }
  return list
}

export const cities = validate(raw as City[])
