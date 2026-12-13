import raw from './cities.json'
// guests.ts가 장소 데이터를 쓰므로, 순환을 피하려고 손님 JSON의 id만 직접 읽는다.
import guestRaw from './guests.json'
import type { City } from './types'

function validate(list: City[]): City[] {
  const ids = new Set<string>()
  for (const c of list) {
    if (ids.has(c.id)) throw new Error(`cities.json: 중복 id ${c.id}`)
    ids.add(c.id)
    for (const g of guestRaw as { id: string }[]) {
      if (typeof c.guestAffinity[g.id] !== 'number') throw new Error(`cities.json: ${c.id}의 ${g.id} 궁합 계수 누락`)
    }
  }
  return list
}

export const cities = validate(raw as City[])
