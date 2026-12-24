import type { Rng } from '../game/rng'
import raw from './guests.json'
import { isGenerousRound } from '../game/rounds'
import { places } from './places'
import { guestPortraits } from './characters'
import { guestSprites } from './sprites'
import type { BudgetLevel, Guest, GuestDef, Place, Tag } from './types'

const TAGS: Tag[] = ['food', 'shopping', 'photo', 'nature', 'rest', 'history', 'family', 'experience']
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
    if (!(d.spawnWeight > 0)) throw new Error(`${at} 배정 가중치가 0 이하`)
    if (!(d.partySize > 0)) throw new Error(`${at} 인원수가 0 이하`)
    if (!(d.stamina[0] > 0)) throw new Error(`${at} 체력이 0 이하`)
    if (d.stamina[0] > d.stamina[1]) throw new Error(`${at} 체력 범위 역전`)
    for (const b of Object.keys(d.budgetWeights)) if (!BUDGETS.includes(b as BudgetLevel)) throw new Error(`${at} 알 수 없는 예산 ${b}`)
    if (!(sum(Object.values(d.budgetWeights)) > 0)) throw new Error(`${at} 예산 가중치 합이 0`)
    if (!(sum(Object.values(d.lodgingWeights ?? {})) > 0)) throw new Error(`${at} 숙소 선호 가중치 합이 0`)
    if (d.fixedTags.length + d.pickCount !== 3) throw new Error(`${at} 장소 선호는 고정 태그와 뽑는 태그를 합쳐 3개여야 함`)
  }
  return list
}

export const guestDefs = validate(raw as unknown as GuestDef[])

const randInt = (lo: number, hi: number, rnd: Rng) => lo + Math.floor(rnd() * (hi - lo + 1))

function weightedPick<K extends string>(weights: Record<K, number>, rnd: Rng): K {
  const entries = Object.entries(weights) as [K, number][]
  let r = rnd() * sum(entries.map(([, w]) => w))
  for (const [k, w] of entries) {
    if ((r -= w) < 0) return k
  }
  return entries.filter(([, w]) => w > 0).at(-1)![0]
}

function pickTags(pool: Tag[], count: number, rnd: Rng): Tag[] {
  const rest = [...pool]
  const picked: Tag[] = []
  while (picked.length < count) picked.push(rest.splice(randInt(0, rest.length - 1, rnd), 1)[0])
  return picked
}

// 숨은 장소의 후보 조건이다. 낮 시간에 갈 수 있는 장소이다. 새벽이나 밤 전용 장소는 빼서 비행기 시각과 겹치지 않게 한다.
const mustCandidate = (p: Place) => p.bestStartHour <= 11 && p.bestEndHour >= 16

// 선호 태그마다 그 태그를 가진 장소를 한 곳씩 고른다. 서로 다른 장소이고 이미 뽑힌 구역의 장소는 가중치를 나눠 한 구역에 몰리지 않게 한다.
function pickPrefPlaces(prefs: Tag[], rnd: Rng): Record<string, string> {
  const out: Record<string, string> = {}
  const used = new Set<string>()
  const zoneCount: Record<string, number> = {}
  for (const tag of prefs) {
    const pool = places.filter((p) => p.tags.includes(tag) && !used.has(p.id))
    if (pool.length === 0) continue
    const id = weightedPick(Object.fromEntries(pool.map((p) => [p.id, 1 / (1 + (zoneCount[p.zoneId] ?? 0))])), rnd)
    const p = pool.find((x) => x.id === id)!
    out[tag] = p.id
    used.add(p.id)
    zoneCount[p.zoneId] = (zoneCount[p.zoneId] ?? 0) + 1
  }
  return out
}

// 숨은 장소를 하나 고른다. 추천 장소와 겹치지 않고 선호 태그와 겹치는 장소가 더 잘 뽑힌다.
function pickHiddenPlace(prefs: Tag[], taken: string[], rnd: Rng): string {
  const pool = places.filter((p) => mustCandidate(p) && !taken.includes(p.id))
  const list = pool.length > 0 ? pool : places.filter((p) => !taken.includes(p.id))
  return weightedPick(Object.fromEntries(list.map((p) => [p.id, 1 + 2 * p.tags.filter((t) => prefs.includes(t)).length])), rnd)
}

// round는 회차이다. 3회차까지는 넉넉한 예산이 나온다.
export function createGuest(d: GuestDef, round = Number.MAX_SAFE_INTEGER, rnd: Rng = Math.random): Guest {
  const preferredTags = [...d.fixedTags, ...pickTags(d.tagPool, d.pickCount, rnd)]
  const prefPlaces = pickPrefPlaces(preferredTags, rnd)
  const hiddenPlace = pickHiddenPlace(preferredTags, Object.values(prefPlaces), rnd)
  return {
    id: d.id,
    name: d.name,
    party: d.party,
    partySize: d.partySize,
    icon: d.icon,
    portraits: guestPortraits(d.id),
    sprites: guestSprites(d.id),
    preferredTags,
    budgetLevel: isGenerousRound(round) ? 'high' : weightedPick(d.budgetWeights, rnd),
    stamina: randInt(d.stamina[0], d.stamina[1], rnd),
    mustVisit: [[hiddenPlace]],
    lodgingPref: weightedPick(d.lodgingWeights, rnd),
    prefPlaces,
    hiddenPlace,
  }
}

// 가중치로 유형을 먼저 고른 뒤 범위 안에서 수치를 뽑는다. 히든 손님도 같은 풀에 들어 있다.
export function pickGuest(pool: GuestDef[] = guestDefs, round?: number, rnd: Rng = Math.random): Guest {
  const id = weightedPick(Object.fromEntries(pool.map((d) => [d.id, d.spawnWeight])), rnd)
  return createGuest(pool.find((d) => d.id === id)!, round, rnd)
}
