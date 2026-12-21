import { balance } from '../data/balance'
import coords from '../../assets/minigame-resources/seafood-find/coordinates.json'

export interface Seafood {
  name: string
  x: number
  y: number
  radius: number
}

export const SEAFOOD: Seafood[] = coords
export const FIND_COUNT = balance.seafood.count
export const FIND_SECS = balance.seafood.secs
export const FIND_WRONG_PENALTY = balance.seafood.wrongPenalty
export const FIND_HINT_AFTER = balance.seafood.hintAfter

// 12종 가운데 n개를 무작위로 고른다.
export function pickTargets(rnd: () => number = Math.random, n = FIND_COUNT): Seafood[] {
  const b = [...SEAFOOD]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b.slice(0, n)
}

// 누른 위치를 그림 크기 기준 0에서 1로 환산해 판정한다. 그림은 정사각형이다.
export function isHit(target: Seafood, px: number, py: number, width: number, height: number): boolean {
  if (width <= 0 || height <= 0) return false
  return Math.hypot(px / width - target.x, py / height - target.y) <= target.radius
}

// 남은 시간을 점수(0에서 100)로 바꾼다.
export const findScore = (leftSecs: number) => Math.max(0, Math.min(100, Math.round((leftSecs / FIND_SECS) * 100)))
