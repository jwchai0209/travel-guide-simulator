import { balance } from '../data/balance'
import { hashSeed, mulberry32 } from './rng'

// 가상 스틱 놀이 네 종의 순수 계산이다. 화면은 입력만 모아 이 함수에 넘기고 그려 준다.
// 같은 시드와 같은 입력 열은 같은 결과를 낸다. 모든 점수는 0에서 100이고 실패로 끝나지 않으며 시간이 끝나면 부분 점수가 나온다.
const B = balance.stick

// 한 걸음의 길이(초)이다. 화면 속도와 상관없이 같은 간격으로 계산한다.
export const STEP_SECS = 1 / 60

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

// 손님의 도움이다. 신뢰가 기준 이상이면 놀이마다 도움이 한 가지 붙는다. 점수에 곱하지 않고 놀이 환경만 바꾼다.
export type HelpKind = 'widen' | 'buffer'
export interface Help {
  kind: HelpKind
  // 문구 키이다. 결과 화면에 보인다.
  key: string
}
export const HELP_OF = { balance: 'widen', winding: 'buffer', tracking: 'widen', steer: 'buffer' } as const
export type StickGame = keyof typeof HELP_OF
export const helpFor = (game: StickGame, trust: number): Help | null =>
  trust >= B.helpTrust ? { kind: HELP_OF[game], key: `minigame.stick.help.${game}` } : null

export const playSeed = (seed: number, day: number, placeId: string): number => hashSeed(`${seed >>> 0}:${day}:${placeId}`)

// ───────── 균형. 흔들리는 쟁반 ─────────
export interface BalanceState {
  t: number
  theta: number
  omega: number
  drops: number
  safeTime: number
  streak: number
  bestStreak: number
  over: boolean
}
export const newBalance = (): BalanceState => ({ t: 0, theta: 0, omega: 0, drops: 0, safeTime: 0, streak: 0, bestStreak: 0, over: false })

// 외란은 시드로 정한 위상의 사인파 합이다. 시간만 있으면 계산된다.
export interface BalanceCourse {
  p1: number
  p2: number
  p3: number
}
export const makeBalanceCourse = (seed: number): BalanceCourse => {
  const r = mulberry32(seed)
  return { p1: r() * 6.28, p2: r() * 6.28, p3: r() * 6.28 }
}
export const windAt = (c: BalanceCourse, t: number): number =>
  B.balance.disturbance * (0.55 * Math.sin(1.1 * t + c.p1) + 0.3 * Math.sin(2.3 * t + c.p2) + 0.15 * Math.sin(4.1 * t + c.p3))
export const balanceSafe = (help: Help | null) => B.balance.safe * (help?.kind === 'widen' ? 1 + B.balance.helpSafeBonus : 1)

// u 는 스틱 가로 값(-1에서 1)이다. 쟁반은 가만히 두면 저절로 기울고 외란이 민다. 스틱 반대쪽으로 힘을 준다.
export function stepBalance(s: BalanceState, u: number, c: BalanceCourse, help: Help | null, dt = STEP_SECS): BalanceState {
  if (s.over) return s
  const k = B.balance
  const alpha = k.unstable * s.theta + windAt(c, s.t) - k.gain * clamp(u, -1, 1) - k.damping * s.omega
  let omega = s.omega + alpha * dt
  let theta = s.theta + omega * dt
  let drops = s.drops
  if (Math.abs(theta) >= k.limit) {
    // 물건 하나가 떨어지고 쟁반이 바로 서서 이어 간다.
    drops += 1
    theta = 0
    omega = 0
  }
  const safe = Math.abs(theta) <= balanceSafe(help)
  const streak = safe ? s.streak + dt : 0
  const t = s.t + dt
  return { t, theta, omega, drops, safeTime: s.safeTime + (safe ? dt : 0), streak, bestStreak: Math.max(s.bestStreak, streak), over: drops >= k.maxDrops || t >= k.secs }
}
// 안전 구간에 머문 시간 비율 80퍼센트와 가장 길게 이어 간 구간 20퍼센트이다. 끝난 시각 기준이 아니라 놀이 전체 길이 기준이라 일찍 쓰러지면 낮다.
export const scoreBalance = (s: BalanceState): number =>
  Math.round(100 * clamp(0.8 * (s.safeTime / B.balance.secs) + 0.2 * (s.bestStreak / B.balance.secs), 0, 1))

// ───────── 줄 감기 ─────────
export interface WindState {
  t: number
  // 감은 양이다. 0에서 100.
  p: number
  // 장력이다. 0에서 1.2.
  tension: number
  // 부드럽게 다듬은 각속도(라디안 매초)이다.
  omega: number
  slips: number
  // 도움으로 한 번 봐준 횟수이다.
  forgiven: boolean
  over: boolean
}
export const newWind = (): WindState => ({ t: 0, p: 0, tension: 0, omega: 0, slips: 0, forgiven: false, over: false })

