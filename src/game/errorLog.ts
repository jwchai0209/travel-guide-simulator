// 오류를 이 브라우저에만 기록한다. 서버로 보내지 않는다. 식별 정보와 입력 문구는 남기지 않는다.
// 서버 수집은 서비스를 정한 뒤에 M3.3의 다음 단계에서 더한다.
import { currentSessionId } from './playLog'

export const ERRORLOG_KEY = 'travel-guide-simulator.errors'
export const ERRORLOG_VERSION = 2
export const ERRORLOG_MAX = 20
const MESSAGE_MAX = 300
const STACK_LINES = 6

export interface ErrorRecord {
  at: string
  source: 'render' | 'window' | 'promise'
  message: string
  stack: string
  screen: string
  // 오류가 났을 때 열려 있던 플레이 세션이다. 없으면 빈 값이다.
  sessionId: string
}

interface Store { v: number; items: ErrorRecord[] }

function load(): Store {
  try {
    const raw = localStorage.getItem(ERRORLOG_KEY)
    if (raw) {
      const s = JSON.parse(raw) as Store
      if (s && (s.v === ERRORLOG_VERSION || s.v === 1) && Array.isArray(s.items)) return { v: ERRORLOG_VERSION, items: s.items.map((x) => ({ ...x, sessionId: x.sessionId ?? '' })) }
    }
  } catch {
    // 읽지 못하면 빈 기록으로 시작한다.
  }
  return { v: ERRORLOG_VERSION, items: [] }
}

function save(s: Store) {
  try {
    localStorage.setItem(ERRORLOG_KEY, JSON.stringify(s))
  } catch {
    // 저장 실패는 무시한다. 오류 기록이 또 오류를 만들면 안 된다.
  }
}

const textOf = (e: unknown): { message: string; stack: string } => {
  if (e instanceof Error) return { message: e.message, stack: e.stack ?? '' }
  try {
    return { message: typeof e === 'string' ? e : JSON.stringify(e), stack: '' }
  } catch {
    return { message: String(e), stack: '' }
  }
}

// 오류 하나를 기록한다. 오래된 것부터 지워서 상한을 지킨다.
export function recordError(source: ErrorRecord['source'], e: unknown, screen = ''): ErrorRecord {
  const { message, stack } = textOf(e)
  const rec: ErrorRecord = {
    at: new Date().toISOString(),
    source,
    message: message.slice(0, MESSAGE_MAX),
    stack: stack.split('\n').slice(0, STACK_LINES).join('\n'),
    screen,
    sessionId: currentSessionId() ?? '',
  }
  const store = load()
  store.items = [...store.items, rec].slice(-ERRORLOG_MAX)
  save(store)
  return rec
}

export const listErrors = (): ErrorRecord[] => load().items

export function clearErrors() {
  save({ v: ERRORLOG_VERSION, items: [] })
}

// 화면 밖에서 나는 오류도 기록한다. 화면은 바꾸지 않는다.
export function installErrorLog(getScreen: () => string = () => '') {
  window.addEventListener('error', (ev) => { recordError('window', ev.error ?? ev.message, getScreen()) })
  window.addEventListener('unhandledrejection', (ev) => { recordError('promise', ev.reason, getScreen()) })
}
