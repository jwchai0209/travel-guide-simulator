import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { MINI_HIDDEN_LIMIT_MS, MINI_MAX_MS, newClock, remainingSecs, tickClock } from './game/miniClock'
import { MiniFxContext } from './miniFxContext'
import type { MiniFx } from './miniFxContext'
import { t } from './strings'
import type { MiniEnd } from './game/playLog'


interface Cue {
  id: number
  kind: 'intro' | 'round' | 'ok' | 'fail' | 'end'
  text: string
  tone?: 'good' | 'bad' | 'plain'
}

const INTRO_READY_MS = 700
const LOAD_LIMIT_MS = 6000

// 그림 주소를 모두 불러온다. 실패해도 이모지 대체가 있으므로 막히지 않는다. 한도 시간이 지나면 끝낸다.
function loadAll(urls: string[], limitMs: number): Promise<void> {
  const jobs = urls.map((u) => new Promise<void>((resolve) => {
    const img = new Image()
    img.onload = () => resolve()
    img.onerror = () => resolve()
    img.src = u
  }))
  return Promise.race([Promise.all(jobs).then(() => undefined), new Promise<void>((r) => window.setTimeout(r, limitMs))])
}
const INTRO_GO_MS = 600

export function MiniFlow({ title, preload = [], onDone, onSkip, maxSecs, children }: { title: string; preload?: string[]; onDone: (score: number, info?: MiniEnd) => void; onSkip: () => void; maxSecs?: number; children: ReactNode }) {
  // 놀이별 시간 상한이다. 없으면 공통 상한이다.
  const maxMs = maxSecs !== undefined ? maxSecs * 1000 : MINI_MAX_MS
  const [playing, setPlaying] = useState(false)
  const [cues, setCues] = useState<Cue[]>([])
  const [expired, setExpired] = useState(false)
  const [left, setLeft] = useState(maxMs / 1000)
  const holdRef = useRef(false)
  const ended = useRef(false)
  const clockRef = useRef(newClock())
  const pausedRef = useRef(false)
  const skipFired = useRef(false)
  const resumeRef = useRef<() => void>(() => {})
  const [paused, setPaused] = useState(false)
  const expiredRef = useRef(false)
  const successRef = useRef(false)
  const nextId = useRef(1)
  const skipRef = useRef(onSkip)
  useEffect(() => { skipRef.current = onSkip })

  const show = useCallback((kind: Cue['kind'], text: string, tone: Cue['tone'] = 'plain', ms = 900) => {
    const id = nextId.current++
    setCues((c) => [...c.filter((x) => x.kind !== kind || kind === 'intro'), { id, kind, text, tone }])
    window.setTimeout(() => setCues((c) => c.filter((x) => x.id !== id)), ms)
  }, [])

  // 시작 연출. 준비를 보이는 동안 그림을 모두 불러오고 다 불러온 뒤에 시작을 보인다. 불러오기가 길어져도 한도 시간 뒤에는 시작한다.
  useEffect(() => {
    let cancelled = false
    show('intro', t('minigame.flow.ready'), 'plain', 60000)
    const minWait = new Promise<void>((r) => window.setTimeout(r, INTRO_READY_MS))
    loadAll(preload, LOAD_LIMIT_MS).then(async () => {
      await minWait
      if (cancelled) return
      setCues((c) => c.filter((x) => x.kind !== 'intro'))
      show('intro', t('minigame.flow.go'), 'good', INTRO_GO_MS)
      window.setTimeout(() => { if (!cancelled) setPlaying(true) }, INTRO_GO_MS)
    })
    return () => { cancelled = true }
    // 불러올 목록은 놀이가 열릴 때 한 번만 쓴다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show])

  // 전체 시계. 놀이가 끝나면 멈춘다. 화면이 숨겨진 시간은 세지 않는다.
  // 숨겨지면 일시 정지가 되고 돌아와서 덮개를 한 번 눌러야 이어진다. 놀이들이 같은 시계(now)를 쓰므로 개별 시간도 함께 멈춘다.
  useEffect(() => {
    if (!playing) return
    let last = performance.now()
    let hiddenAt: number | null = null
    let hideTimer = 0
    let raf = 0
    const setPause = (v: boolean) => { pausedRef.current = v; setPaused(v) }
    const doSkip = () => {
      if (skipFired.current || ended.current) return
      skipFired.current = true
      skipRef.current()
    }
    const tick = () => {
      if (ended.current) return
      const n = performance.now()
      if (!pausedRef.current && !holdRef.current && hiddenAt === null) clockRef.current = tickClock(clockRef.current, n - last, false, maxMs)
      last = n
      const c = clockRef.current
      setLeft(remainingSecs(c, maxMs))
      if (c.expired) {
        expiredRef.current = true
        setExpired(true)
        show('end', t('minigame.flow.timeout'), 'bad', 900)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    const onVis = () => {
      const n = performance.now()
      if (document.hidden) {
        hiddenAt = n
        setPause(true)
        // 숨김이 한도를 넘기면 돌아오지 않아도 건너뛰기로 끝낸다.
        hideTimer = window.setTimeout(doSkip, Math.max(0, MINI_HIDDEN_LIMIT_MS - clockRef.current.hiddenMs) + 1)
      } else if (hiddenAt !== null) {
        window.clearTimeout(hideTimer)
        clockRef.current = tickClock(clockRef.current, n - hiddenAt, true, maxMs)
        hiddenAt = null
        last = n
        if (clockRef.current.skipped) doSkip()
      }
    }
    resumeRef.current = () => { last = performance.now(); setPause(false) }
    document.addEventListener('visibilitychange', onVis)
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); window.clearTimeout(hideTimer); document.removeEventListener('visibilitychange', onVis) }
    // 시간 상한은 놀이가 열릴 때 정해져 바뀌지 않는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, show])

  const round = useCallback((n: number, total: number) => { if (total > 1) show('round', t('minigame.flow.round', { n, total }), 'plain', 800) }, [show])
  const roundResult = useCallback((ok: boolean) => show(ok ? 'ok' : 'fail', ok ? '⭕' : '❌', ok ? 'good' : 'bad', 550), [show])
  const [result, setResult] = useState<{ text: string; score: number } | null>(null)
  const [applied, setApplied] = useState(false)
  // 같은 순간에 두 번 눌려도 한 번만 반영한다.
  const applyRef = useRef(false)
  const end = useCallback((success: boolean, res?: { text: string; score: number }) => {
    if (ended.current) return
    ended.current = true
    successRef.current = success
    if (res) setResult(res)
    if (!expiredRef.current) show('end', success ? t('minigame.flow.success') : t('minigame.flow.fail'), success ? 'good' : 'plain', 900)
  }, [show])
  const now = useCallback(() => clockRef.current.activeMs, [])
  const hold = useCallback((on: boolean) => { holdRef.current = on }, [])
  const value = useMemo<MiniFx>(() => ({ expired, round, roundResult, end, now, paused, hold }), [expired, round, roundResult, end, now, paused, hold])

  return (
    <MiniFxContext.Provider value={value}>
      {playing && (
        <div className="mini-total" role="timer" aria-label={t('minigame.flow.total_label')}>
          <div className="mini-total-bar" aria-hidden="true"><span style={{ width: `${(left / (maxMs / 1000)) * 100}%` }} /></div>
          <span className="mini-total-text">{t('minigame.flow.total', { secs: Math.ceil(left) })}</span>
        </div>
      )}
      {playing ? children : <div className="mini-intro-hold" aria-label={title} />}
      {paused && playing && !expired && (
        <button type="button" className="mini-pause" onClick={() => resumeRef.current()}>
          <strong>{t('minigame.flow.paused')}</strong>
          <span>{t('minigame.flow.resume')}</span>
        </button>
      )}
      {playing && !result && !expired && (
        <button type="button" className="mini-skip" aria-label={t('minigame.common.skip')} title={t('minigame.common.skip')} data-track="mini.skip" onClick={() => onSkip()}>⏭</button>
      )}
      {result && (
        <div className="mini-modal" role="dialog" aria-modal="true" aria-label={title}>
          <div className="mini-modal-card">
            <p className="mini-result">{result.text}</p>
            <strong className="mini-modal-score">{result.score}</strong>
            <button type="button" className="cta photo-tap" disabled={applied} data-boundary="true" onClick={() => { if (applyRef.current) return; applyRef.current = true; setApplied(true); onDone(result.score, { reason: expiredRef.current ? 'timeout' : successRef.current ? 'clear' : 'partial', ms: Math.round(clockRef.current.activeMs) }) }}>{t('minigame.common.apply')}</button>
          </div>
        </div>
      )}
      <div className="mini-fx" aria-hidden="true">
        {cues.map((c) => <div key={c.id} className={`mini-cue ${c.kind} ${c.tone ?? 'plain'}`}>{c.kind === 'intro' && c.tone === 'plain' ? <small>{title}</small> : null}{c.text}</div>)}
      </div>
    </MiniFxContext.Provider>
  )
}
