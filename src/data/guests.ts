import raw from './guests.json'
import type { BudgetLevel, Guest, GuestDef, Tag } from './types'

const TAGS: Tag[] = ['맛집', '쇼핑', '사진', '자연', '휴식', '역사', '가족', '체험']
const BUDGETS: BudgetLevel[] = ['low', 'medium', 'high']

const sum = (ws: number[]) => ws.reduce((a, b) => a + b, 0)

function validate(list: GuestDef[]): GuestDef[] {
  const ids = new Set<string>()
  for (const d of list) {
    const at = `guests.json: ${d.id}의`
    if (ids.has(d.id)) throw new Error(`guests.json: 중복 id ${d.id}`)
    ids.add(d.id)
    for (const t of [...d.fixedTags, ...d.tagPool]) if (!TAGS.includes(t)) throw new Error(`${at} 알 수 없는 태그 ${t}`)
    if (d.pickCount < 0 || d.pickCount > d.tagPool.length) throw new Error(`${at} 뽑을 태그 수가 태그 풀보다 많거나 음수`)
    if (!(d.partySize > 0)) throw new Error(`${at} 인원수가 0 이하`)
    if (!(d.stamina[0] > 0)) throw new Error(`${at} 체력이 0 이하`)
    for (const [name, [lo, hi]] of [['체력', d.stamina], ['시작 시간', d.start], ['끝 시간', d.end], ['도착 시각', d.arrival], ['출발 시각', d.departure]] as const) {
      if (lo > hi) throw new Error(`${at} ${name} 범위 역전`)
    }
    if (d.arrival[0] < 0 || d.arrival[1] > 24 || d.departure[0] < 0 || d.departure[1] > 24) throw new Error(`${at} 도착이나 출발 시각이 하루 밖`)
    if (d.start[1] >= d.end[0]) throw new Error(`${at} 시작 시간과 끝 시간 범위가 겹치거나 역전`)
    for (const b of Object.keys(d.budgetWeights)) if (!BUDGETS.includes(b as BudgetLevel)) throw new Error(`${at} 알 수 없는 예산 ${b}`)
    if (!(sum(Object.values(d.budgetWeights)) > 0)) throw new Error(`${at} 예산 가중치 합이 0`)
    if (!(sum(Object.values(d.nightsWeights)) > 0)) throw new Error(`${at} 희망 박수 가중치 합이 0`)
    for (const n of Object.keys(d.nightsWeights)) if (!(Number(n) > 0)) throw new Error(`${at} 희망 박수 ${n}이 0 이하`)
  }
  return list
}

export const guestDefs = validate(raw as unknown as GuestDef[])

const randInt = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1))
// 시 단위 범위에서 30분 단위 시각을 분으로 뽑는다.
const randHalfHour = ([lo, hi]: [number, number]) => lo * 60 + randInt(0, (hi - lo) * 2) * 30

function weightedPick<K extends string>(weights: Record<K, number>): K {
  const entries = Object.entries(weights) as [K, number][]
  let r = Math.random() * sum(entries.map(([, w]) => w))
  for (const [k, w] of entries) {
    if ((r -= w) < 0) return k
  }
  return entries.filter(([, w]) => w > 0).at(-1)![0]
}

function pickTags(pool: Tag[], count: number): Tag[] {
  const rest = [...pool]
  const picked: Tag[] = []
  while (picked.length < count) picked.push(rest.splice(randInt(0, rest.length - 1), 1)[0])
  return picked
}

export function createGuest(d: GuestDef): Guest {
  return {
    id: d.id,
    name: d.name,
    party: d.party,
    partySize: d.partySize,
    icon: d.icon,
    preferredTags: [...d.fixedTags, ...pickTags(d.tagPool, d.pickCount)],
    budgetLevel: weightedPick(d.budgetWeights),
    stamina: randInt(...d.stamina),
    earliestStart: randInt(...d.start),
    latestEnd: randInt(...d.end),
    desiredNights: Number(weightedPick(d.nightsWeights)),
    arrivalMinute: randHalfHour(d.arrival),
    departureMinute: randHalfHour(d.departure),
  }
}

// 유형을 먼저 고른 뒤 범위 안에서 수치를 뽑는다. 히든 손님은 호출하는 쪽이 pool에 섞어 넘기면 된다.
export function pickGuest(pool: GuestDef[] = guestDefs): Guest {
  return createGuest(pool[randInt(0, pool.length - 1)])
}
