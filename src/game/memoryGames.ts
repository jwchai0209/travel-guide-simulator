import { balance } from '../data/balance'

// 순서 따라 하기의 순수 계산이다. 난수는 바깥에서 받는다.
const B = balance.memoryGames

// 순서 따라 하기. 등이 차례로 켜진다. 같은 순서로 탭한다. 길이가 1씩 늘고 틀리면 끝난다.
export const SEQ_LAMPS = B.sequence.lamps
export const SEQ_MAX_LEN = B.sequence.maxLen
// 이 길이까지 맞히면 성공이다. 점수는 끝까지 간 길이로 낸다.
export const SEQ_SUCCESS_LEN = B.sequence.successLen
export const SEQ_START_LEN = B.sequence.startLen
export const SEQ_MAX_MISTAKES = B.sequence.maxMistakes
export const SEQ_FLASH_MS = B.sequence.flashMs
export const SEQ_GAP_MS = B.sequence.gapMs

export const makeSequence = (rnd: () => number = Math.random, len = SEQ_MAX_LEN, lamps = SEQ_LAMPS): number[] => {
  const s: number[] = []
  for (let i = 0; i < len; i++) {
    // 같은 등이 세 번 이어지지 않게 한다.
    let v = Math.floor(rnd() * lamps)
    if (i >= 2 && s[i - 1] === v && s[i - 2] === v) v = (v + 1) % lamps
    s.push(v)
  }
  return s
}

// 맞춘 길이로 점수(0에서 100)를 낸다. 처음 길이보다 짧게 맞춘 것은 0이다.
export const sequenceScore = (cleared: number, maxLen = SEQ_MAX_LEN): number => (maxLen <= 0 ? 0 : Math.min(100, Math.round((cleared / maxLen) * 100)))
