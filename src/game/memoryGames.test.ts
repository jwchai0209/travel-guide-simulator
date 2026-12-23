import { describe, expect, it } from 'vitest'
import { balance } from '../data/balance'
import { CARD_PAIRS, CARD_SECS, ORDER_ANSWER_SECS, ORDER_JUDGED_MS, ORDER_ROUNDS, ORDER_SHOW_SECS, SEQ_FLASH_MS, SEQ_GAP_MS, SEQ_LAMPS, SEQ_MAX_LEN, SEQ_MAX_MISTAKES, SEQ_START_LEN, cardScore, isPair, makeDeck, makeSequence, orderScore, sequenceScore } from './memoryGames'

describe('카드 짝 맞추기', () => {
  it('짝 수의 두 배 장이고 모든 그림이 정확히 두 장이다', () => {
    const deck = makeDeck(['a', 'b', 'c', 'd', 'e', 'f'])
    expect(deck).toHaveLength(CARD_PAIRS * 2)
    const count = new Map<string, number>()
    for (const c of deck) count.set(c, (count.get(c) ?? 0) + 1)
    expect([...count.values()].every((n) => n === 2)).toBe(true)
  })
  it('같은 카드를 두 번 누르면 짝이 아니다', () => {
    expect(isPair(['a', 'a'], 0, 0)).toBe(false)
    expect(isPair(['a', 'a'], 0, 1)).toBe(true)
    expect(isPair(['a', 'b'], 0, 1)).toBe(false)
  })
  it('점수는 찾은 짝과 모두 찾았을 때 남은 시간으로 정한다', () => {
    const share = balance.memoryGames.card.foundShare
    expect(cardScore(0, 4, CARD_SECS)).toBe(0)
    expect(cardScore(3, 4, CARD_SECS)).toBe(cardScore(3, 4, 0))
    expect(cardScore(4, 4, 0)).toBe(Math.round(share * 100))
    expect(cardScore(4, 4, CARD_SECS)).toBe(100)
  })
})

describe('주문 기억', () => {
  it('점수는 맞힌 수 비율이다', () => {
    expect(orderScore(0)).toBe(0)
    expect(orderScore(ORDER_ROUNDS)).toBe(100)
    expect(orderScore(1)).toBe(Math.round(100 / ORDER_ROUNDS))
  })
  it('한 판 길이가 30초 안이다', () => {
    expect(ORDER_ROUNDS * (ORDER_SHOW_SECS + ORDER_ANSWER_SECS + ORDER_JUDGED_MS / 1000)).toBeLessThanOrEqual(balance.minigames.maxSecs)
  })
})

describe('순서 따라 하기', () => {
  it('순서는 정해진 길이이고 등 범위 안이며 같은 등이 세 번 이어지지 않는다', () => {
    for (let seed = 1; seed < 50; seed++) {
      let s = seed
      const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
      const q = makeSequence(rnd)
      expect(q).toHaveLength(SEQ_MAX_LEN)
      for (let i = 0; i < q.length; i++) {
        expect(q[i]).toBeGreaterThanOrEqual(0)
        expect(q[i]).toBeLessThan(SEQ_LAMPS)
        if (i >= 2) expect(q[i] === q[i - 1] && q[i] === q[i - 2]).toBe(false)
      }
    }
  })
  it('점수는 맞춘 길이 비율이다', () => {
    expect(sequenceScore(0)).toBe(0)
    expect(sequenceScore(SEQ_MAX_LEN)).toBe(100)
  })
  it('시작 길이에서 최대 길이까지 한 번씩 보여 주는 시간이 30초를 넘지 않는다', () => {
    let ms = 0
    for (let n = SEQ_START_LEN; n <= SEQ_MAX_LEN; n++) ms += n * (SEQ_FLASH_MS + SEQ_GAP_MS)
    expect(ms / 1000).toBeLessThan(balance.minigames.maxSecs)
    expect(SEQ_MAX_MISTAKES).toBe(2)
  })
})