// omegaIn 은 이번 걸음의 각속도이다. 쉬면 0이다. 장력이 한계를 넘으면 줄이 풀려 감은 양이 줄고 장력이 내려간다. 끊기지는 않는다.
export function stepWind(s: WindState, omegaIn: number, help: Help | null, dt = STEP_SECS): WindState {
  if (s.over) return s
  const k = B.winding
  const omega = s.omega + (Math.abs(omegaIn) - s.omega) * Math.min(1, dt / 0.08)
  const target = Math.min(1.2, omega / k.omegaMax)
  let tension = s.tension + (target - s.tension) * Math.min(1, dt / k.lag)
  let p = s.p
  let slips = s.slips
  let forgiven = s.forgiven
  if (tension > k.limit) {
    if (help?.kind === 'buffer' && !forgiven) forgiven = true
    else {
      slips += 1
      p = Math.max(0, p - k.loss)
    }
    tension = k.limit * 0.5
  } else {
    p = Math.min(100, p + omega * dt * (100 / k.target))
  }
  const t = s.t + dt
  return { t, p, tension, omega, slips, forgiven, over: p >= 100 }
}
// 감은 양에 풀림 횟수에 따른 감점을 곱한다. 시간이 끝나면 지금까지 감은 양이 부분 점수이다.
export const scoreWind = (s: WindState): number => Math.round(s.p * (1 - B.winding.slipShare * Math.min(1, s.slips / B.winding.slipMax)))

// 포인터 각도 변화를 각속도로 바꾼다. 한 바퀴를 넘는 값은 접는다.
export function angularDelta(prev: number, next: number): number {
  let d = next - prev
  while (d > Math.PI) d -= 2 * Math.PI
  while (d < -Math.PI) d += 2 * Math.PI
  return d
}

// ───────── 추적 셔터 ─────────
export interface TrackCourse {
  fx: number
  fy: number
  px: number
  py: number
  walkerPhase: number
}
export const makeTrackCourse = (seed: number): TrackCourse => {
  const r = mulberry32(seed)
  return { fx: 0.55 + r() * 0.2, fy: 0.8 + r() * 0.25, px: r() * 6.28, py: r() * 6.28, walkerPhase: r() }
}
export interface Pt {
  x: number
  y: number
}
export const subjectAt = (c: TrackCourse, t: number): Pt => ({ x: 0.5 + 0.34 * Math.sin(c.fx * t + c.px), y: 0.5 + 0.3 * Math.sin(c.fy * t + c.py) })
// 지나가는 행인이다. 가로로 오가며 피사체를 가릴 때가 있다.
export const walkerAt = (c: TrackCourse, t: number): Pt => ({ x: ((t * 0.16 + c.walkerPhase) % 1.4) - 0.2, y: 0.5 + 0.28 * Math.sin(0.7 * t + 1) })
export const occluded = (c: TrackCourse, t: number): boolean => {
  const s = subjectAt(c, t)
  const w = walkerAt(c, t)
  return Math.abs(s.x - w.x) < B.tracking.walkerHalf && Math.abs(s.y - w.y) < B.tracking.walkerHalf * 1.6
}
export interface TrackState {
  t: number
  aim: Pt
  // 잠금이 찬 정도이다. 0에서 1.
  lock: number
  shots: number
  best: number
  over: boolean
}
export const newTrack = (): TrackState => ({ t: 0, aim: { x: 0.5, y: 0.5 }, lock: 0, shots: 0, best: 0, over: false })
export const hitRadius = (help: Help | null) => B.tracking.radius * (help?.kind === 'widen' ? 1 + B.tracking.helpRadiusBonus : 1)

