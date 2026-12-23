import { balance } from '../data/balance'
import achievementData from '../data/achievements.json'
import type { Grade } from './settlement'

// 성장. 판마다 평판 기록이 남고 기록으로 경험치와 가이드비와 업적이 쌓인다. 값은 balance.json 의 growth 와 settlement.fee 에 있다.
// 이 모듈은 순수 계산이다. 저장은 profile.ts 가 한다.
export const GRADES: Grade[] = ['F', 'D', 'C', 'B', 'A', 'S']
export const gradeRank = (g: Grade): number => GRADES.indexOf(g)

const G = balance.growth
export const MAX_LEVEL = G.maxLevel
export const XP_BY_GRADE: Record<Grade, number> = G.xpByGrade

// 레벨 n에서 n+1로 가는 데 필요한 경험치이다.
export const xpToNext = (level: number): number => G.levelBase + G.levelStep * level

// 누적 경험치로 레벨과 진행도를 구한다. 최대 레벨이면 need가 0이다.
export function levelOf(xp: number): { level: number; into: number; need: number } {
  let level = 1
  let left = Math.max(0, xp)
  while (level < MAX_LEVEL && left >= xpToNext(level)) {
    left -= xpToNext(level)
    level++
  }
  return { level, into: level >= MAX_LEVEL ? 0 : left, need: level >= MAX_LEVEL ? 0 : xpToNext(level) }
}

// 한 판의 경험치이다. 등급별 기본값에 같은 등급 안의 점수 위치만큼 최대 10퍼센트를 더한다. 등급 구간이 없으면 더하지 않는다.
export function xpGain(grade: Grade, score: number, cuts: [Grade, number][]): number {
  const base = XP_BY_GRADE[grade]
  const i = cuts.findIndex(([g]) => g === grade)
  const lower = cuts[i]?.[1]
  const upper = i > 0 ? cuts[i - 1][1] : undefined
  if (lower === undefined || !Number.isFinite(lower) || upper === undefined || upper <= lower) return base
  const frac = Math.min(1, Math.max(0, (score - lower) / (upper - lower)))
  return Math.round(base * (1 + G.xpScoreBonus * frac))
}

// 가이드비 잔액의 상한이다. 레벨마다 오른다.
export const balanceCap = (level: number): number => G.balanceCapBase + G.balanceCapPerLevel * level

export interface ProfileRun {
  at: string
  guestId: string
  hidden: boolean
  grade: Grade
  score: number
  fee: number
  xp: number
}

// 한 판이 끝날 때 모아 두는 사실이다. 업적 조건이 읽는다.
export interface RunFacts {
  key: string
  at: string
  guestId: string
  hidden: boolean
  grade: Grade
  score: number
  fee: number
  // 손님이 마음에 둔 곳을 모두 일정에 넣었는지.
  allRequired: boolean
  // 체력이 바닥난 날이 없고 예산을 넘기지 않았는지.
  clean: boolean
  // 만난 이벤트 식별자와 단계이다.
  events: { id: string; tier: string }[]
  // 미니게임에서 받은 가장 높은 점수이다. 하지 않았으면 0이다.
  bestMini: number
}

export interface Profile {
  v: number
  xp: number
  balance: number
  runs: number
  scoreSum: number
  gradeCounts: Record<Grade, number>
  // 손님 유형(가족과 커플과 혼자)별 받은 가장 높은 등급이다.
  guestBest: Record<string, Grade>
  allRequiredRuns: number
  hiddenMet: number
  records: ProfileRun[]
  // 업적 식별자와 연 시각이다.
  achievements: Record<string, string>
  // 만난 이벤트 도감이다. 식별자 목록이다.
  eventsSeen: string[]
  // 만난 이벤트 단계별 횟수이다. 희소와 매우 희소를 센다.
  tierSeen: Record<string, number>
  lastKey: string | null
  last: LastGain | null
}

export interface LastGain {
  key: string
  xp: number
  xpBonus: number
  levelBefore: number
  levelAfter: number
  fee: number
  feeKept: number
  balanceAfter: number
  cap: number
  achievements: string[]
}

export const emptyProfile = (): Profile => ({
  v: 1,
  xp: 0,
  balance: 0,
  runs: 0,
  scoreSum: 0,
  gradeCounts: { S: 0, A: 0, B: 0, C: 0, D: 0, F: 0 },
  guestBest: {},
  allRequiredRuns: 0,
  hiddenMet: 0,
  records: [],
  achievements: {},
  eventsSeen: [],
  tierSeen: {},
  lastKey: null,
  last: null,
})

export type Cond =
  | { type: 'runs'; n: number }
  | { type: 'grade_count'; min: Grade; n: number }
  | { type: 'grade_streak'; min: Grade; n: number }
  | { type: 'avg_reputation'; min: number; runs: number }
  | { type: 'recover'; from: Grade; to: Grade }
  | { type: 'guest_types'; min: Grade }
  | { type: 'hidden_guest' }
  | { type: 'all_required'; n: number }
  | { type: 'rare_event'; tier: string }
  | { type: 'events_seen'; n: number }
  | { type: 'mini_perfect' }
  | { type: 'clean_run'; min: Grade }

export interface Achievement {
  id: string
  group: string
  name: string
  desc: string
  cond: Cond
  xp: number
}
export const ACHIEVEMENTS = achievementData as Achievement[]

// 손님 식별자를 유형으로 묶는다. 혼자 여행자 남녀는 한 유형이다.
export const guestGroup = (id: string): string => (id.startsWith('solo') ? 'solo' : id)
export const NORMAL_GROUPS = ['family', 'couple', 'solo']

