import { balance } from '../data/balance'

// 탑뷰 달리기. 길은 세로 세 줄이다. 진행은 0에서 1이고 장애물 줄이 진행 위치마다 있다. 한 줄은 항상 비어 있다. 순수 계산이다.
const B = balance.runner
export const RUN_LANES = 3
export const RUN_SECS = B.secs
export const RUN_FREE_SECS = B.runSecs
export const RUN_ROWS = B.rows
export const RUN_VIEW = B.view

// 장애물 줄이다. blocked는 막힌 줄 번호이다. 최대 둘이고 항상 한 줄은 비어 있다.
export interface Row { at: number; blocked: number[] }

export function makeCourse(rnd: () => number = Math.random, rows = RUN_ROWS): Row[] {
  const out: Row[] = []
  let prevFree = 1
  for (let i = 0; i < rows; i++) {
    // 비는 줄을 먼저 정한다. 앞 줄의 빈 줄에서 한 칸 이내로 두어 피할 수 있게 한다.
    const choices = [prevFree - 1, prevFree, prevFree + 1].filter((l) => l >= 0 && l < RUN_LANES)
    const free = choices[Math.floor(rnd() * choices.length)]
    const others = [0, 1, 2].filter((l) => l !== free)
    // 막는 줄은 하나 또는 둘이다. 둘 막는 줄은 빈도를 낮춘다.
    const blocked = rnd() < B.doubleChance ? others : [others[Math.floor(rnd() * others.length)]]
    out.push({ at: ((i + 1) / (rows + 1)) * B.courseEnd, blocked })
    prevFree = free
  }
  return out
}

export interface RunState {
  // 진행(0에서 1). 1이 목적지이다.
  p: number
  lane: number
  hits: number
  // 부딪힌 뒤 느려지는 남은 시간(초)이다.
  slowLeft: number
  // 몸의 가로 위치이다. 줄 번호 사이를 연속으로 움직인다. 두 줄 사이에 있으면 양쪽 장애물에 스친다.
  x: number
  // 이미 부딪힌 줄의 번호이다. 같은 줄을 두 번 세지 않는다.
  hitRows: number[]
  // 방금 부딪혔다. 화면 효과용이다.
  hitNow: boolean
}

export const startRun = (): RunState => ({ p: 0, lane: 1, x: 1, hits: 0, slowLeft: 0, hitRows: [], hitNow: false })

export const arrived = (s: RunState): boolean => s.p >= 1

// 가려는 줄을 한 칸 옮긴다. 몸은 줄 사이를 연속으로 움직여 도착한다. 바깥은 막힌다.
export const moveLane = (s: RunState, dir: -1 | 1): RunState => ({ ...s, lane: Math.min(RUN_LANES - 1, Math.max(0, s.lane + dir)) })

// 시간이 dt초 흘렀다. 몸이 가려는 줄로 움직이고 장애물과 겹치면 부딪힌다.
// 장애물과 몸은 각각 가로와 세로 폭이 있다. 스치기만 해도 겹치면 부딪힌 것이다. 한 줄은 한 번만 센다.
export function stepRun(s: RunState, dt: number, course: Row[]): RunState {
  if (arrived(s) || dt <= 0) return { ...s, hitNow: false }
  const speed = (1 / RUN_FREE_SECS) * (s.slowLeft > 0 ? B.slowFactor : 1)
  const p = Math.min(1, s.p + speed * dt)
  const dx = s.lane - s.x
  const move = B.laneSpeed * dt
  const x = Math.abs(dx) <= move ? s.lane : s.x + Math.sign(dx) * move
  let hits = s.hits
  const hitRows = [...s.hitRows]
  let hitNow = false
  for (let i = 0; i < course.length; i++) {
    if (hitRows.includes(i) || Math.abs(course[i].at - p) >= B.obsHalfY + B.playerHalfY) continue
    if (course[i].blocked.some((l) => Math.abs(l - x) < B.obsHalfW + B.playerHalfW)) { hits++; hitNow = true; hitRows.push(i) }
  }
  const slowLeft = hitNow ? B.slowSecs : Math.max(0, s.slowLeft - dt)
  return { ...s, p, x, hits, hitRows, slowLeft, hitNow }
}

// 점수(0에서 100). 도착하면 100에서 부딪힌 횟수만큼 깎고 못 도착하면 간 거리 비율에 일정 값을 곱한다.
export function runScore(s: RunState): number {
  if (arrived(s)) return Math.max(B.arrivedFloor, 100 - s.hits * B.hitPenalty)
  return Math.round(s.p * B.partialMax)
}
