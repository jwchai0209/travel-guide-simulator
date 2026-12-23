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
export const FIND_PREVIEW_SECS = balance.seafood.previewSecs
export const FIND_HINT_SHOW_SECS = balance.seafood.hintShowSecs

// 12종 가운데 n개를 무작위로 고른다.
export function pickTargets(rnd: () => number = Math.random, n = FIND_COUNT): Seafood[] {
  const b = [...SEAFOOD]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b.slice(0, n)
}

// 누른 위치가 아직 못 찾은 대상 중 어느 것에 맞는지 돌려준다. 없으면 -1이다. 그림은 정사각형이다.
export function hitIndex(targets: Seafood[], found: boolean[], px: number, py: number, width: number, height: number): number {
  if (width <= 0 || height <= 0) return -1
  return targets.findIndex((s, i) => !found[i] && Math.hypot(px / width - s.x, py / height - s.y) <= s.radius)
}

// 점수(0에서 100). 찾은 개수가 일정 비율을 정하고 모두 찾으면 남은 시간이 나머지를 채운다.
export function findScore(found: number, total: number, leftSecs: number): number {
  if (total <= 0) return 0
  const share = balance.seafood.foundShare
  const base = (found / total) * share
  const time = found >= total ? (1 - share) * Math.min(1, Math.max(0, leftSecs / FIND_SECS)) : 0
  return Math.max(0, Math.min(100, Math.round((base + time) * 100)))
}
