import { balance } from '../data/balance'
import type { Place } from '../data/types'
import { t } from '../strings'
import type { PhotoVariant } from './photoShoot'

// 장소별 미니게임 정의이다. 새 그림 없이 이모지로 표현한다. 시간과 점수는 임시값이다.
// 한 판은 같은 길이의 시도 5번이고 성공당 20점이다. 시도마다 첫 입력만 판정한다.
export const MINIGAME_ATTEMPTS = balance.minigames.attempts
export const MINIGAME_POINTS = balance.minigames.points

export type MiniKind = 'pick' | 'shutter' | 'swipe' | 'find' | 'merge' | 'card' | 'order' | 'sequence' | 'puzzle' | 'run'

export interface MiniGame {
  placeId: string
  name: string
  rule: string
  kind: MiniKind
  // 시도 하나의 제한 시간(초)이다.
  secs: number
  // pick과 swipe의 목표 후보이다. 한 번에 1개 또는 2개를 보여 준다.
  pool?: string[]
  pair?: boolean
  // shutter의 움직이는 대상과 고정 배경 그림이다.
  subject?: string
  scene?: string
  // 탑뷰 달리기의 바닥과 장애물 묶음이다.
  theme?: string
  // 사진찍기 변형이다. 손님 초점과 랜드마크 초점과 지나가는 사람 피하기이다.
  photo?: PhotoVariant
}

// 이름과 규칙 문구는 스트링 파일에서 가져온다. 키는 minigame.<장소 식별자>.name 과 minigame.<장소 식별자>.rule 이다.
const g = (placeId: string, kind: MiniKind, secs: number, extra: Partial<MiniGame>): MiniGame => ({ placeId, name: t(`minigame.${placeId}.name`), rule: t(`minigame.${placeId}.rule`), kind, secs, ...extra })

// 주문 기억의 한 판 길이(초)이다. 세 번 이어서 하며 한 번에 보기와 고르기와 판정이 있다.
const ORDER_SECS = Math.ceil(balance.memoryGames.order.rounds * (balance.memoryGames.order.showSecs + balance.memoryGames.order.answerSecs + balance.memoryGames.order.judgedMs / 1000))

export const MINIGAMES: MiniGame[] = [
  g('fish-market', 'puzzle', balance.puzzle.secs, {}),
  g('lighthouse', 'shutter', 4, { subject: '⛵', scene: '🗼', photo: 'guest' }),
  g('wave-beach-promenade', 'shutter', 4, { subject: '🐚', scene: '🌊', photo: 'passerby' }),
  g('old-town-cafe-street', 'order', ORDER_SECS, { pool: ['☕', '🧋', '🍰', '🥐', '🍪', '🍩'], pair: true }),
  g('history-museum', 'card', balance.memoryGames.card.secs, { pool: ['⛵', '🚢', '🛶', '⛴️', '🚤', '🛥️'] }),
  g('harbor-cruise', 'run', balance.runner.secs, { theme: 'pier' }),
  g('dawn-fish-tour', 'puzzle', balance.puzzle.secs, {}),
  g('hill-view-cafe', 'shutter', 4, { subject: '🌇', scene: '🏞️', photo: 'guest' }),
  g('traditional-market-food-alley', 'order', ORDER_SECS, { pool: ['🍢', '🥟', '🍡', '🍘', '🥠', '🌭'], pair: true }),
  g('coastal-bike-path', 'run', balance.runner.secs, { theme: 'coast' }),
  g('kids-ocean-center', 'puzzle', balance.puzzle.secs, {}),
  g('night-market', 'sequence', 30, { pool: ['🏮', '🎐', '🪭', '🧧', '🎎', '🪔'] }),
  g('seafood-street', 'find', balance.seafood.secs, {}),
  g('yacht-pier', 'shutter', 4, { subject: '⛵', scene: '⚓', photo: 'landmark' }),
  g('old-town-alley-tour', 'run', balance.runner.secs, { theme: 'alley' }),
  g('beach-cafe', 'merge', 30, { rule: t('minigame.beach-cafe.rule', { drops: balance.fruitMerge.drops, target: balance.fruitMerge.target }) }),
  g('scenic-train', 'shutter', 4, { subject: '🚂', scene: '🏔️', photo: 'landmark' }),
  g('fishing-village-walk', 'shutter', 4, { subject: '🛟', scene: '🏘️', photo: 'landmark' }),
  g('salt-warehouse-gallery', 'card', balance.memoryGames.card.secs, { pool: ['🔶', '🔷', '⭐', '🌀', '❤️', '🔱'] }),
  g('night-sea-promenade', 'shutter', 4, { subject: '💡', scene: '🌙', photo: 'guest' }),
]

