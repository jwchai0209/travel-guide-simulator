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
// 문구 키는 글자 그대로 적어야 검증기가 쓰는 키로 센다.
const HELP_KEY: Record<StickGame, string> = {
  balance: 'minigame.stick.help.balance',
  winding: 'minigame.stick.help.winding',
  tracking: 'minigame.stick.help.tracking',
  steer: 'minigame.stick.help.steer',
}
export const helpFor = (game: StickGame, trust: number): Help | null => (trust >= B.helpTrust ? { kind: HELP_OF[game], key: HELP_KEY[game] } : null)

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
export interface Gust {
  at: number
  // 1이면 오른쪽으로 분다. -1이면 왼쪽이다.
  dir: 1 | -1
}
export interface BalanceCourse {
  p1: number
  p2: number
  p3: number
  gusts: Gust[]
}
export const makeBalanceCourse = (seed: number): BalanceCourse => {
  const r = mulberry32(seed)
  const p1 = r() * 6.28
  const p2 = r() * 6.28
  const p3 = r() * 6.28
  // 돌풍은 3초쯤 간격으로 방향을 바꿔 가며 분다. 한 번에 1.1초 동안 분다.
  const gusts: Gust[] = []
  let at = 2.2 + r() * 0.8
  for (let i = 0; i < 6; i++) {
    gusts.push({ at, dir: r() < 0.5 ? 1 : -1 })
    at += 2.4 + r() * 1.2
  }
  return { p1, p2, p3, gusts }
}
const GUST_SECS = 1.1
// 바람. 잔잔한 흔들림에 돌풍이 더해진다. 양수는 오른쪽으로 민다.
export const windAt = (c: BalanceCourse, t: number): number => {
  const base = B.balance.disturbance * (0.55 * Math.sin(1.1 * t + c.p1) + 0.3 * Math.sin(2.3 * t + c.p2) + 0.15 * Math.sin(4.1 * t + c.p3))
  let gust = 0
  for (const g of c.gusts) {
    const x = (t - g.at) / GUST_SECS
    if (x > 0 && x < 1) gust += g.dir * B.balance.gustAmp * Math.sin(Math.PI * x)
  }
  return base + gust
}
// 곧 닿을 돌풍의 방향이다. 없으면 0이다. 화면이 미리 알리는 데 쓴다.
export const gustAhead = (c: BalanceCourse, t: number): number => {
  for (const g of c.gusts) if (g.at > t && g.at - t <= B.balance.gustWarn) return g.dir
  return 0
}
export const balanceSafe = (help: Help | null) => B.balance.safe * (help?.kind === 'widen' ? 1 + B.balance.helpSafeBonus : 1)

