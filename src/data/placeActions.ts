import table from './placeActions.json'
import { ACTION_KINDS } from './eventActions'
import type { ActionKind } from './eventActions'

// 하이라이트가 아닌 장소 방문에 붙는 짧은 행동이다. 장소마다 우선 행동과 대체 행동이 있다(코덱스 하루 구조 기획 배정표).
// 날씨가 없어서 우산 건네기는 쓰지 않고 대체 행동을 쓴다. 바로 앞 방문과 같은 행동이면 대체 행동을 쓴다.
const TABLE = table as unknown as Record<string, [string, string]>
for (const [id, pair] of Object.entries(TABLE)) {
  for (const k of pair) if (!(ACTION_KINDS as readonly string[]).includes(k)) throw new Error(`placeActions.json: ${id} 의 행동 ${k} 를 모른다`)
}
const SKIP: ActionKind[] = ['umbrella']

// 간식 나누기는 혼자 여행자에게 나오지 않는다(코덱스 간식 자르기 기획).
export function visitActionOf(placeId: string, previous: ActionKind | null, party = 2): ActionKind | null {
  const pair = TABLE[placeId] as [ActionKind, ActionKind] | undefined
  if (!pair) return null
  const skip = party < 2 ? [...SKIP, 'snack'] : SKIP
  const ok = (k: ActionKind) => !skip.includes(k) && k !== previous
  return pair.find(ok) ?? pair.find((k) => !skip.includes(k)) ?? null
}
