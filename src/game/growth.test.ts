import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ACHIEVEMENTS, MAX_LEVEL, applyRun, balanceCap, emptyProfile, gradeRank, levelOf, reputationAvg, reputationTrend, xpGain, xpToNext } from './growth'
import type { Profile, RunFacts } from './growth'
import { PROFILE_KEY, clearProfile, loadProfile, parseProfile, recordRun } from './profile'
import { GRADE_CUTS } from './settlement'
import type { Grade } from './settlement'

const cuts = GRADE_CUTS as [Grade, number][]

let n = 0
const facts = (over: Partial<RunFacts> = {}): RunFacts => ({
  key: `k${++n}`,
  at: `2026-12-23T00:00:${String(n % 60).padStart(2, '0')}Z`,
  guestId: 'family',
  hidden: false,
  grade: 'B',
  score: 60,
  fee: 54000,
  allRequired: false,
  clean: false,
  events: [],
  bestMini: 0,
  ...over,
})

function fakeStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() { return map.size },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => { map.delete(k) },
    setItem: (k, v) => { map.set(k, String(v)) },
  }
}

describe('레벨과 경험치', () => {
  it('레벨 n에서 n+1로 가는 데 50 더하기 10 곱하기 n이 든다', () => {
    expect(xpToNext(1)).toBe(60)
    expect(xpToNext(10)).toBe(150)
  })

  it('레벨 30까지 합계는 5,800이고 최대 레벨에서 멈춘다', () => {
    expect(levelOf(0)).toEqual({ level: 1, into: 0, need: 60 })
    expect(levelOf(59).level).toBe(1)
    expect(levelOf(60).level).toBe(2)
    expect(levelOf(5799).level).toBe(29)
    expect(levelOf(5800).level).toBe(MAX_LEVEL)
    expect(levelOf(99999)).toEqual({ level: MAX_LEVEL, into: 0, need: 0 })
  })

  it('경험치는 등급이 높을수록 많고 같은 등급에서 점수가 높으면 최대 10퍼센트 더한다', () => {
    const xp = (g: Grade, s: number) => xpGain(g, s, cuts)
    expect(xp('S', 100)).toBe(100)
    expect(xp('A', 72)).toBe(70)
    expect(xp('A', 99)).toBeGreaterThan(70)
    expect(xp('A', 99)).toBeLessThanOrEqual(77)
    expect(xp('F', 0)).toBe(5)
    expect(xp('F', 17)).toBe(5)
    expect(xp('B', 60)).toBeGreaterThan(xp('C', 45))
  })

  it('잔액 상한은 레벨마다 오른다', () => {
    expect(balanceCap(1)).toBe(400000)
    expect(balanceCap(30)).toBe(3300000)
  })
})

describe('판 반영', () => {
  it('판을 반영하면 경험치와 잔액과 기록이 쌓인다', () => {
    const r = applyRun(emptyProfile(), facts({ grade: 'A', score: 80, fee: 70000 }), cuts)
    expect(r.applied).toBe(true)
    expect(r.profile.runs).toBe(1)
    expect(r.profile.xp).toBeGreaterThanOrEqual(70)
    expect(r.profile.balance).toBe(70000)
    expect(r.profile.records).toHaveLength(1)
    expect(r.profile.gradeCounts.A).toBe(1)
    expect(reputationAvg(r.profile)).toBe(80)
  })

  it('같은 판은 두 번 반영하지 않는다', () => {
    const f = facts()
    const first = applyRun(emptyProfile(), f, cuts)
    const again = applyRun(first.profile, f, cuts)
    expect(again.applied).toBe(false)
    expect(again.profile).toBe(first.profile)
    expect(again.profile.runs).toBe(1)
  })

  it('잔액은 상한을 넘지 않고 넘친 몫은 받지 못한다', () => {
    let p: Profile = { ...emptyProfile(), balance: balanceCap(1) - 10000 }
    const r = applyRun(p, facts({ fee: 54000 }), cuts)
    p = r.profile
    expect(p.balance).toBeLessThanOrEqual(balanceCap(levelOf(p.xp).level))
    expect(r.last.feeKept).toBeLessThan(54000)
    expect(r.last.fee).toBe(54000)
  })

  it('판 기록은 최근 20판만 남는다', () => {
    let p = emptyProfile()
    for (let i = 0; i < 30; i++) p = applyRun(p, facts(), cuts).profile
    expect(p.runs).toBe(30)
    expect(p.records).toHaveLength(20)
  })

  it('평판 추세는 최근 판이 누적 평균보다 높으면 오름이다', () => {
    let p = emptyProfile()
    for (let i = 0; i < 10; i++) p = applyRun(p, facts({ score: 40, grade: 'C' }), cuts).profile
    expect(reputationTrend(p)).toBe('flat')
    for (let i = 0; i < 5; i++) p = applyRun(p, facts({ score: 90, grade: 'A' }), cuts).profile
    expect(reputationTrend(p)).toBe('up')
    for (let i = 0; i < 10; i++) p = applyRun(p, facts({ score: 5, grade: 'F' }), cuts).profile
    expect(reputationTrend(p)).toBe('down')
    expect(reputationTrend(emptyProfile())).toBeNull()
  })
})