// 조준점은 스틱 방향으로 움직인다(속도 입력). 피사체 가까이에 머물면 잠금이 찬다.
export function stepTrack(s: TrackState, u: Pt, c: TrackCourse, help: Help | null, dt = STEP_SECS): TrackState {
  if (s.over) return s
  const k = B.tracking
  const aim = { x: clamp(s.aim.x + clamp(u.x, -1, 1) * k.aimSpeed * dt, 0, 1), y: clamp(s.aim.y + clamp(u.y, -1, 1) * k.aimSpeed * dt, 0, 1) }
  const t = s.t + dt
  const sub = subjectAt(c, t)
  const near = Math.hypot(aim.x - sub.x, aim.y - sub.y) <= hitRadius(help)
  const lock = near ? Math.min(1, s.lock + dt / k.lockSecs) : Math.max(0, s.lock - dt * 2)
  return { ...s, t, aim, lock, over: s.over || t >= k.secs }
}
// 셔터. 손을 떼는 순간의 조준점으로 찍는다. 구도 정확도 60퍼센트와 가림 없음 20퍼센트와 잠금 20퍼센트이다.
export function shotScore(s: TrackState, c: TrackCourse, help: Help | null): number {
  const sub = subjectAt(c, s.t)
  const d = Math.hypot(s.aim.x - sub.x, s.aim.y - sub.y)
  const acc = clamp(1 - d / (hitRadius(help) * 3), 0, 1)
  return Math.round(100 * (0.6 * acc + 0.2 * (occluded(c, s.t) ? 0 : 1) + 0.2 * s.lock))
}
export function takeShot(s: TrackState, c: TrackCourse, help: Help | null): TrackState {
  if (s.over) return s
  const shots = s.shots + 1
  // 찍고 나면 잠금이 비어 다음 사진은 다시 맞춰야 한다.
  return { ...s, shots, lock: 0, best: Math.max(s.best, shotScore(s, c, help)), over: shots >= B.tracking.maxShots }
}
// 시간이 끝났는데 한 장도 못 찍었으면 그 순간의 조준점으로 한 장 찍은 것으로 본다. 잠금은 절반만 친다.
export const finishTrack = (s: TrackState, c: TrackCourse, help: Help | null): number =>
  s.shots > 0 ? s.best : Math.round(shotScore({ ...s, lock: s.lock * 0.5 }, c, help) * 0.8)

// ───────── 연속 조향. 손님 합류 ─────────
export interface Obstacle {
  id: number
  x: number
  y: number
  hit: boolean
}
export const makeSteerCourse = (seed: number): Obstacle[] => {
  const r = mulberry32(seed)
  const out: Obstacle[] = []
  let y = B.steer.firstAt
  for (let i = 0; y < B.steer.length - 6; i++) {
    out.push({ id: i, x: 0.12 + r() * 0.76, y, hit: false })
    y += B.steer.gapMin + r() * (B.steer.gapMax - B.steer.gapMin)
  }
  return out
}
export interface SteerState {
  t: number
  x: number
  vx: number
  // 진행 거리이다. 0에서 length.
  d: number
  slowLeft: number
  hits: number
  forgiven: boolean
  obstacles: Obstacle[]
  over: boolean
  finishedAt: number | null
}
export const newSteer = (course: Obstacle[]): SteerState => ({ t: 0, x: 0.5, vx: 0, d: 0, slowLeft: 0, hits: 0, forgiven: false, obstacles: course.map((o) => ({ ...o })), over: false, finishedAt: null })

// u 는 스틱 가로 값이다. 앞으로는 저절로 간다. 행인에 부딪히면 잠깐 느려지고 끝나지 않는다.
export function stepSteer(s: SteerState, u: number, help: Help | null, dt = STEP_SECS): SteerState {
  if (s.over) return s
  const k = B.steer
  const vx = s.vx + (clamp(u, -1, 1) * k.maxVx - s.vx) * Math.min(1, dt / k.inertia)
  const x = clamp(s.x + vx * dt, 0.05, 0.95)
  const speed = k.speed * (s.slowLeft > 0 ? k.slowFactor : 1)
  const d = Math.min(k.length, s.d + speed * dt)
  let hits = s.hits
  let slowLeft = Math.max(0, s.slowLeft - dt)
  let forgiven = s.forgiven
  const obstacles = s.obstacles.map((o) => {
    if (o.hit || Math.abs(o.y - d) > k.hitDepth || Math.abs(o.x - x) > k.hitHalf) return o
    if (help?.kind === 'buffer' && !forgiven) forgiven = true
    else {
      hits += 1
      slowLeft = k.slowSecs
    }
    return { ...o, hit: true }
  })
  const t = s.t + dt
  const finished = d >= k.length
  return { t, x, vx, d, slowLeft, hits, forgiven, obstacles, over: finished, finishedAt: finished ? t : null }
}
// 간 거리 비율에 접촉과 속도 가점을 곱한다. 끝까지 못 가도 간 만큼 부분 점수이다.
export function scoreSteer(s: SteerState): number {
  const k = B.steer
  const progress = s.d / k.length
  const speed = s.finishedAt === null ? 0 : clamp((k.slowCap - s.finishedAt) / (k.slowCap - k.fastAt), 0, 1)
  return Math.round(100 * progress * (0.5 + 0.3 * (1 - Math.min(1, s.hits / k.hitMax)) + 0.2 * speed))
}
