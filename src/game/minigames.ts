import { balance } from '../data/balance'
import skins from '../data/miniSkins.json'
import type { Place } from '../data/types'
import { t } from '../strings'
import type { PhotoVariant } from './photoShoot'

// 미니게임은 하루 한 번 하이라이트로만 나온다. 어떤 엔진이 나올지는 판 시드로 뽑고 장소는 그림과 문구만 바꾼다(스킨).
// 시간과 점수는 임시값이다. 사진찍기는 같은 길이의 시도 5번이고 성공당 20점이다. 시도마다 첫 입력만 판정한다.
export const MINIGAME_ATTEMPTS = balance.minigames.attempts
export const MINIGAME_POINTS = balance.minigames.points

export type MiniKind = 'shutter' | 'find' | 'merge' | 'sequence' | 'puzzle' | 'run' | 'balance' | 'winding'
// 변형이다. 사진 엔진의 추적 셔터와 달리기 엔진의 연속 조향이다. 둘 다 스틱으로 한다.
export type MiniVariant = 'track' | 'steer'

// 하이라이트에 나올 수 있는 엔진이다. 한 판에 같은 엔진은 한 번이다. 새 엔진은 여기에 더한다.
// 과일 합치기는 5분 루프와 맞지 않아 별도 모드 후보로 풀에서 뺐다(2026-12-28 승인). 코드는 남아 있고 테스트 페이지에서 열 수 있다.
export const MINI_ENGINES: readonly MiniKind[] = ['shutter', 'puzzle', 'run', 'sequence', 'find', 'balance', 'winding']
// 테스트 페이지가 고르는 목록이다. 풀 밖 놀이와 변형을 포함한다.
export const MINI_ENTRIES: readonly { kind: MiniKind; variant?: MiniVariant }[] = [
  ...MINI_ENGINES.map((kind) => ({ kind })),
  { kind: 'shutter', variant: 'track' },
  { kind: 'run', variant: 'steer' },
  { kind: 'merge' },
]
// 변형 주사위이다. 사진과 달리기가 뽑힌 날 절반은 스틱 변형이다. 시드로 정해져 같은 시드는 같은 변형이다.
export const variantFor = (kind: MiniKind, roll: number): MiniVariant | undefined => (roll < 0.5 ? (kind === 'shutter' ? 'track' : kind === 'run' ? 'steer' : undefined) : undefined)

export interface MiniGame {
  // 스킨을 정하는 장소이다. 엔진은 이 장소와 상관없이 뽑힌다.
  placeId: string
  name: string
  rule: string
  kind: MiniKind
  // 시도 하나의 제한 시간(초)이다.
  secs: number
  // 순서 따라 하기의 등 그림 후보이다.
  pool?: string[]
  // 사진찍기의 움직이는 대상과 고정 배경 그림이다.
  subject?: string
  scene?: string
  // 탑뷰 달리기의 바닥과 장애물 묶음이다.
  theme?: string
  // 사진찍기 변형이다. 손님 초점과 랜드마크 초점과 지나가는 사람 피하기와 지나가는 열차이다.
  photo?: PhotoVariant
  // 스틱 변형이다. 있으면 kind 대신 이 변형의 놀이를 연다.
  variant?: MiniVariant
}

interface Skin {
  scene: string
  subject: string
  photo: PhotoVariant
  theme: string
}
const SKINS = skins as Record<string, Skin>
const DEFAULT_SKIN: Skin = { scene: '🗺️', subject: '📷', photo: 'guest', theme: 'pier' }
export const skinOf = (placeId: string): Skin => SKINS[placeId] ?? DEFAULT_SKIN

const LAMPS = ['🏮', '🎐', '🪭', '🧧', '🎎', '🪔']

// 엔진마다 제한 시간이다. 사진찍기는 시도 한 번의 시간이고 나머지는 한 판 전체이다.
const ENGINE_SECS: Record<MiniKind, number> = {
  shutter: 5,
  puzzle: balance.puzzle.secs,
  run: balance.runner.secs,
  sequence: 30,
  find: balance.seafood.secs,
  merge: 30,
  balance: balance.stick.balance.secs,
  winding: 30,
}
const VARIANT_SECS: Record<MiniVariant, number> = { track: balance.stick.tracking.secs, steer: 30 }

