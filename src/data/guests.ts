import raw from './guests.json'
import type { BudgetLevel, Guest, Tag } from './types'

const TAGS: Tag[] = ['맛집', '쇼핑', '사진', '자연', '휴식', '역사', '가족', '체험']
const BUDGETS: BudgetLevel[] = ['low', 'medium', 'high']

function validate(list: Guest[]): Guest[] {
  const ids = new Set<string>()
  for (const g of list) {
    if (ids.has(g.id)) throw new Error(`guests.json: 중복 id ${g.id}`)
    ids.add(g.id)
    for (const t of g.preferredTags) if (!TAGS.includes(t)) throw new Error(`guests.json: ${g.id}의 알 수 없는 태그 ${t}`)
    if (!BUDGETS.includes(g.budgetLevel)) throw new Error(`guests.json: ${g.id}의 알 수 없는 예산 ${g.budgetLevel}`)
    if (!(g.stamina > 0)) throw new Error(`guests.json: ${g.id}의 체력이 0 이하`)
    if (!(g.earliestStart < g.latestEnd)) throw new Error(`guests.json: ${g.id}의 소화 가능 시간이 역전`)
    if (!(g.desiredNights > 0)) throw new Error(`guests.json: ${g.id}의 희망 박수가 0 이하`)
  }
  return list
}

export const guests = validate(raw as Guest[])

// 히든 손님은 호출하는 쪽이 pool에 섞어 넘기면 된다. 확률은 미정이라 여기서는 균등 선택만 한다.
export function pickGuest(pool: Guest[] = guests): Guest {
  return pool[Math.floor(Math.random() * pool.length)]
}