// 누적 평균 점수이다. 판이 없으면 null이다.
export const reputationAvg = (p: Profile): number | null => (p.runs > 0 ? Math.round(p.scoreSum / p.runs) : null)

// 최근 판들의 평균과 누적 평균을 비교한 추세이다. 판이 모자라면 null이다.
export function reputationTrend(p: Profile): 'up' | 'down' | 'flat' | null {
  const w = G.trendWindow
  if (p.runs <= w || p.records.length < w) return null
  const recent = p.records.slice(-w).reduce((a, r) => a + r.score, 0) / w
  const diff = recent - p.scoreSum / p.runs
  return diff >= G.trendDelta ? 'up' : diff <= -G.trendDelta ? 'down' : 'flat'
}

const meets = (p: Profile, c: Cond): boolean => {
  switch (c.type) {
    case 'runs': return p.runs >= c.n
    case 'grade_count': return GRADES.filter((g) => gradeRank(g) >= gradeRank(c.min)).reduce((a, g) => a + p.gradeCounts[g], 0) >= c.n
    case 'grade_streak': {
      let streak = 0
      for (let i = p.records.length - 1; i >= 0 && gradeRank(p.records[i].grade) >= gradeRank(c.min); i--) streak++
      return streak >= c.n
    }
    case 'avg_reputation': return p.runs >= c.runs && p.scoreSum / p.runs >= c.min
    case 'recover': {
      const r = p.records
      return r.length >= 2 && r[r.length - 2].grade === c.from && gradeRank(r[r.length - 1].grade) >= gradeRank(c.to)
    }
    case 'guest_types': return NORMAL_GROUPS.every((g) => p.guestBest[g] !== undefined && gradeRank(p.guestBest[g]) >= gradeRank(c.min))
    case 'hidden_guest': return p.hiddenMet >= 1
    case 'all_required': return p.allRequiredRuns >= c.n
    case 'rare_event': return (p.tierSeen[c.tier] ?? 0) >= 1
    case 'events_seen': return p.eventsSeen.length >= c.n
    case 'mini_perfect': return (p.tierSeen.miniPerfect ?? 0) >= 1
    case 'clean_run': return (p.tierSeen[`clean:${c.min}`] ?? 0) >= 1
  }
}

// 한 판을 프로필에 반영한다. 같은 판(key)은 두 번 반영하지 않는다. 새 프로필과 이번 변화를 돌려준다.
export function applyRun(prev: Profile, f: RunFacts, cuts: [Grade, number][], achievements: Achievement[] = ACHIEVEMENTS): { profile: Profile; last: LastGain; applied: boolean } {
  if (prev.lastKey === f.key && prev.last) return { profile: prev, last: prev.last, applied: false }
  const levelBefore = levelOf(prev.xp).level
  const p: Profile = {
    ...prev,
    gradeCounts: { ...prev.gradeCounts },
    guestBest: { ...prev.guestBest },
    tierSeen: { ...prev.tierSeen },
    achievements: { ...prev.achievements },
    records: [...prev.records],
    eventsSeen: [...prev.eventsSeen],
  }
  const xp = xpGain(f.grade, f.score, cuts)
  p.runs += 1
  p.scoreSum += f.score
  p.gradeCounts[f.grade] += 1
  const grp = guestGroup(f.guestId)
  if (p.guestBest[grp] === undefined || gradeRank(f.grade) > gradeRank(p.guestBest[grp])) p.guestBest[grp] = f.grade
  if (f.allRequired) p.allRequiredRuns += 1
  if (f.hidden) p.hiddenMet += 1
  for (const e of f.events) {
    if (!p.eventsSeen.includes(e.id)) p.eventsSeen.push(e.id)
    if (e.tier === 'rare' || e.tier === 'veryRare') p.tierSeen[e.tier] = (p.tierSeen[e.tier] ?? 0) + 1
  }
  if (f.bestMini >= 100) p.tierSeen.miniPerfect = (p.tierSeen.miniPerfect ?? 0) + 1
  if (f.clean) for (const g of GRADES) if (gradeRank(f.grade) >= gradeRank(g)) p.tierSeen[`clean:${g}`] = (p.tierSeen[`clean:${g}`] ?? 0) + 1
  p.records.push({ at: f.at, guestId: f.guestId, hidden: f.hidden, grade: f.grade, score: f.score, fee: f.fee, xp })
  if (p.records.length > G.recordsKeep) p.records.splice(0, p.records.length - G.recordsKeep)

  // 업적. 한 번 열리면 남는다. 업적 경험치가 레벨을 올려 다른 조건이 열릴 수 있어 변화가 없을 때까지 본다.
  const opened: string[] = []
  let bonus = 0
  for (let pass = 0; pass < 3; pass++) {
    let any = false
    for (const a of achievements) {
      if (p.achievements[a.id] || !meets(p, a.cond)) continue
      p.achievements[a.id] = f.at
      opened.push(a.id)
      bonus += a.xp
      any = true
    }
    if (!any) break
  }
  p.xp = prev.xp + xp + bonus
  const levelAfter = levelOf(p.xp).level
  const cap = balanceCap(levelAfter)
  const room = Math.max(0, cap - prev.balance)
  const kept = Math.min(f.fee, room)
  p.balance = prev.balance + kept
  const last: LastGain = { key: f.key, xp, xpBonus: bonus, levelBefore, levelAfter, fee: f.fee, feeKept: kept, balanceAfter: p.balance, cap, achievements: opened }
  p.lastKey = f.key
  p.last = last
  return { profile: p, last, applied: true }
}