// 이름과 규칙 문구는 스트링 파일에서 가져온다. 키는 minigame.엔진.name 과 minigame.엔진.rule 이다.
// 사진찍기만 변형마다 규칙이 다르다. 키는 minigame.shutter.rule_변형 이다.
const RULE_KEYS: Record<PhotoVariant, string> = {
  guest: 'minigame.shutter.rule_guest',
  landmark: 'minigame.shutter.rule_landmark',
  passerby: 'minigame.shutter.rule_passerby',
  passing: 'minigame.shutter.rule_passing',
}
const NAME_KEYS: Record<MiniKind, string> = {
  shutter: 'minigame.shutter.name',
  puzzle: 'minigame.puzzle.name',
  run: 'minigame.run.name',
  sequence: 'minigame.sequence.name',
  find: 'minigame.find.name',
  merge: 'minigame.merge.name',
  balance: 'minigame.balance.name',
  winding: 'minigame.winding.name',
}
const VARIANT_NAME: Record<MiniVariant, string> = { track: 'minigame.tracking.name', steer: 'minigame.steer.name' }
const VARIANT_RULE: Record<MiniVariant, string> = { track: 'minigame.tracking.rule', steer: 'minigame.steer.rule' }
const RULE_KEY_OF: Record<Exclude<MiniKind, 'shutter'>, string> = {
  puzzle: 'minigame.puzzle.rule',
  run: 'minigame.run.rule',
  sequence: 'minigame.sequence.rule',
  find: 'minigame.find.rule',
  merge: 'minigame.merge.rule',
  balance: 'minigame.balance.rule',
  winding: 'minigame.winding.rule',
}

// 하이라이트 장소에 뽑힌 엔진을 입혀 놀이 정의를 만든다.
export function miniGameFor(kind: MiniKind, place: Place, variant?: MiniVariant): MiniGame {
  const skin = skinOf(place.id)
  if (variant === 'track' && kind === 'shutter') return { placeId: place.id, name: t(VARIANT_NAME.track), rule: t(VARIANT_RULE.track), kind, secs: VARIANT_SECS.track, subject: skin.subject, scene: skin.scene, photo: skin.photo, variant }
  if (variant === 'steer' && kind === 'run') return { placeId: place.id, name: t(VARIANT_NAME.steer), rule: t(VARIANT_RULE.steer), kind, secs: VARIANT_SECS.steer, theme: skin.theme, variant }
  const base: MiniGame = {
    placeId: place.id,
    name: t(NAME_KEYS[kind]),
    rule: kind === 'shutter' ? t(RULE_KEYS[skin.photo]) : kind === 'merge' ? t(RULE_KEY_OF.merge, { drops: balance.fruitMerge.drops, target: balance.fruitMerge.target }) : t(RULE_KEY_OF[kind]),
    kind,
    secs: ENGINE_SECS[kind],
  }
  if (kind === 'shutter') return { ...base, subject: skin.subject, scene: skin.scene, photo: skin.photo }
  if (kind === 'run') return { ...base, theme: skin.theme }
  if (kind === 'sequence') return { ...base, pool: LAMPS }
  return base
}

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

// 셔터형에서 대상이 프레임 중심에서 이 거리 안이면 성공이다. 화면 폭을 1로 본다.
export const SHUTTER_HALF = balance.minigames.shutterHalf
export const shutterHit = (pos: number) => Math.abs(pos - 0.5) <= SHUTTER_HALF
// 대상 위치. 시작 위상에서 삼각파로 좌우를 오간다.
export function shutterPos(elapsed: number, phase: number, period = balance.minigames.shutterPeriodMs): number {
  const t = (((elapsed / period + phase) % 1) + 1) % 1
  return t < 0.5 ? t * 2 : 2 - t * 2
}

export interface Round {
  // 사진찍기 시작 위상이다.
  phase: number
}

// 시도 한 번의 문제를 만든다.
export const makeRound = (rnd: () => number = Math.random): Round => ({ phase: rnd() })

// 성공 횟수를 점수(0에서 100)로 바꾼다.
export const miniScore = (hits: number) => Math.min(100, hits * MINIGAME_POINTS)
