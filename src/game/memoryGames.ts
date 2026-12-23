import { balance } from '../data/balance'

// 기억형 미니게임 셋의 순수 계산이다. 카드 짝 맞추기와 주문 기억과 순서 따라 하기이다. 난수는 바깥에서 받는다.
const B = balance.memoryGames

const shuffle = <T,>(a: T[], rnd: () => number): T[] => {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

// 카드 짝 맞추기. 그림 후보에서 짝 수만큼 골라 두 장씩 섞는다.
export const CARD_PAIRS = B.card.pairs
export const CARD_SECS = B.card.secs
export const CARD_MISMATCH_MS = B.card.mismatchMs

export function makeDeck(pool: string[], rnd: () => number = Math.random, pairs = CARD_PAIRS): string[] {
  const picked = shuffle(pool, rnd).slice(0, pairs)
  return shuffle([...picked, ...picked], rnd)
}

// 두 카드를 뒤집었을 때 짝이면 true이다.
export const isPair = (deck: string[], a: number, b: number): boolean => a !== b && deck[a] === deck[b]

// 점수(0에서 100). 찾은 짝이 일정 비율을 정하고 모두 찾으면 남은 시간이 나머지를 채운다.
export function cardScore(found: number, total: number, leftSecs: number): number {
  if (total <= 0) return 0
  const share = B.card.foundShare
  const time = found >= total ? (1 - share) * Math.min(1, Math.max(0, leftSecs / CARD_SECS)) : 0
  return Math.max(0, Math.min(100, Math.round(((found / total) * share + time) * 100)))
}

// 주문 기억. 세 번 연속으로 주문을 잠깐 보고 쟁반에서 같은 세트를 고른다.
export const ORDER_ROUNDS = B.order.rounds
export const ORDER_SHOW_SECS = B.order.showSecs
export const ORDER_ANSWER_SECS = B.order.answerSecs
export const ORDER_JUDGED_MS = B.order.judgedMs
export const orderScore = (correct: number, rounds = ORDER_ROUNDS): number => (rounds <= 0 ? 0 : Math.min(100, Math.round((correct / rounds) * 100)))

// 순서 따라 하기. 등이 차례로 켜진다. 같은 순서로 탭한다. 길이가 1씩 늘고 틀리면 끝난다.
export const SEQ_LAMPS = B.sequence.lamps
export const SEQ_MAX_LEN = B.sequence.maxLen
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
