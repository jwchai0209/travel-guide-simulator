import { balance } from '../data/balance'
// 회차 수 저장. 시작하기를 누를 때마다 1씩 늘고 브라우저 저장소에 남는다. 저장소를 쓸 수 없으면 이번 접속 동안만 센다.
const KEY = 'travel-guide-simulator.rounds'
// 이 회차까지는 손님 예산이 넉넉하게 나온다.
export const GENEROUS_ROUNDS = balance.rounds.generousRounds

let memory = 0

export function loadRounds(): number {
  try {
    const n = Number(localStorage.getItem(KEY))
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : memory
  } catch {
    return memory
  }
}

// 새 판을 시작한다. 늘어난 회차를 돌려준다.
export function startRound(): number {
  const next = Math.max(loadRounds(), memory) + 1
  memory = next
  try {
    localStorage.setItem(KEY, String(next))
  } catch {
    // 저장소를 쓸 수 없으면 메모리 값만 쓴다.
  }
  return next
}

export const isGenerousRound = (round: number) => round <= GENEROUS_ROUNDS
