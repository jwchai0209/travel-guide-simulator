import { balance } from '../data/balance'

// 미니게임 전체 시계의 순수 계산이다. 놀이가 시작된 뒤 켜진 시간만 센다. 숨겨진 시간은 세지 않는다.
export const MINI_MAX_MS = balance.minigames.maxSecs * 1000
export const MINI_HIDDEN_LIMIT_MS = balance.minigames.hiddenLimitSecs * 1000

export interface Clock {
  activeMs: number
  hiddenMs: number
  // 상한에 닿았다. 놀이는 현재 상태로 끝내야 한다.
  expired: boolean
  // 화면이 너무 오래 숨겨져 건너뛰기로 처리한다.
  skipped: boolean
}

export const newClock = (): Clock => ({ activeMs: 0, hiddenMs: 0, expired: false, skipped: false })

// 시간이 dtMs 흘렀다. hidden이면 숨겨진 시간이고 아니면 놀이 시간이다. 이미 끝난 시계는 바뀌지 않는다.
export function tickClock(c: Clock, dtMs: number, hidden: boolean, maxMs = MINI_MAX_MS, hiddenLimitMs = MINI_HIDDEN_LIMIT_MS): Clock {
  if (c.expired || c.skipped || dtMs <= 0) return c
  if (hidden) {
    const hiddenMs = c.hiddenMs + dtMs
    return { ...c, hiddenMs, skipped: hiddenMs > hiddenLimitMs }
  }
  const activeMs = Math.min(maxMs, c.activeMs + dtMs)
  return { ...c, activeMs, expired: activeMs >= maxMs }
}

export const remainingSecs = (c: Clock, maxMs = MINI_MAX_MS): number => Math.max(0, (maxMs - c.activeMs) / 1000)
