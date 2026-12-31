import data from '../data/wordplay.json'
import type { Place, Tag } from '../data/types'
import { hashSeed } from './rng'

// 말놀이 문항이다(코덱스 .report/plan-play-fun-2026-12-31.md, 초성 찾기는 2026-12-31 사용자 결정으로 뺐다).
// 형식은 끝소리 잇기(suffix), 사물 수수께끼(riddle), 낱말 교체(swap), 단서 교집합(intersect), 마지막 부탁(cancel)이다.
// rule 은 장소 이름과 태그로 정답을 거르는 조건이다. 같은 rule 을 미항 스무 곳에 적용하면 정답 한 곳만 남아야 한다.
export type WordplayForm = 'suffix' | 'riddle' | 'swap' | 'intersect' | 'cancel'
export interface WordplayRule {
  contains?: string[]
  startsWith?: string
  endsWith?: string
  tags?: Tag[]
  swap?: { base: string; from: string; to: string }
}
export interface WordplayItem {
  id: string
  guest: string
  form: WordplayForm
  lines: string[]
  answer: string
  rule: WordplayRule
  // 뜻으로 푸는 문제이다. 기계 검사는 이름 조건만 보고 의미 검수는 사람이 한다.
  human?: boolean
}
export const WORDPLAY: WordplayItem[] = (data as { items: WordplayItem[] }).items

const plain = (s: string) => s.replace(/\s+/g, '')

// 조건에 맞는 장소 id 목록이다.
export function solveWordplay(rule: WordplayRule, places: Place[]): string[] {
  return places
    .filter((p) => {
      const name = plain(p.name)
      if (rule.contains && !rule.contains.every((w) => name.includes(plain(w)))) return false
      if (rule.startsWith && !name.startsWith(plain(rule.startsWith))) return false
      if (rule.endsWith && !name.endsWith(plain(rule.endsWith))) return false
      if (rule.tags && !rule.tags.every((t) => p.tags.includes(t))) return false
      if (rule.swap) {
        const swapped = plain(rule.swap.base.replace(rule.swap.from, rule.swap.to))
        if (name !== swapped) return false
      }
      return true
    })
    .map((p) => p.id)
}

// 화면에 보일 후보 셋이다. 정답과 이름이나 태그가 겹치는 장소를 먼저 미끼로 쓴다. 같은 문항은 늘 같은 후보이다.
export function wordplayCandidates(item: WordplayItem, places: Place[]): string[] {
  const answer = places.find((p) => p.id === item.answer)
  if (!answer) return []
  const words = answer.name.split(/\s+/)
  const near = (p: Place) => words.filter((w) => p.name.includes(w)).length * 2 + p.tags.filter((t) => answer.tags.includes(t)).length
  const order = (a: Place, b: Place) => near(b) - near(a) || hashSeed(`${item.id}:${a.id}`) - hashSeed(`${item.id}:${b.id}`)
  const decoys = places.filter((p) => p.id !== answer.id).sort(order).slice(0, 2)
  return [answer, ...decoys].sort((a, b) => hashSeed(`${item.id}:o:${a.id}`) - hashSeed(`${item.id}:o:${b.id}`)).map((p) => p.id)
}
