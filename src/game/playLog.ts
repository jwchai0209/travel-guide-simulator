import type { Itinerary } from './itinerary'
import type { RunRecord } from './runRecord'

// 플레이 기록. 한 판을 세션 하나로 브라우저 로컬 저장소에 쌓는다.
// 개인 식별 정보와 입력한 값은 저장하지 않는다. 저장에 실패해도 게임은 멈추지 않는다.
export const PLAYLOG_KEY = 'travel-guide-simulator.playlog'
// 버전 2는 접속 환경과 손님과 일정 요약을 더했다. 버전 1 기록도 읽는다.
export const PLAYLOG_VERSION = 2
// 보관할 세션 수 상한이다. 넘으면 오래된 세션부터 지운다.
export const MAX_SESSIONS = 30
// 세션 하나가 가질 수 있는 기록 수 상한이다. 저장 용량을 지키기 위한 값이다.
export const MAX_CLICKS = 1500

export type PlayMode = 'normal' | 'test'

export interface ClickRecord {
  // 세션 시작 뒤 지난 시간이다. 단위는 밀리초이다.
  t: number
  screen: string
  target: string
  action: string
}

export interface EventPick {
  day: number
  eventId: string
  choiceId: string
  stamina: number
  satisfaction: number
  cost: number
}

// 놀이가 어떻게 끝났는지이다. 완료와 부분 완료와 시간 종료와 건너뛰기이다. 실패 종료는 없다.
export type MiniEndReason = 'clear' | 'partial' | 'timeout' | 'skip'
export interface MiniEnd {
  reason: Exclude<MiniEndReason, 'skip'>
  // 놀이가 올라온 뒤 켜져 있던 시간(밀리초)이다.
  ms: number
}

export interface MiniRecord {
  day: number
  placeId: string
  // 뽑힌 엔진 이름이다. 옛 기록에는 없다.
  engine?: string
  // 끝난 이유와 걸린 시간이다. 옛 기록에는 없다. 건너뛰면 이유만 있다.
  reason?: MiniEndReason
  ms?: number
  // 건너뛰면 null이다.
  score: number | null
}

export interface DayResult {
  // 날짜별 일정 장소 요약이다.
  places: { placeId: string; start: number; minutes: number }[]
  eventScore: number
  events: { id: string; tier: string; satisfaction: number }[]
}

export interface PlayResult {
  guestId?: string
  cityId?: string
  nights?: number
  days?: DayResult[]
  score?: number
  grade?: string
  fee?: number
}

// 접속 환경이다. 개인을 식별하지 않는 값만 남긴다. 화면 문제를 찾는 데 쓴다.
export interface LogEnv {
  app: string
  width: number
  height: number
  dpr: number
  touch: boolean
  lang: string
  reducedMotion: boolean
}

export interface GuestRecord {
  id: string
  round: number
  budgetLevel: string
  stamina: number
}

export interface PlanRecord {
  nights: number
  placeCount: number
  // 날짜별 장소 수이다.
  perDay: number[]
}

export interface PlaySession {
  id: string
  mode: PlayMode
  startedAt: number
  env?: LogEnv
  guest?: GuestRecord
  cityId?: string
  plan?: PlanRecord
  // 정산에 도달한 판의 입력 기록이다. 시드와 일정과 선택으로 같은 점수를 다시 계산할 수 있다.
  run?: RunRecord
  status: 'complete' | 'incomplete'
  durationMs: number | null
  clicks: ClickRecord[]
  eventPicks: EventPick[]
  minigames: MiniRecord[]
  result: PlayResult | null
}

interface Store { v: number; sessions: PlaySession[] }

const readEnv = (): LogEnv | undefined => {
  try {
    if (typeof window === 'undefined') return undefined
    return {
      app: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev',
      width: window.innerWidth,
      height: window.innerHeight,
      dpr: window.devicePixelRatio,
      touch: navigator.maxTouchPoints > 0,
      lang: navigator.language,
      reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    }
  } catch {
    return undefined
  }
}

let activeId: string | null = null
// 재시작으로 연 세션이 제목 화면을 벗어나기 전이면 참이다. 이때 시작 버튼은 같은 세션을 쓴다.
let pristine = false
let currentScreen = 'title'

function load(): Store {
  try {
    const raw = localStorage.getItem(PLAYLOG_KEY)
    if (raw) {
      const s = JSON.parse(raw) as Store
      if (s && (s.v === PLAYLOG_VERSION || s.v === 1) && Array.isArray(s.sessions)) return { v: PLAYLOG_VERSION, sessions: s.sessions }
    }
  } catch {
    // 읽지 못하면 빈 저장소로 시작한다.
  }
  return { v: PLAYLOG_VERSION, sessions: [] }
}

// 저장한다. 용량이 모자라면 활성 세션이 아닌 가장 오래된 세션부터 지우며 다시 시도한다. 끝내 못 하면 무시한다.
function save(s: Store) {
  const sessions = [...s.sessions]
  for (;;) {
    try {
      localStorage.setItem(PLAYLOG_KEY, JSON.stringify({ v: s.v, sessions }))
      return
    } catch {
      const i = sessions.findIndex((x) => x.id !== activeId)
      if (i < 0 || sessions.length <= 1) return
      sessions.splice(i, 1)
    }
  }
}

