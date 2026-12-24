import { describe, expect, it } from 'vitest'
import { balance } from '../data/balance'
import { RUN_FREE_SECS, RUN_LANES, RUN_ROWS, RUN_SECS, arrived, makeCourse, moveLane, runScore, startRun, stepRun } from './runner'
import type { Row } from './runner'

const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }

describe('탑뷰 달리기', () => {
  it('장애물 줄은 정해진 수이고 항상 한 줄은 비어 있으며 피할 수 있다', () => {
    for (let s = 1; s <= 200; s++) {
      const c = makeCourse(seeded(s))
      expect(c).toHaveLength(RUN_ROWS)
      // 한 줄씩 한 칸만 옮긴다고 가정해도 닿을 수 있는 줄이 항상 있다.
      let reach = new Set([1])
      for (const row of c) {
        expect(row.blocked.length).toBeGreaterThanOrEqual(1)
        expect(row.blocked.length).toBeLessThanOrEqual(RUN_LANES - 1)
        const free = [0, 1, 2].filter((l) => !row.blocked.includes(l))
        const next = new Set(free.filter((l) => [...reach].some((r) => Math.abs(r - l) <= 1)))
        expect(next.size).toBeGreaterThan(0)
        reach = next
      }
      expect(c.every((r, i) => i === 0 || r.at > c[i - 1].at)).toBe(true)
      expect(c[c.length - 1].at).toBeLessThan(1)
    }
  })

  it('줄 바꾸기는 바깥으로 나가지 않는다', () => {
    let s = startRun()
    s = moveLane(moveLane(s, -1), -1)
    expect(s.lane).toBe(0)
    s = moveLane(moveLane(moveLane(s, 1), 1), 1)
    expect(s.lane).toBe(2)
  })

  it('같은 줄에서 부딪히면 한 번만 세고 느려진다', () => {
    const course: Row[] = [{ at: 0.3, blocked: [1] }]
    let s = startRun()
    let hits = 0
    for (let i = 0; i < 400; i++) { s = stepRun(s, 0.05, course); if (s.hitNow) hits++ }
    expect(hits).toBe(1)
    expect(s.hits).toBe(1)
    expect(arrived(s)).toBe(true)
  })

  it('줄 사이를 지나가는 중에 스치기만 해도 부딪힌다', () => {
    const course: Row[] = [{ at: 0.3, blocked: [0] }]
    // 가운데 줄에서 출발해 왼쪽으로 옮기면 장애물이 있는 줄에 닿기 전에 몸이 겹친다. 가운데 줄에 머물면 피한다.
    const stay = (() => { let s = startRun(); while (!arrived(s)) s = stepRun(s, 0.02, course); return s })()
    expect(stay.hits).toBe(0)
    let s = startRun()
    s = moveLane(s, -1)
    let got = 0
    while (!arrived(s)) { s = stepRun(s, 0.02, course); got = s.hits }
    expect(got).toBe(1)
    // 옆 줄로 옮겨 가는 도중(몸이 두 줄 사이)에 장애물 줄을 스치는 경우도 센다.
    let t2 = startRun()
    t2 = { ...t2, p: 0.29, x: 0.6, lane: 0 }
    t2 = stepRun(t2, 0.1, course)
    expect(t2.hits).toBe(1)
  })

  it('피하면 부딪히지 않고 제한 시간 안에 도착한다', () => {
    const course: Row[] = [{ at: 0.3, blocked: [1] }, { at: 0.6, blocked: [0, 1] }]
    let s = moveLane(startRun(), 1)
    s = { ...s, x: s.lane }
    let t = 0
    while (!arrived(s) && t < 60) { s = stepRun(s, 0.05, course); t += 0.05 }
    expect(s.hits).toBe(0)
    expect(t).toBeLessThanOrEqual(RUN_FREE_SECS + 0.2)
    expect(RUN_FREE_SECS).toBeLessThanOrEqual(RUN_SECS)
    expect(RUN_SECS).toBeLessThanOrEqual(balance.minigames.maxSecs)
  })

  it('점수. 도착하면 100에서 깎고 못 도착하면 간 거리 비율이다', () => {
    const base = startRun()
    expect(runScore({ ...base, p: 1, hits: 0 })).toBe(100)
    expect(runScore({ ...base, p: 1, hits: 2 })).toBe(100 - 2 * balance.runner.hitPenalty)
    expect(runScore({ ...base, p: 1, hits: 20 })).toBe(balance.runner.arrivedFloor)
    expect(runScore({ ...base, p: 0.5 })).toBe(Math.round(0.5 * balance.runner.partialMax))
    expect(runScore({ ...base, p: 0 })).toBe(0)
  })
})
