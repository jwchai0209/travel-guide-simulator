import { describe, expect, it } from 'vitest'
import { balance } from '../data/balance'
import { SEQ_FLASH_MS, SEQ_GAP_MS, SEQ_LAMPS, SEQ_MAX_LEN, SEQ_MAX_MISTAKES, SEQ_START_LEN, SEQ_SUCCESS_LEN, makeSequence, sequenceScore } from './memoryGames'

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
    // 30초 한도 안에 성공 길이에 닿을 수 있어야 한다. 보여 주는 시간과 탭 시간을 함께 센다(탭은 한 번에 0.6초로 넉넉히 본다).
    let secs = 0
    for (let len = SEQ_START_LEN; len <= SEQ_SUCCESS_LEN; len++) secs += 0.6 + (len * (SEQ_FLASH_MS + SEQ_GAP_MS)) / 1000 + len * 0.6
    expect(secs).toBeLessThanOrEqual(30)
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
