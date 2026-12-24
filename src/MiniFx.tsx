import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { MINI_HIDDEN_LIMIT_MS, MINI_MAX_MS, newClock, remainingSecs, tickClock } from './game/miniClock'
import { MiniFxContext } from './miniFxContext'
import type { MiniFx } from './miniFxContext'
import { t } from './strings'


interface Cue {
  id: number
  kind: 'intro' | 'round' | 'ok' | 'fail' | 'end'
  text: string
  tone?: 'good' | 'bad' | 'plain'
}

const INTRO_READY_MS = 700
const INTRO_GO_MS = 600

export function MiniFlow({ title, onSkip, children }: { title: string; onSkip: () => void; children: ReactNode }) {
  const [playing, setPlaying] = useState(false)
  const [cues, setCues] = useState<Cue[]>([])
  const [expired, setExpired] = useState(false)
  const [left, setLeft] = useState(MINI_MAX_MS / 1000)
  const ended = useRef(false)
  const clockRef = useRef(newClock())
  const pausedRef = useRef(false)
  const skipFired = useRef(false)
  const resumeRef = useRef<() => void>(() => {})
  const [paused, setPaused] = useState(false)
  const expiredRef = useRef(false)
  const nextId = useRef(1)
  const skipRef = useRef(onSkip)
  useEffect(() => { skipRef.current = onSkip })

  const show = useCallback((kind: Cue['kind'], text: string, tone: Cue['tone'] = 'plain', ms = 900) => {
    const id = nextId.current++
    setCues((c) => [...c.filter((x) => x.kind !== kind || kind === 'intro'), { id, kind, text, tone }])
    window.setTimeout(() => setCues((c) => c.filter((x) => x.id !== id)), ms)
  }, [])

  // 시작 연출. 준비와 시작을 보이고 놀이를 올린다. 시계는 놀이가 올라온 뒤부터 간다.
  useEffect(() => {
    show('intro', t('minigame.flow.ready'), 'plain', INTRO_READY_MS)
    const a = window.setTimeout(() => show('intro', t('minigame.flow.go'), 'good', INTRO_GO_MS), INTRO_READY_MS)
    const b = window.setTimeout(() => setPlaying(true), INTRO_READY_MS + INTRO_GO_MS)
    return () => { window.clearTimeout(a); window.clearTimeout(b) }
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
      if (!pausedRef.current && hiddenAt === null) clockRef.current = tickClock(clockRef.current, n - last, false)
      last = n
      const c = clockRef.current
      setLeft(remainingSecs(c))
      if (c.expired) {
        expiredRef.current = true
        setExpired(true)
        show('end', t('minigame.flow.timeout'), 'bad', 1400)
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
        clockRef.current = tickClock(clockRef.current, n - hiddenAt, true)
        hiddenAt = null
        last = n
        if (clockRef.current.skipped) doSkip()
      }
    }
    resumeRef.current = () => { last = performance.now(); setPause(false) }
    document.addEventListener('visibilitychange', onVis)
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); window.clearTimeout(hideTimer); document.removeEventListener('visibilitychange', onVis) }
  }, [playing, show])

  const round = useCallback((n: number, total: number) => { if (total > 1) show('round', t('minigame.flow.round', { n, total }), 'plain', 800) }, [show])
  const roundResult = useCallback((ok: boolean) => show(ok ? 'ok' : 'fail', ok ? '⭕' : '❌', ok ? 'good' : 'bad', 550), [show])
  const end = useCallback((success: boolean) => {
    if (ended.current) return
    ended.current = true
    if (!expiredRef.current) show('end', success ? t('minigame.flow.success') : t('minigame.flow.fail'), success ? 'good' : 'plain', 1400)
  }, [show])
  const now = useCallback(() => clockRef.current.activeMs, [])
  const value = useMemo<MiniFx>(() => ({ expired, round, roundResult, end, now, paused }), [expired, round, roundResult, end, now, paused])

  return (
    <MiniFxContext.Provider value={value}>
      {playing && (
        <div className="mini-total" role="timer" aria-label={t('minigame.flow.total_label')}>
          <div className="mini-total-bar" aria-hidden="true"><span style={{ width: `${(left / (MINI_MAX_MS / 1000)) * 100}%` }} /></div>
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
      <div className="mini-fx" aria-hidden="true">
        {cues.map((c) => <div key={c.id} className={`mini-cue ${c.kind} ${c.tone ?? 'plain'}`}>{c.kind === 'intro' && c.tone === 'plain' ? <small>{title}</small> : null}{c.text}</div>)}
      </div>
    </MiniFxContext.Provider>
  )
}