describe('업적', () => {
  it('업적 목록은 식별자가 겹치지 않고 모든 조건 종류를 안다', () => {
    const ids = ACHIEVEMENTS.map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const a of ACHIEVEMENTS) {
      expect(a.name.length).toBeGreaterThan(0)
      expect(a.desc.length).toBeGreaterThan(0)
      expect(a.xp).toBeGreaterThan(0)
    }
    const known = ['runs', 'grade_count', 'grade_streak', 'avg_reputation', 'recover', 'guest_types', 'hidden_guest', 'all_required', 'rare_event', 'events_seen', 'mini_perfect', 'clean_run']
    for (const a of ACHIEVEMENTS) expect(known).toContain(a.cond.type)
  })

  it('판 수와 등급 횟수와 연속 기록 업적이 열린다', () => {
    let p = emptyProfile()
    let opened: string[] = []
    for (let i = 0; i < 10; i++) {
      const r = applyRun(p, facts({ grade: 'B', score: 60 }), cuts)
      p = r.profile
      opened = [...opened, ...r.last.achievements]
    }
    expect(opened).toContain('runs-10')
    expect(opened).toContain('streak-b5')
    expect(opened).not.toContain('first-a')
    const r = applyRun(p, facts({ grade: 'A', score: 80 }), cuts)
    expect(r.last.achievements).toContain('first-a')
    // 한 번 열린 업적은 다시 열리지 않는다.
    expect(applyRun(r.profile, facts({ grade: 'A', score: 80 }), cuts).last.achievements).not.toContain('first-a')
  })

  it('실패 다음 판의 회복과 괴짜 손님과 희소 이벤트와 미니게임 만점과 취향 업적이 열린다', () => {
    let p = applyRun(emptyProfile(), facts({ grade: 'F', score: 5 }), cuts).profile
    const r = applyRun(p, facts({ grade: 'A', score: 80, hidden: true, guestId: 'riddle', allRequired: true, bestMini: 100, events: [{ id: 'x', tier: 'rare' }, { id: 'y', tier: 'veryRare' }], clean: true }), cuts)
    p = r.profile
    for (const id of ['comeback', 'meet-hidden', 'rare-first', 'veryrare-first', 'mini-perfect', 'all-must', 'clean-run']) expect(r.last.achievements).toContain(id)
    expect(p.eventsSeen).toEqual(['x', 'y'])
  })

  it('세 손님 유형 모두에게 A를 받으면 열린다. 혼자 여행자 남녀는 한 유형이다', () => {
    let p = emptyProfile()
    p = applyRun(p, facts({ guestId: 'family', grade: 'A', score: 80 }), cuts).profile
    p = applyRun(p, facts({ guestId: 'couple', grade: 'S', score: 100 }), cuts).profile
    const r = applyRun(p, facts({ guestId: 'solo-f', grade: 'A', score: 75 }), cuts)
    expect(r.last.achievements).toContain('all-guests-a')
  })

  it('이벤트 도감 업적은 서로 다른 이벤트 수로 센다', () => {
    let p = emptyProfile()
    for (let i = 0; i < 4; i++) p = applyRun(p, facts({ events: Array.from({ length: 6 }, (_x, k) => ({ id: `e${i}-${k}`, tier: 'positive1' })) }), cuts).profile
    expect(p.eventsSeen).toHaveLength(24)
    expect(Object.keys(p.achievements)).toContain('events-20')
    p = applyRun(p, facts({ events: [{ id: 'e0-0', tier: 'positive1' }] }), cuts).profile
    expect(p.eventsSeen).toHaveLength(24)
  })

  it('등급 순위는 F가 가장 낮고 S가 가장 높다', () => {
    expect(gradeRank('F')).toBe(0)
    expect(gradeRank('S')).toBe(5)
  })
})

describe('프로필 저장', () => {
  beforeEach(() => { vi.stubGlobal('localStorage', fakeStorage()); clearProfile() })
  afterEach(() => { vi.unstubAllGlobals() })

  it('저장하고 읽으면 같은 프로필이다', () => {
    const r = recordRun(facts({ grade: 'A', score: 80, fee: 70000 }))
    expect(r.applied).toBe(true)
    const back = loadProfile()
    expect(back.runs).toBe(1)
    expect(back.balance).toBe(70000)
    expect(JSON.parse(localStorage.getItem(PROFILE_KEY)!).v).toBe(1)
  })

  it('같은 판을 다시 반영해도 한 번만 센다', () => {
    const f = facts()
    recordRun(f)
    expect(recordRun(f).applied).toBe(false)
    expect(loadProfile().runs).toBe(1)
  })

  it('깨진 저장은 빈 프로필로 시작한다', () => {
    localStorage.setItem(PROFILE_KEY, '{"v":1,"xp":"x"}')
    expect(parseProfile(localStorage.getItem(PROFILE_KEY))).toBeNull()
    expect(loadProfile().runs).toBe(0)
    localStorage.setItem(PROFILE_KEY, 'not json')
    expect(loadProfile().xp).toBe(0)
  })
})
