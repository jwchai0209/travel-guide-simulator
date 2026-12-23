import type { Guest, Place, Tag } from '../data/types'
import { matchedTags, missingRequired } from './itinerary'
import type { Itinerary } from './itinerary'

// 손님이 마음에 둔 곳이 일정에 빠졌을 때 주는 힌트이다. 이름은 알리지 않고 분야(태그)만 알린다.
// 확정 전 최종 점검에서만 보인다. 사용자가 감점 전에 일정을 고칠 기회이다.
export const HINT_KEY: Record<Tag, string> = {
  food: 'ui.hint.missing.food',
  shopping: 'ui.hint.missing.shopping',
  photo: 'ui.hint.missing.photo',
  nature: 'ui.hint.missing.nature',
  rest: 'ui.hint.missing.rest',
  history: 'ui.hint.missing.history',
  family: 'ui.hint.missing.family',
  experience: 'ui.hint.missing.experience',
}

// 한 번에 보여 주는 힌트 줄 수의 상한이다. 많이 빠져도 가장 많이 빠진 분야 둘만 말한다.
export const MAX_HINT_LINES = 2

// 빠진 장소의 대표 분야이다. 손님이 좋아하는 태그가 있으면 그 태그를 먼저 쓰고 없으면 첫 태그를 쓴다.
export function hintTagOf(place: Place, guest: Guest): Tag {
  return matchedTags(place, guest)[0] ?? place.tags[0]
}

// 빠진 장소의 분야를 많이 빠진 순서로 돌려준다. 같으면 태그 이름 순이라 늘 같은 순서이다.
export function missingHintTags(it: Itinerary, guest: Guest, places: Place[]): Tag[] {
  const count = new Map<Tag, number>()
  for (const id of missingRequired(it, guest)) {
    const p = places.find((x) => x.id === id)
    if (!p) continue
    const tag = hintTagOf(p, guest)
    count.set(tag, (count.get(tag) ?? 0) + 1)
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tag]) => tag).slice(0, MAX_HINT_LINES)
}
