import type { Place } from '../data/types'

// 장소별 미니게임 정의이다. 새 그림 없이 이모지로 표현한다. 시간과 점수는 임시값이다.
// 한 판은 같은 길이의 시도 5번이고 성공당 20점이다. 시도마다 첫 입력만 판정한다.
export const MINIGAME_ATTEMPTS = 5
export const MINIGAME_POINTS = 20

export type MiniKind = 'pick' | 'shutter' | 'swipe'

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
}

const g = (placeId: string, name: string, rule: string, kind: MiniKind, secs: number, extra: Partial<MiniGame>): MiniGame => ({ placeId, name, rule, kind, secs, ...extra })

export const MINIGAMES: MiniGame[] = [
  g('fish-market', '얼음 매대의 한 끼', '같은 생선이 담긴 접시를 탭하세요.', 'pick', 4, { pool: ['🐟', '🦐', '🦑', '🐙', '🦀', '🐠'] }),
  g('lighthouse', '등대와 돛단배', '돛단배가 등대 옆 프레임에 들어올 때 탭하세요.', 'shutter', 4, { subject: '⛵', scene: '🗼' }),
  g('wave-beach-promenade', '물결 뒤의 조개 사진', '조개가 프레임에 보일 때 탭하세요.', 'shutter', 3, { subject: '🐚', scene: '🌊' }),
  g('old-town-cafe-street', '카페거리의 디저트', '음료와 디저트가 함께 담긴 세트를 탭하세요.', 'pick', 4, { pool: ['☕', '🧋', '🍰', '🥐', '🍪', '🍩'], pair: true }),
  g('history-museum', '전시실에서 찾은 배', '같은 배 모형을 탭하세요.', 'pick', 4, { pool: ['⛵', '🚢', '🛶', '⛴️', '🚤', '🛥️'] }),
  g('harbor-cruise', '내 승선교 찾기', '같은 표식이 붙은 탑승교 쪽으로 스와이프하세요.', 'swipe', 4, { pool: ['⚓', '🌊', '🐋', '🦭', '🐧'] }),
  g('dawn-fish-tour', '가이드 사진의 생선', '같은 생선을 탭하세요.', 'pick', 4, { pool: ['🐟', '🐡', '🐠', '🦈', '🐙', '🦑'] }),
  g('hill-view-cafe', '노을 엽서', '노을이 수평선 프레임에 들어올 때 탭하세요.', 'shutter', 4, { subject: '🌇', scene: '🏞️' }),
  g('traditional-market-food-alley', '한입 시식 세트', '두 가지 간식이 모두 담긴 세트를 탭하세요.', 'pick', 4, { pool: ['🍢', '🥟', '🍡', '🍘', '🥠', '🌭'], pair: true }),
  g('coastal-bike-path', '바다가 보이는 갈림길', '바다 표식이 붙은 길로 스와이프하세요.', 'swipe', 3, { pool: ['🌊'] }),
  g('kids-ocean-center', '수조 탐험 스탬프', '스탬프와 같은 생물을 탭하세요.', 'pick', 4, { pool: ['🐢', '🐬', '🐙', '🦀', '🐠', '🦭'] }),
  g('night-market', '등불 아래 기념품', '같은 등 모양 기념품을 탭하세요.', 'pick', 6, { pool: ['🏮', '🎐', '🪭', '🧧', '🎎', '🪔'] }),
  g('seafood-street', '저녁 메뉴 고르기', '해산물과 조리법이 모두 맞는 메뉴를 탭하세요.', 'pick', 5, { pool: ['🦞', '🦀', '🦐', '🍲', '🍤', '🍣'], pair: true }),
  g('yacht-pier', '요트 기념사진', '돛 전체가 프레임에 들어올 때 탭하세요.', 'shutter', 4, { subject: '⛵', scene: '⚓' }),
  g('old-town-alley-tour', '타일 표식을 따라', '같은 타일 표식이 붙은 골목으로 스와이프하세요.', 'swipe', 4, { pool: ['🟥', '🟦', '🟩', '🟨', '🟪'] }),
  g('beach-cafe', '바다 앞 음료 주문', '과일과 얼음이 맞는 음료를 탭하세요.', 'pick', 4, { pool: ['🍋', '🍓', '🍉', '🥭', '🧊', '🍍'], pair: true }),
  g('scenic-train', '창가 풍경 사진', '풍경이 창문 안에 들어올 때 탭하세요.', 'shutter', 4, { subject: '🏔️', scene: '🚂' }),
  g('fishing-village-walk', '마을의 부표 사진', '부표가 화면 중앙에 올 때 탭하세요.', 'shutter', 4, { subject: '🛟', scene: '🏘️' }),
  g('salt-warehouse-gallery', '창고 엽서 고르기', '같은 도장이 찍힌 엽서를 탭하세요.', 'pick', 4, { pool: ['🔶', '🔷', '⭐', '🌀', '❤️', '🔱'] }),
  g('night-sea-promenade', '불빛의 반영', '가로등 반영이 표시선과 겹칠 때 탭하세요.', 'shutter', 4, { subject: '💡', scene: '🌙' }),
]

export const minigameOf = (place: Place | undefined): MiniGame | undefined => (place ? MINIGAMES.find((m) => m.placeId === place.id) : undefined)

// 셔터형에서 대상이 프레임 중심에서 이 거리 안이면 성공이다. 화면 폭을 1로 본다.
export const SHUTTER_HALF = 0.12
export const shutterHit = (pos: number) => Math.abs(pos - 0.5) <= SHUTTER_HALF
// 대상 위치. 시작 위상에서 삼각파로 좌우를 오간다.
export function shutterPos(elapsed: number, phase: number, period = 1800): number {
  const t = (((elapsed / period + phase) % 1) + 1) % 1
  return t < 0.5 ? t * 2 : 2 - t * 2
}

export type SwipeDir = 'left' | 'up' | 'right'
export const SWIPE_DIRS: SwipeDir[] = ['left', 'up', 'right']
// 스와이프 방향을 가른다. 짧은 이동은 무효이다.
export function swipeDir(dx: number, dy: number, min = 30): SwipeDir | null {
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
