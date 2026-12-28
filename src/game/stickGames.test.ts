import { describe, expect, it } from 'vitest'
import { balance } from '../data/balance'
import {
  STEP_SECS,
  angularDelta,
  finishTrack,
  helpFor,
  makeBalanceCourse,
  makeSteerCourse,
  makeTrackCourse,
  newBalance,
  newSteer,
  newTrack,
  newWind,
  occluded,
  scoreBalance,
  scoreSteer,
  scoreWind,
  stepBalance,
  stepSteer,
  stepTrack,
  stepWind,
  subjectAt,
  takeShot,
} from './stickGames'
import type { Help } from './stickGames'

const B = balance.stick
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const inRange = (n: number) => Number.isFinite(n) && n >= 0 && n <= 100

describe('손님의 도움', () => {
  it('신뢰가 기준 이상일 때만 놀이마다 한 가지가 붙는다', () => {
    expect(helpFor('balance', B.helpTrust - 1)).toBeNull()
    expect(helpFor('balance', B.helpTrust)?.kind).toBe('widen')
    expect(helpFor('winding', B.helpTrust)?.kind).toBe('buffer')
    expect(helpFor('tracking', 99)?.kind).toBe('widen')
    expect(helpFor('steer', 99)?.kind).toBe('buffer')
  })
})

describe('균형', () => {
  const run = (policy: (s: ReturnType<typeof newBalance>) => number, seed: number, help: Help | null = null) => {
    const c = makeBalanceCourse(seed)
    let s = newBalance()
    for (let i = 0; i < 60 * 40 && !s.over; i++) s = stepBalance(s, policy(s), c, help)
    return s
  }
  const pd = (s: { theta: number; omega: number }) => clamp(2 * s.theta + 0.9 * s.omega, -1, 1)
  it('잘 맞추면 높고 손을 놓으면 낮다', () => {
    let good = 0
    let idle = 0
    for (let seed = 1; seed <= 30; seed++) {
      good += scoreBalance(run(pd, seed))
      idle += scoreBalance(run(() => 0, seed))
    }
    expect(good / 30).toBeGreaterThan(75)
    expect(idle / 30).toBeLessThan(35)
  })
  it('점수는 항상 0에서 100이고 시간이 다 되면 끝난다', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = run(pd, seed)
      expect(inRange(scoreBalance(s))).toBe(true)
      expect(s.over).toBe(true)
      expect(s.t).toBeLessThanOrEqual(B.balance.secs + STEP_SECS)
    }
  })
  it('같은 시드와 입력은 같은 결과이다', () => {
    expect(run(pd, 7)).toEqual(run(pd, 7))
  })
  it('손님의 도움은 안전 구간을 넓혀 점수가 낮아지지 않는다', () => {
    const help = helpFor('balance', 99)
    let a = 0
    let b = 0
    for (let seed = 1; seed <= 30; seed++) {
      const noisy = (s: { theta: number; omega: number }) => clamp(1.2 * s.theta + 0.4 * s.omega, -1, 1)
      a += scoreBalance(run(noisy, seed, null))
      b += scoreBalance(run(noisy, seed, help))
    }
    expect(b).toBeGreaterThanOrEqual(a)
  })
  it('입력이 극단이어도 숫자가 깨지지 않는다', () => {
    const s = run(() => 1e9, 3)
    expect(Number.isFinite(s.theta)).toBe(true)
    expect(inRange(scoreBalance(s))).toBe(true)
  })
})

describe('줄 감기', () => {
  const run = (omega: number, help: Help | null = null, seconds = 40) => {
    let s = newWind()
    for (let i = 0; i < 60 * seconds && !s.over; i++) s = stepWind(s, omega, help)
    return s
  }
  it('알맞은 속도로 감으면 끝까지 감고 높은 점수이다', () => {
    const s = run(6.5)
    expect(s.p).toBe(100)
    expect(s.slips).toBe(0)
    expect(scoreWind(s)).toBeGreaterThanOrEqual(95)
    expect(s.t).toBeLessThan(20)
  })
  it('너무 빨리 감으면 줄이 풀려 점수가 낮고 쉬면 0이다', () => {
    const fast = run(14, null, 30)
    expect(fast.slips).toBeGreaterThan(0)
    expect(scoreWind(fast)).toBeLessThan(scoreWind(run(6.5)))
    expect(scoreWind(run(0, null, 5))).toBe(0)
  })
  it('시간이 끝나면 감은 만큼 부분 점수이다', () => {
    const s = run(6.5, null, 5)
    expect(s.over).toBe(false)
    expect(scoreWind(s)).toBeGreaterThan(0)
    expect(scoreWind(s)).toBeLessThan(100)
  })
  it('손님의 도움은 첫 풀림을 한 번 봐준다', () => {
    const help = helpFor('winding', 99)
    const without = run(14, null, 4)
    const withHelp = run(14, help, 4)
    expect(withHelp.slips).toBeLessThanOrEqual(without.slips)
    expect(withHelp.forgiven).toBe(true)
  })
  it('각도 변화는 한 바퀴를 넘어도 짧은 쪽으로 접는다', () => {
    expect(angularDelta(3.0, -3.0)).toBeCloseTo(2 * Math.PI - 6, 5)
    expect(Math.abs(angularDelta(0, 1))).toBeCloseTo(1, 5)
  })
  it('점수는 항상 0에서 100이다', () => {
    for (const w of [0, 1, 6.5, 9, 14, 60]) expect(inRange(scoreWind(run(w, null, 10)))).toBe(true)
  })
})