// 미니게임은 횟수 제한이 없고 체력으로 막지도 않는다. 장소 도착 시 체력 비율에 따라 점수 계수를 단계로 정한다.
// 충분 비율 이상이면 1이고 낮음 비율 이상이면 낮음 계수이다. 그보다 낮으면 아주 낮음 계수이다. 체력이 0 이하이면 0이고 점수를 얻지 못한다.
export function staminaPenalty(stamina: number, maxStamina: number): number {
  const { fullRatio, lowRatio, lowFactor, veryLowFactor } = balance.minigames
  if (stamina <= 0) return 0
  const ratio = maxStamina > 0 ? stamina / maxStamina : 1
  return ratio >= fullRatio ? 1 : ratio >= lowRatio ? lowFactor : veryLowFactor
}
export const penalizedScore = (score: number, stamina: number, maxStamina: number): number =>
  Math.round(score * staminaPenalty(stamina, maxStamina))

export const minigameOf = (place: Place | undefined): MiniGame | undefined => (place ? MINIGAMES.find((m) => m.placeId === place.id) : undefined)

// 셔터형에서 대상이 프레임 중심에서 이 거리 안이면 성공이다. 화면 폭을 1로 본다.
export const SHUTTER_HALF = balance.minigames.shutterHalf
export const shutterHit = (pos: number) => Math.abs(pos - 0.5) <= SHUTTER_HALF
// 대상 위치. 시작 위상에서 삼각파로 좌우를 오간다.
export function shutterPos(elapsed: number, phase: number, period = balance.minigames.shutterPeriodMs): number {
  const t = (((elapsed / period + phase) % 1) + 1) % 1
  return t < 0.5 ? t * 2 : 2 - t * 2
}

export type SwipeDir = 'left' | 'up' | 'right'
export const SWIPE_DIRS: SwipeDir[] = ['left', 'up', 'right']
// 스와이프 방향을 가른다. 짧은 이동은 무효이다.
export function swipeDir(dx: number, dy: number, min = balance.minigames.swipeMinDistance): SwipeDir | null {
  if (Math.hypot(dx, dy) < min) return null
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'left' : 'right'
  return dy < 0 ? 'up' : null
}

export interface Round {
  // 목표로 보여 주는 그림이다.
  target: string[]
  // pick은 보기 4개, swipe는 방향별 보기이다. 정답 위치를 answer가 가리킨다.
  options: string[][]
  answer: number
  // shutter 시작 위상이다.
  phase: number
}

const shuffle = <T,>(a: T[], rnd: () => number): T[] => {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

// 시도 한 번의 문제를 만든다.
export function makeRound(game: MiniGame, rnd: () => number = Math.random): Round {
  const pool = game.pool ?? []
  if (game.kind === 'shutter') return { target: [], options: [], answer: 0, phase: rnd() }
  const count = game.kind === 'swipe' ? SWIPE_DIRS.length : 4
  const target = game.pair ? shuffle(pool, rnd).slice(0, 2) : shuffle(pool, rnd).slice(0, 1)
  const key = (t: string[]) => t.join('')
  const options: string[][] = [target]
  // 짝 보기는 한 쪽만 바꾼 것으로 헷갈리게 한다.
  let guard = 0
  while (options.length < count && guard++ < 100) {
    const cand = game.pair
      ? rnd() < 0.5 ? [target[0], pool[Math.floor(rnd() * pool.length)]] : [pool[Math.floor(rnd() * pool.length)], target[1]]
      : [pool[Math.floor(rnd() * pool.length)]]
    if (cand.length === 2 && cand[0] === cand[1]) continue
    if (!options.some((o) => key(o) === key(cand))) options.push(cand)
  }
  // 보기가 모자라면(후보가 1개뿐인 게임) 표식 없는 보기로 채운다.
  const filler = ['❌', '🚫', '⛔']
  while (options.length < count) options.push([filler[options.length % filler.length]])
  const order = shuffle(options.map((_o, i) => i), rnd)
  return { target, options: order.map((i) => options[i]), answer: order.indexOf(0), phase: rnd() }
}

// 성공 횟수를 점수(0에서 100)로 바꾼다.
export const miniScore = (hits: number) => Math.min(100, hits * MINIGAME_POINTS)