// u 는 스틱 가로 값(-1에서 1)이다. 쟁반은 가만히 두면 저절로 기울고 바람이 민다. 스틱을 오른쪽으로 밀면 쟁반의 오른쪽이 내려가고 왼쪽으로 밀면 왼쪽이 내려간다.
// 오른쪽으로 기운 쟁반은 스틱을 왼쪽으로 밀어 세운다.
export function stepBalance(s: BalanceState, u: number, c: BalanceCourse, help: Help | null, dt = STEP_SECS): BalanceState {
  if (s.over) return s
  const k = B.balance
  const alpha = k.unstable * s.theta + windAt(c, s.t) + k.gain * clamp(u, -1, 1) - k.damping * s.omega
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
// 물고기가 당기는 순간들이다. 잠잠하다가 갑자기 세게 당긴다. 당기는 동안 장력 목표가 올라서 빨리 감고 있으면 줄이 풀린다.
export interface Surge {
  at: number
  dur: number
}
export interface WindCourse {
  surges: Surge[]
}
export const makeWindCourse = (seed: number): WindCourse => {
  const r = mulberry32(seed)
  const surges: Surge[] = []
  let at = 2 + r() * 1.5
  for (let i = 0; i < 10; i++) {
    const dur = 0.8 + r() * 0.7
    surges.push({ at, dur })
    at += dur + 1.4 + r() * 1.8
  }
  return { surges }
}
export const surgeNow = (c: WindCourse, t: number): boolean => c.surges.some((g) => t >= g.at && t < g.at + g.dur)
// 곧 당긴다. 당기기 직전 짧은 시간이다.
export const surgeSoon = (c: WindCourse, t: number): boolean => c.surges.some((g) => g.at > t && g.at - t <= B.winding.surgeWarn)

export const newWind = (): WindState => ({ t: 0, p: 0, tension: 0, omega: 0, slips: 0, forgiven: false, over: false })

// omegaIn 은 이번 걸음의 각속도이다. 쉬면 0이다. 장력이 한계를 넘으면 줄이 풀려 감은 양이 줄고 장력이 내려간다. 끊기지는 않는다.
export function stepWind(s: WindState, omegaIn: number, c: WindCourse, help: Help | null, dt = STEP_SECS): WindState {
  if (s.over) return s
  const k = B.winding
  const omega = s.omega + (Math.abs(omegaIn) - s.omega) * Math.min(1, dt / 0.08)
  const target = Math.min(1.3, omega / k.omegaMax + (surgeNow(c, s.t) ? k.surgePull : 0))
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
// 잠금이 찬 뒤 피사체의 선명도이다. 흐려졌다 또렷해졌다를 되풀이한다. 가장 또렷할 때 1이다.
export const focusAt = (t: number): number => 0.5 + 0.5 * Math.cos((2 * Math.PI * t) / B.tracking.focusSecs)
// 지금 피사체가 얼마나 또렷한가이다. 잠금이 차야 또렷해질 수 있고 안 찼으면 조금만 또렷하다.
export const sharpOf = (s: { lock: number; t: number }): number => (s.lock >= 1 ? focusAt(s.t) : s.lock * 0.3)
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
// 셔터. 찍는 순간의 조준점으로 찍는다. 구도 정확도 55퍼센트와 가림 없음 15퍼센트와 선명도 30퍼센트이다. 선명도는 잠금이 찬 뒤 가장 또렷할 때 높다.
export function shotScore(s: TrackState, c: TrackCourse, help: Help | null): number {
  const sub = subjectAt(c, s.t)
  const d = Math.hypot(s.aim.x - sub.x, s.aim.y - sub.y)
  const acc = clamp(1 - d / (hitRadius(help) * 3), 0, 1)
  return Math.round(100 * (0.55 * acc + 0.15 * (occluded(c, s.t) ? 0 : 1) + 0.3 * sharpOf(s)))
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
export type ObstacleKind = 'walk' | 'diag' | 'curve' | 'static'
export interface Obstacle {
  id: number
  x: number
  y: number
  hit: boolean
  // 걷는 방식이다. 곧장, 대각선, 곡선, 고정 건물이다.
  kind: ObstacleKind
  // 대각선 행인의 가로 속도와 곡선 행인의 기준 가로 위치와 흔들림 시작점이다.
  vx: number
  x0: number
  phase: number
}
export const makeSteerCourse = (seed: number): Obstacle[] => {
  const r = mulberry32(seed)
  const k = B.steer
  const out: Obstacle[] = []
  // 행인은 가이드 쪽으로 걸어 내려오므로 처음 자리보다 앞에서 만난다. 만나는 거리는 처음 자리에 speed / (speed + walk) 를 곱한 값이다.
  // 끝까지 행인을 만나도록 그만큼 더 멀리까지 둔다. 고정 건물은 걷지 않으므로 그 자리에서 만난다.
  const meet = k.speed / (k.speed + k.walk)
  let y = k.firstAt
  for (let i = 0; y * meet < k.length - 4; i++) {
    const x = k.xMin - k.hitHalf + r() * (k.xMax - k.xMin + 2 * k.hitHalf)
    const roll = r()
    const kind: ObstacleKind = roll < k.staticShare ? 'static' : roll < k.staticShare + k.diagShare ? 'diag' : roll < k.staticShare + k.diagShare + k.curveShare ? 'curve' : 'walk'
    const dir = r() < 0.5 ? -1 : 1
    const phase = r() * Math.PI * 2
    // 고정 건물은 만나는 자리에 그대로 둔다.
    const at = kind === 'static' ? y * meet : y
    out.push({ id: i, x, y: at, hit: false, kind, vx: kind === 'diag' ? dir * k.diagSpeed : 0, x0: x, phase })
    // 손님에 가까울수록 행인 간격이 좁아져 서서히 어려워진다.
    const tight = 1 + k.gapEarly - (k.gapEarly + 1 - k.gapLate) * ((y * meet) / k.length)
    y += (k.gapMin + r() * (k.gapMax - k.gapMin)) * tight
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
  // 가이드는 행인이 나오는 폭 안에서만 움직인다. 화면 끝에 붙어 피해 가지 못하게 하기 위해서이다.
  const x = clamp(s.x + vx * dt, k.xMin, k.xMax)
  const speed = k.speed * (s.slowLeft > 0 ? k.slowFactor : 1)
  const d = Math.min(k.length, s.d + speed * dt)
  let hits = s.hits
  let slowLeft = Math.max(0, s.slowLeft - dt)
  let forgiven = s.forgiven
  const t0 = s.t
  // 행인은 가이드 쪽으로 걸어 내려온다. 땅에 서 있지 않고 스스로 걷는 속도가 더해진다.
  const lo = k.xMin - k.hitHalf
  const hi = k.xMax + k.hitHalf
  const obstacles = s.obstacles.map((o0) => {
    // 고정 건물은 움직이지 않는다. 대각선 행인은 가로로도 가다가 길 끝에서 되돌아온다. 곡선 행인은 좌우로 흔들린다.
    let ox = o0.x
    let vxo = o0.vx
    if (o0.kind === 'diag') {
      ox = o0.x + o0.vx * dt
      if (ox < lo || ox > hi) { vxo = -o0.vx; ox = clamp(ox, lo, hi) }
    } else if (o0.kind === 'curve') {
      ox = clamp(o0.x0 + k.curveAmp * Math.sin(t0 * k.curveFreq + o0.phase), lo, hi)
    }
    const o = { ...o0, x: ox, vx: vxo, y: o0.kind === 'static' ? o0.y : o0.y - k.walk * dt }
    const half = o.kind === 'static' ? k.staticHalf : k.hitHalf
    if (o.hit || Math.abs(o.y - d) > k.hitDepth || Math.abs(o.x - x) > half) return o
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
