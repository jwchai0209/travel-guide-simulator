import type { Guest, Place } from '../data/types'
import { createItinerary, findSlot, matchedTags, newPlacement, nextSlot, requiredIds, staminaTimeline } from '../game/itinerary'
import type { Itinerary } from '../game/itinerary'
import { hashSeed, mulberry32 } from '../game/rng'
import { legMinutes } from '../game/travel'

// 사람처럼 일정을 짜는 시험용 도우미이다. 점수 분포를 재는 데 쓴다. 게임에는 들어가지 않는다.
// 숙련도마다 일정을 짜는 태도가 다르다.
// good은 손님이 마음에 둔 곳을 모두 넣고 적합 시간대와 체력을 지켜 하루 두세 곳을 넣는다.
// average는 마음에 둔 곳을 일부 놓치고 시간대와 체력을 덜 살핀다.
// sloppy는 아무 장소나 시간만 채운다.
export type Skill = 'good' | 'average' | 'sloppy'

interface Plan {
  mustShare: number
  perDay: number[]
  respectHours: boolean
  staminaFloor: number
  // 장소마다 적합 시간대를 지키는 확률이다. 없으면 respectHours를 그대로 따른다.
  hoursShare?: number
}

const PLANS: Record<Skill, Plan> = {
  good: { mustShare: 1, perDay: [2, 3, 3, 2], respectHours: true, staminaFloor: 0.15 },
  average: { mustShare: 0.5, perDay: [2, 3, 3, 3], respectHours: true, hoursShare: 0.5, staminaFloor: 0 },
  sloppy: { mustShare: 0, perDay: [4, 4, 4, 4], respectHours: false, staminaFloor: -1 },
}

export function botItinerary(guest: Guest, places: Place[], skill: Skill, seed: number): Itinerary {
  const plan = PLANS[skill]
  const rnd = mulberry32(hashSeed(`bot:${skill}:${seed}`))
  let it = createItinerary()
  const must = requiredIds(guest).filter(() => rnd() < plan.mustShare)
  const mustSet = new Set(must)
  const rest = places
    .filter((p) => !mustSet.has(p.id))
    .map((p) => ({ p, w: matchedTags(p, guest).length * 2 + rnd() }))
    .sort((a, b) => b.w - a.w)
    .map((x) => x.p)
  const queue = [...must.map((id) => places.find((p) => p.id === id)!), ...rest]
  const used = new Set<string>()
  for (let d = 0; d < it.days.length; d++) {
    let count = 0
    let last: Place | null = null
    // 앞 장소에서 가까운 곳을 먼저 고른다. 이동이 짧아야 일정이 빡빡하지 않다.
    const candidates = () => queue.filter((p) => !used.has(p.id)).sort((a, b) => Number(mustSet.has(b.id)) - Number(mustSet.has(a.id)) || (last ? legMinutes(last, a, 'transit') - legMinutes(last, b, 'transit') : 0))
    for (const place of candidates()) {
      if (count >= plan.perDay[d]) break
      if (skill !== 'sloppy' && !mustSet.has(place.id) && matchedTags(place, guest).length === 0 && rnd() < 0.7) continue
      const slot = plan.respectHours && (plan.hoursShare === undefined || rnd() < plan.hoursShare) ? findSlot(it, d, place, guest, places) : nextSlot(it, d, place, places)
      if (slot === null) continue
      const mode = skill === 'good' ? 'transit' : skill === 'average' && rnd() < 0.5 ? 'transit' : undefined
      const next: Itinerary = { ...it, days: it.days.map((x, i) => (i === d ? { ...x, placements: [...x.placements, { ...newPlacement(place.id, slot, places), travelMode: mode }], returnMode: skill === 'good' ? 'transit' : x.returnMode } : x)) }
      const sta = staminaTimeline(next, guest, places)[d]
      if (sta.end < guest.stamina * plan.staminaFloor) continue
      it = next
      used.add(place.id)
      last = place
      count++
    }
  }
  return it
}
