import { describe, expect, it } from 'vitest'
import { places as all } from '../data/places'
import { WORDPLAY, solveWordplay, wordplayCandidates } from './wordplay'

const places = all.filter((p) => p.cityId === 'mihang')

describe('말놀이 문항 검수', () => {
  it('모든 문항은 미항 스무 곳에서 조건에 맞는 곳이 정답 하나뿐이다', () => {
    for (const item of WORDPLAY) {
      expect(places.some((p) => p.id === item.answer), item.id).toBe(true)
      expect(solveWordplay(item.rule, places), item.id).toEqual([item.answer])
    }
  })
  it('정답 조건은 화면에 보이는 장소 이름만 쓴다', () => {
    for (const item of WORDPLAY) expect(item.rule.tags, item.id).toBeUndefined()
  })
  it('초성 찾기 형식은 없다', () => {
    expect(WORDPLAY.some((i) => (i.form as string) === 'initial')).toBe(false)
  })
  it('후보 셋은 정답을 포함하고 미끼 둘은 조건을 만족하지 않으며 같은 문항은 같은 후보이다', () => {
    for (const item of WORDPLAY) {
      const c = wordplayCandidates(item, places)
      expect(c, item.id).toHaveLength(3)
      expect(c).toContain(item.answer)
      expect(new Set(c).size).toBe(3)
      const shown = places.filter((p) => c.includes(p.id))
      expect(solveWordplay(item.rule, shown), item.id).toEqual([item.answer])
      expect(wordplayCandidates(item, places)).toEqual(c)
    }
  })
  it('수수께끼는 사람 검수 표시가 있다', () => {
    for (const item of WORDPLAY.filter((i) => i.form === 'riddle')) expect(item.human, item.id).toBe(true)
  })
})