// 활성 세션에 변경을 적용하고 바로 저장한다.
function mutate(fn: (s: PlaySession) => void) {
  if (!activeId) return
  try {
    const store = load()
    const s = store.sessions.find((x) => x.id === activeId)
    if (!s) return
    fn(s)
    save(store)
  } catch {
    // 기록 실패는 무시한다.
  }
}

// 플레이마다 새로 만드는 무작위 식별자이다.
function newId(): string {
  try {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
    return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('')
  } catch {
    return `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
  }
}

const push = (s: PlaySession, target: string, action: string) => {
  if (s.clicks.length >= MAX_CLICKS) return
  s.clicks.push({ t: Date.now() - s.startedAt, screen: currentScreen, target, action })
}

// 클릭 하나를 기록한다. 세션이 없으면 아무것도 하지 않는다.
export function track(target: string, action = 'click') {
  mutate((s) => push(s, target, action))
}

// 화면 단계를 알린다. 활성 세션이 있으면 단계 전환도 기록한다.
// 지금 화면 이름이다. 오류 기록에 남긴다.
export const currentScreenName = () => currentScreen

export function setScreen(screen: string) {
  if (screen === currentScreen) return
  currentScreen = screen
  if (screen !== 'title') pristine = false
  mutate((s) => push(s, screen, 'screen'))
}

// 새 세션을 연다. 첫 기록은 이 시작 클릭이다. 재시작으로 이미 열린 세션이 제목 화면에 있으면 그 세션을 쓴다.
export function begin(mode: PlayMode, target: string, opts: { fromRestart?: boolean } = {}) {
  try {
    if (activeId && pristine && !opts.fromRestart && load().sessions.find((x) => x.id === activeId)?.mode === mode) {
      track(target, 'start')
      return
    }
    const s: PlaySession = { id: newId(), mode, startedAt: Date.now(), env: readEnv(), status: 'incomplete', durationMs: null, clicks: [], eventPicks: [], minigames: [], result: null }
    activeId = s.id
    pristine = !!opts.fromRestart
    push(s, target, 'start')
    const store = load()
    store.sessions.push(s)
    // 상한을 넘으면 오래된 세션부터 지운다.
    if (store.sessions.length > MAX_SESSIONS) store.sessions.splice(0, store.sessions.length - MAX_SESSIONS)
    save(store)
  } catch {
    // 기록 실패는 무시한다.
  }
}

// 지금 열린 세션의 식별자이다. 오류 기록이 어느 판에서 났는지 잇는 데 쓴다.
export const currentSessionId = () => activeId

export function recordGuest(g: GuestRecord) {
  mutate((s) => { s.guest = g })
}

export function recordRun(run: RunRecord) {
  mutate((s) => { s.run = run })
}

export function recordCity(cityId: string) {
  mutate((s) => { s.cityId = cityId })
}

export function recordPlan(it: Itinerary) {
  mutate((s) => {
    const perDay = it.days.map((d) => d.placements.length)
    s.plan = { nights: it.nights, placeCount: perDay.reduce((a, b) => a + b, 0), perDay }
  })
}

// 기록 전체를 지운다. 열린 세션은 새 기록으로 다시 만들어지지 않는다.
export function clearSessions() {
  activeId = null
  pristine = false
  save({ v: PLAYLOG_VERSION, sessions: [] })
}

export function recordEventPick(p: EventPick) {
  mutate((s) => { s.eventPicks.push(p) })
}

export function recordMini(m: MiniRecord) {
  mutate((s) => { s.minigames.push(m) })
}

// 정산이나 테스트 종료에 도달하면 완료로 표시한다. 두 번 불려도 한 번만 반영한다.
export function complete(result: PlayResult) {
  mutate((s) => {
    if (s.status === 'complete') return
    s.status = 'complete'
    s.durationMs = Date.now() - s.startedAt
    s.result = result
  })
}

export function summarizeItinerary(it: Itinerary): DayResult['places'][] {
  return it.days.map((d) => [...d.placements].sort((a, b) => a.startMinute - b.startMinute).map((pl) => ({ placeId: pl.placeId, start: pl.startMinute, minutes: pl.durationMinutes })))
}

export function listSessions(): PlaySession[] {
  return load().sessions
}

// 클릭 대상의 안정적인 식별자를 정한다. 문구와 입력값은 쓰지 않는다.
function targetId(el: Element): string {
  const tracked = el.closest('[data-track]')
  if (tracked) return (tracked as HTMLElement).dataset.track ?? ''
  if (el.id) return el.id
  const cls = [...el.classList][0] ?? ''
  const index = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0
  return `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ''}#${index}`
}

const CLICKABLE = '[data-track], button, a, select, input, [role="button"], [role="radio"]'

// 문서 전체의 클릭을 한 곳에서 받는다. 세션 시작 버튼(data-boundary)은 각자 begin이 기록한다.
export function installClickRecorder() {
  document.addEventListener('click', (e) => {
    try {
      if (!activeId || !(e.target instanceof Element)) return
      const el = e.target.closest(CLICKABLE)
      if (!el || el.closest('[data-boundary]')) return
      const tag = el.tagName.toLowerCase()
      track(targetId(el), tag === 'select' ? 'open' : 'click')
    } catch {
      // 기록 실패는 무시한다.
    }
  }, true)
}