describe('추적 셔터', () => {
  const follow = (seed: number, help: Help | null, shoot: boolean) => {
    const c = makeTrackCourse(seed)
    let s = newTrack()
    for (let i = 0; i < 60 * 30 && !s.over; i++) {
      const sub = subjectAt(c, s.t)
      s = stepTrack(s, { x: clamp((sub.x - s.aim.x) * 6, -1, 1), y: clamp((sub.y - s.aim.y) * 6, -1, 1) }, c, help)
      if (shoot && s.lock >= 1 && !occluded(c, s.t)) s = takeShot(s, c, help)
    }
    return { s, c }
  }
  it('따라가서 찍으면 높고 한 장도 못 찍어도 부분 점수가 있다', () => {
    let good = 0
    let none = 0
    for (let seed = 1; seed <= 20; seed++) {
      const a = follow(seed, null, true)
      good += finishTrack(a.s, a.c, null)
      const b = follow(seed, null, false)
      none += finishTrack(b.s, b.c, null)
      expect(inRange(finishTrack(a.s, a.c, null))).toBe(true)
      expect(inRange(finishTrack(b.s, b.c, null))).toBe(true)
    }
    expect(good / 20).toBeGreaterThan(75)
    expect(none / 20).toBeLessThan(good / 20)
  })
  it('가만히 있으면 낮다', () => {
    const c = makeTrackCourse(3)
    let s = newTrack()
    for (let i = 0; i < 60 * 25 && !s.over; i++) s = stepTrack(s, { x: 0, y: 0 }, c, null)
    expect(finishTrack(s, c, null)).toBeLessThan(60)
  })
  it('세 장을 찍으면 끝나고 가장 좋은 한 장이 점수이다', () => {
    const c = makeTrackCourse(5)
    let s = newTrack()
    s = stepTrack(s, { x: 0, y: 0 }, c, null)
    s = takeShot(s, c, null)
    s = takeShot(s, c, null)
    expect(s.over).toBe(false)
    s = takeShot(s, c, null)
    expect(s.over).toBe(true)
    expect(finishTrack(s, c, null)).toBe(s.best)
  })
  it('손님의 도움은 잠금 반경을 넓힌다', () => {
    const c = makeTrackCourse(9)
    let a = newTrack()
    let b = newTrack()
    const help = helpFor('tracking', 99)
    for (let i = 0; i < 60 * 3; i++) {
      a = stepTrack(a, { x: 0.2, y: 0 }, c, null)
      b = stepTrack(b, { x: 0.2, y: 0 }, c, help)
    }
    expect(b.lock).toBeGreaterThanOrEqual(a.lock)
  })
})

describe('연속 조향', () => {
  const dodge = (s: ReturnType<typeof newSteer>) => {
    const next = s.obstacles.find((o) => !o.hit && o.y > s.d - 1 && o.y - s.d < 14)
    if (!next) return clamp((0.5 - s.x) * 3, -1, 1)
    const away = next.x >= 0.5 ? 0.15 : 0.85
    return clamp((away - s.x) * 5, -1, 1)
  }
  const run = (seed: number, policy: (s: ReturnType<typeof newSteer>) => number, help: Help | null = null) => {
    let s = newSteer(makeSteerCourse(seed))
    for (let i = 0; i < 60 * 60 && !s.over; i++) s = stepSteer(s, policy(s), help)
    return s
  }
  it('피하며 가면 높고 곧장 가면 부딪혀 낮아진다', () => {
    let good = 0
    let straight = 0
    for (let seed = 1; seed <= 20; seed++) {
      good += scoreSteer(run(seed, dodge))
      straight += scoreSteer(run(seed, () => 0))
    }
    expect(good / 20).toBeGreaterThan(70)
    expect(straight / 20).toBeLessThan(good / 20)
    expect(straight / 20).toBeGreaterThan(20)
  })
  it('끝까지 가며 시간 안에 도착한다', () => {
    const s = run(4, dodge)
    expect(s.over).toBe(true)
    expect(s.d).toBe(B.steer.length)
    expect(s.finishedAt!).toBeLessThan(B.steer.slowCap)
  })
  it('부딪혀도 끝나지 않고 진행 거리만큼 부분 점수가 있다', () => {
    let s = newSteer(makeSteerCourse(2))
    for (let i = 0; i < 60 * 8; i++) s = stepSteer(s, 0, null)
    expect(s.over).toBe(false)
    expect(inRange(scoreSteer(s))).toBe(true)
    expect(scoreSteer(s)).toBeGreaterThan(0)
  })
  it('손님의 도움은 첫 접촉을 한 번 봐준다', () => {
    const help = helpFor('steer', 99)
    const a = run(6, () => 0, null)
    const b = run(6, () => 0, help)
    expect(b.hits).toBeLessThanOrEqual(a.hits)
    expect(b.forgiven).toBe(a.hits > 0)
  })
  it('같은 시드는 같은 코스이고 시드마다 다르다', () => {
    expect(makeSteerCourse(5)).toEqual(makeSteerCourse(5))
    expect(makeSteerCourse(5)).not.toEqual(makeSteerCourse(6))
  })
})
