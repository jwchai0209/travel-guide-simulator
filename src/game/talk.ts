import { hashSeed } from './rng'
import { balance } from '../data/balance'
import { places } from '../data/places'
import { guestGroup } from './growth'
import type { Guest, Tag, Place } from '../data/types'

// 손님과의 대화. 가이드가 화제 카드를 골라 묻고 손님이 답하며 선호가 드러난다. 순수 계산이다.
export const TALK_MAX_ASKS = balance.talk.maxAsks
// 숨은 장소 단서가 나오는 질문 순서이다. 이 번째 질문 뒤에 한 번 나온다.
export const TALK_CLUE_AT = balance.talk.clueAt

export interface Topic {
  id: string
  // 이 화제로 드러나는 장소 선호 태그이다. 숙소 화제는 비어 있다.
  tags: Tag[]
}

export const TOPICS: Topic[] = [
  { id: 'food', tags: ['food', 'shopping'] },
  { id: 'scenery', tags: ['photo', 'nature'] },
  { id: 'rest', tags: ['rest'] },
  { id: 'culture', tags: ['history'] },
  { id: 'activity', tags: ['family', 'experience'] },
  { id: 'lodging', tags: [] },
]

export const topicOf = (id: string): Topic | undefined => TOPICS.find((t) => t.id === id)

// 화제를 물었을 때 드러나는 것이다. 장소 선호 태그와 숙소 선호 여부이다.
export function revealFor(guest: Guest, topicId: string): { tags: Tag[]; lodging: boolean } {
  const topic = topicOf(topicId)
  if (!topic) return { tags: [], lodging: false }
  return { tags: topic.tags.filter((t) => guest.preferredTags.includes(t)), lodging: topicId === 'lodging' }
}

export interface Known {
  tags: Tag[]
  lodging: boolean
}

// 지금까지 물은 화제로 알게 된 선호이다.
export function knownPrefs(guest: Guest, asked: string[]): Known {
  const tags = new Set<Tag>()
  let lodging = false
  for (const id of asked) {
    const r = revealFor(guest, id)
    r.tags.forEach((t) => tags.add(t))
    lodging = lodging || r.lodging
  }
  return { tags: guest.preferredTags.filter((t) => tags.has(t)), lodging }
}

// 알게 된 선호마다 보여 줄 추천 장소이다. 모르는 선호는 들어 있지 않다.
export function recommended(guest: Guest, asked: string[]): { tag: Tag; placeId: string }[] {
  return knownPrefs(guest, asked).tags.flatMap((tag) => (guest.prefPlaces[tag] ? [{ tag, placeId: guest.prefPlaces[tag] }] : []))
}

// 손님 유형을 대사 묶음으로 바꾼다. 괴짜 손님은 혼자 여행자의 말투를 쓴다.
export const talkGroup = (guest: Guest): 'family' | 'couple' | 'solo' => {
  const g = guestGroup(guest.id)
  return g === 'family' || g === 'couple' ? g : 'solo'
}

// 같은 선호도 대사가 둘이다. 손님과 화제로 하나를 정해 같은 판에서는 같은 대사가 나온다.
export const variantOf = (guest: Guest, key: string): 0 | 1 => ((guest.id.length + key.length + key.charCodeAt(0)) % 2) as 0 | 1

// 숨은 장소의 단서이다. 구역과 대표 태그만 말한다.
export function hiddenClue(guest: Guest): { zoneId: string; tag: Tag } | null {
  const p = places.find((x) => x.id === guest.hiddenPlace)
  return p ? { zoneId: p.zoneId, tag: p.tags[0] } : null
}

// 단서가 나오는 질문인지 본다. n은 지금까지 물은 횟수(이번 질문 포함)이다.
export const clueDue = (n: number): boolean => n === TALK_CLUE_AT

// 선호 퀴즈의 보기 셋이다. 정답은 그 선호의 추천 장소이다. 단서 대조 방식이라 나머지 둘도 같은 태그 장소에서 먼저 고른다(2026-12-31).
// 손님은 정답 장소의 특징을 바꿔 말하고(dialogue.quiz.clue) 보기에는 장소 설명(dialogue.quiz.desc)이 붙는다. 같은 태그 장소가 모자라면 다른 장소로 채운다.
// 같은 손님과 태그는 늘 같은 보기와 순서를 낸다.
export function quizOptions(guest: Guest, tag: Tag, places: Place[]): string[] {
  const correct = guest.prefPlaces[tag]
  const order = (key: string) => (a: string, b: string) => hashSeed(`${guest.id}:${key}:${a}`) - hashSeed(`${guest.id}:${key}:${b}`)
  const same = places.filter((p) => p.id !== correct && p.tags.includes(tag)).map((p) => p.id).sort(order(`d:${tag}`))
  const other = places.filter((p) => p.id !== correct && !p.tags.includes(tag)).map((p) => p.id).sort(order(`d:${tag}`))
  const decoys = [...same, ...other].slice(0, 2)
  return [correct, ...decoys].filter(Boolean).sort(order(`o:${tag}`))
}
