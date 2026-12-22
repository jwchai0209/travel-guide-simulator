import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cities } from '../data/cities'
import { createGuest, guestDefs } from '../data/guests'
import { places as allPlaces } from '../data/places'
import { seedRandom } from '../test/seed'
import { ERRORLOG_KEY, listErrors, recordError } from './errorLog'
import { autoFill, createItinerary } from './itinerary'
import { buildExport, clicksByScreen, screenSeconds } from './logExport'
import { MAX_SESSIONS, PLAYLOG_KEY, PLAYLOG_VERSION, begin, clearSessions, complete, currentSessionId, listSessions, recordCity, recordEventPick, recordGuest, recordMini, recordPlan, setScreen, track } from './playLog'

const places = allPlaces.filter((p) => p.cityId === cities[0].id)

function fakeStorage(limit = Infinity): Storage {
  const map = new Map<string, string>()
  return {
    get length() { return map.size },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => { map.delete(k) },
    setItem: (k, v) => {
      if (String(v).length > limit) throw new Error('quota')
      map.set(k, String(v))
    },
  }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', fakeStorage())
  clearSessions()
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('플레이 기록', () => {
  it('세션을 열고 클릭과 화면 전환과 선택과 미니게임과 결과를 남긴다', () => {
    begin('normal', 'title.start')
    setScreen('guest')
    track('btn.a')
    recordEventPick({ day: 0, eventId: 'e1', choiceId: 'c1', stamina: 1, satisfaction: 2, cost: 3 })
    recordMini({ day: 1, placeId: 'p1', score: 80 })
    complete({ guestId: 'g1', score: 70, grade: 'A', fee: 1000 })
    const [s] = listSessions()
    expect(s.status).toBe('complete')
    expect(s.durationMs).not.toBeNull()
    expect(s.clicks.map((c) => c.action)).toEqual(['start', 'screen', 'click'])
    expect(s.eventPicks).toHaveLength(1)
    expect(s.minigames[0].score).toBe(80)
    expect(s.result?.grade).toBe('A')
  })

  it('손님과 도시와 일정 요약을 남긴다', () => {
    seedRandom(7)
    const guest = createGuest(guestDefs[0], 99)
    const it = autoFill(createItinerary(), guest, places)
    begin('normal', 'title.start')
    recordGuest({ id: guest.id, round: 4, budgetLevel: guest.budgetLevel, stamina: guest.stamina })
    recordCity(cities[0].id)
    recordPlan(it)
    const [s] = listSessions()
    expect(s.guest?.round).toBe(4)
    expect(s.cityId).toBe(cities[0].id)
    expect(s.plan?.nights).toBe(it.nights)
    expect(s.plan?.perDay).toHaveLength(it.nights + 1)
    expect(s.plan?.placeCount).toBe(s.plan?.perDay.reduce((a, b) => a + b, 0))
  })

  it('완료는 한 번만 반영한다', () => {
    begin('normal', 'title.start')
    complete({ score: 10 })
    complete({ score: 99 })
    expect(listSessions()[0].result?.score).toBe(10)
  })

  it('세션은 상한을 넘으면 오래된 것부터 지운다', () => {
    for (let i = 0; i < MAX_SESSIONS + 3; i++) begin('normal', `t${i}`, { fromRestart: true })
    expect(listSessions()).toHaveLength(MAX_SESSIONS)
    expect(listSessions()[MAX_SESSIONS - 1].clicks[0].target).toBe(`t${MAX_SESSIONS + 2}`)
  })

  it('버전 1 기록도 읽는다', () => {
    localStorage.setItem(PLAYLOG_KEY, JSON.stringify({ v: 1, sessions: [{ id: 'old', mode: 'normal', startedAt: 1, status: 'complete', durationMs: 5, clicks: [], eventPicks: [], minigames: [], result: null }] }))
    expect(listSessions()[0].id).toBe('old')
    begin('normal', 'title.start')
    const raw = JSON.parse(localStorage.getItem(PLAYLOG_KEY) ?? '{}')
    expect(raw.v).toBe(PLAYLOG_VERSION)
    expect(raw.sessions).toHaveLength(2)
  })

  it('저장 용량이 모자라면 오래된 세션을 지워 지금 세션을 지킨다', () => {
    vi.stubGlobal('localStorage', fakeStorage(1500))
    for (let i = 0; i < 4; i++) {
      begin('normal', `t${i}`, { fromRestart: true })
      for (let k = 0; k < 5; k++) track(`b${k}`)
    }
    const ids = listSessions().map((s) => s.id)
    expect(ids).toContain(currentSessionId())
    expect(listSessions().length).toBeGreaterThan(0)
    expect(listSessions().length).toBeLessThan(4)
  })

  it('기록을 지우면 열린 세션도 닫는다', () => {
    begin('normal', 'title.start')
    clearSessions()
    expect(listSessions()).toHaveLength(0)
    expect(currentSessionId()).toBeNull()
    track('x')
    expect(listSessions()).toHaveLength(0)
  })
})

describe('오류 기록과 내보내기', () => {
  it('오류에 열려 있던 세션을 잇는다', () => {
    begin('normal', 'title.start')
    const rec = recordError('window', new Error('x'), 'plan')
    expect(rec.sessionId).toBe(currentSessionId())
    expect(listErrors()[0].sessionId).toBe(rec.sessionId)
  })

  it('세션이 없으면 오류의 세션 값이 비어 있다', () => {
    expect(recordError('promise', 'x').sessionId).toBe('')
  })

  it('버전 1 오류 기록도 읽는다', () => {
    localStorage.setItem(ERRORLOG_KEY, JSON.stringify({ v: 1, items: [{ at: '2026-12-01T00:00:00.000Z', source: 'window', message: 'm', stack: '', screen: 's' }] }))
    expect(listErrors()[0].sessionId).toBe('')
  })

  it('내보내기에 플레이와 오류가 모두 들어간다', () => {
    begin('normal', 'title.start')
    recordError('render', new Error('boom'), 'guide')
    const ex = buildExport(new Date('2026-12-22T00:00:00Z'))
    expect(ex.exportedAt).toBe('2026-12-22T00:00:00.000Z')
    expect(ex.sessions).toHaveLength(1)
    expect(ex.errors).toHaveLength(1)
    expect(JSON.parse(JSON.stringify(ex)).errors[0].message).toBe('boom')
  })
})

describe('기록 요약', () => {
  it('화면별 머문 시간과 클릭 수를 센다', () => {
    const base = { id: 's', mode: 'normal' as const, startedAt: 0, status: 'complete' as const, durationMs: 10000, eventPicks: [], minigames: [], result: null }
    const s = {
      ...base,
      clicks: [
        { t: 0, screen: 'title', target: 'title.start', action: 'start' },
        { t: 2000, screen: 'title', target: 'guest', action: 'screen' },
        { t: 3000, screen: 'guest', target: 'btn.a', action: 'click' },
        { t: 6000, screen: 'guest', target: 'plan', action: 'screen' },
        { t: 7000, screen: 'plan', target: 'btn.b', action: 'click' },
        { t: 8000, screen: 'plan', target: 'btn.c', action: 'click' },
      ],
    }
    expect(screenSeconds(s)).toEqual([{ screen: 'title', seconds: 2 }, { screen: 'guest', seconds: 4 }, { screen: 'plan', seconds: 4 }])
    expect(clicksByScreen(s)).toEqual([{ screen: 'guest', clicks: 1 }, { screen: 'plan', clicks: 2 }])
  })
})
