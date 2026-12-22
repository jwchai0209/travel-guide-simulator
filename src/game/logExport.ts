import { listErrors } from './errorLog'
import type { ErrorRecord } from './errorLog'
import { listSessions } from './playLog'
import type { PlaySession } from './playLog'

// 기록을 사람이 읽고 보낼 수 있는 한 덩어리로 묶는다. 서버로 보내지 않는다. 사용자가 직접 복사하거나 내려받는다.
export const LOG_EXPORT_VERSION = 1

export interface LogExport {
  v: number
  exportedAt: string
  sessions: PlaySession[]
  errors: ErrorRecord[]
}

export function buildExport(now = new Date()): LogExport {
  return { v: LOG_EXPORT_VERSION, exportedAt: now.toISOString(), sessions: listSessions(), errors: listErrors() }
}

// 화면별 머문 시간(초)이다. 화면 전환 기록 사이의 간격으로 센다. 마지막 화면은 세션 끝까지이다.
export function screenSeconds(s: PlaySession): { screen: string; seconds: number }[] {
  const marks = s.clicks.filter((c) => c.action === 'screen' || c.action === 'start')
  const end = s.durationMs ?? s.clicks.reduce((m, c) => Math.max(m, c.t), 0)
  const out = new Map<string, number>()
  marks.forEach((m, i) => {
    const next = marks[i + 1]?.t ?? end
    const screen = m.action === 'start' ? 'title' : m.target
    out.set(screen, (out.get(screen) ?? 0) + Math.max(0, next - m.t) / 1000)
  })
  return [...out.entries()].map(([screen, seconds]) => ({ screen, seconds: Math.round(seconds) }))
}

// 화면별 클릭 수이다.
export function clicksByScreen(s: PlaySession): { screen: string; clicks: number }[] {
  const out = new Map<string, number>()
  for (const c of s.clicks) if (c.action !== 'screen' && c.action !== 'start') out.set(c.screen, (out.get(c.screen) ?? 0) + 1)
  return [...out.entries()].map(([screen, clicks]) => ({ screen, clicks }))
}

export const exportFileName = (now = new Date()) => `travel-guide-log-${now.toISOString().slice(0, 10)}.json`
