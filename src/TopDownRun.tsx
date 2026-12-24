import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { RUN_LANES, RUN_SECS, RUN_VIEW, arrived, makeCourse, moveLane, runScore, startRun, stepRun } from './game/runner'
import type { RunState } from './game/runner'
import { useMiniFx } from './miniFxContext'
import { t } from './strings'

interface Props {
  // 장소별 바닥과 장애물 묶음이다. pier와 coast와 alley이다.
  theme: string
  guestId?: string
  rule: string
  onDone: (score: number) => void
  onSkip: () => void
}

// 장소 그림이 있으면 쓰고 없으면 이모지로 대신한다. 그림은 assets/minigame/runner 에서 자동 반영된다.
const files = import.meta.glob('../assets/minigame/runner/**/*.{webp,png}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const art = (path: string): string | undefined => files[`../assets/minigame/runner/${path}.webp`] ?? files[`../assets/minigame/runner/${path}.png`]

interface Theme { obstacles: { id: string; emoji: string }[]; goal: string; goalEmoji: string; floor: string }
const THEMES: Record<string, Theme> = {
  pier: { obstacles: [{ id: 'rope-coil', emoji: '🪢' }, { id: 'barrel', emoji: '🛢️' }, { id: 'gull', emoji: '🐦' }], goal: 'pier-goal', goalEmoji: '🚢', floor: 'pier' },
  coast: { obstacles: [{ id: 'cone', emoji: '🚧' }, { id: 'bike', emoji: '🚲' }, { id: 'sand', emoji: '🏖️' }], goal: 'coast-goal', goalEmoji: '🛖', floor: 'coast' },
  alley: { obstacles: [{ id: 'pot', emoji: '🪴' }, { id: 'moped', emoji: '🛵' }, { id: 'cat', emoji: '🐈' }], goal: 'alley-goal', goalEmoji: '🏪', floor: 'alley' },
}
const FLOOR_COLOR: Record<string, string> = { pier: '#8a6a45', coast: '#5b6068', alley: '#8c8577' }

// 플레이어 줄이 화면 아래에서 차지하는 높이 비율이다.
const PLAYER_AT = 0.82
const SWIPE_MIN = 30

// 탑뷰 달리기. 손님이 제자리에서 걷고 바닥이 위에서 아래로 흐른다. 좌우로 쓸어 줄을 바꿔 장애물을 피해 목적지까지 간다.
export default function TopDownRun({ theme, guestId, rule, onDone, onSkip }: Props) {
  const fx = useMiniFx()
  const nowOf = fx.now
  const th = THEMES[theme] ?? THEMES.pier
  const course = useMemo(() => makeCourse(), [])
  // 줄마다 장애물 그림을 고정해 둔다. 같은 줄은 항상 같은 그림이다.
  const looks = useMemo(() => course.map((r) => r.blocked.map(() => th.obstacles[Math.floor(Math.random() * th.obstacles.length)])), [course, th])
  const [s, setS] = useState<RunState>(startRun)
  const [left, setLeft] = useState(RUN_SECS)
  const [flash, setFlash] = useState<'left' | 'right' | null>(null)
  const sRef = useRef(s)
  const start = useRef(-1)
  const last = useRef(-1)
  const finished = arrived(s) || left <= 0 || fx.expired
  const score = runScore(s)

  useEffect(() => {
    if (finished) return
    let raf = 0
    const tick = () => {
      const n = nowOf()
      if (start.current < 0) { start.current = n; last.current = n }
      const dt = Math.min(0.1, (n - last.current) / 1000)
      last.current = n
      const next = stepRun(sRef.current, dt, course)
      sRef.current = next
      setS(next)
      if (next.hitNow) fx.roundResult(false)
      const rest = Math.max(0, RUN_SECS - (n - start.current) / 1000)
      setLeft(rest)
      if (rest > 0 && !arrived(next)) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [finished, nowOf, course]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (finished) fx.end(arrived(s)) }, [finished]) // eslint-disable-line react-hooks/exhaustive-deps

  const go = (dir: -1 | 1) => {
    if (finished) return
    const next = moveLane(sRef.current, dir)
    sRef.current = next
    setS(next)
    setFlash(dir < 0 ? 'left' : 'right')
    window.setTimeout(() => setFlash(null), 350)
  }
  const down = useRef<number | null>(null)
  const onDown = (e: PointerEvent) => { down.current = e.clientX }
  const onUp = (e: PointerEvent) => {
    const x0 = down.current
    down.current = null
    if (x0 === null) return
    const dx = e.clientX - x0
    if (Math.abs(dx) >= SWIPE_MIN) return go(dx < 0 ? -1 : 1)
    // 짧게 누르면 누른 쪽 반으로 한 줄 옮긴다.
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    go(e.clientX < r.left + r.width / 2 ? -1 : 1)
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1) }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  const yOf = (at: number) => (PLAYER_AT - ((at - s.p) / RUN_VIEW) * PLAYER_AT) * 100
  const floorUrl = art(`floor/${th.floor}`)
  const walker = guestId ? art(`walker/${guestId}-walk-${(Math.floor(s.p * 40) % 4) + 1}`) : undefined
  const laneW = 100 / RUN_LANES
  return (
    <div className="mini-game">
      <p className="mini-rule">{rule}</p>
      <p className="mini-marks" aria-label={t('minigame.run.status_label')}>{t('minigame.run.status', { percent: Math.round(s.p * 100), hits: s.hits })}</p>
      <div className="mini-timer" aria-hidden="true"><span style={{ width: `${(left / RUN_SECS) * 100}%` }} /></div>
      <div
        className={`run-field ${s.slowLeft > 0 ? 'slow' : ''}`}
        data-track="run.field"
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={() => { down.current = null }}
        role="application"
        aria-label={t('minigame.run.field_label')}
        style={{ backgroundColor: FLOOR_COLOR[th.floor], ...(floorUrl ? { backgroundImage: `url(${floorUrl})`, backgroundSize: '100% auto', backgroundPositionY: `${(s.p * 3000).toFixed(0)}px` } : { backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.12) 0 6px, transparent 6px 44px)', backgroundPositionY: `${(s.p * 3000).toFixed(0)}px` }) }}
      >
        {['left', 'right'].map((side) => {
          const url = art(`floor/${th.floor}-${side}`)
          return url ? <span key={side} className={`run-edge ${side}`} style={{ backgroundImage: `url(${url})`, backgroundPositionY: `${(s.p * 3000).toFixed(0)}px` }} aria-hidden="true" /> : null
        })}
        <div className="run-lanes" aria-hidden="true">{[1, 2].map((i) => <span key={i} style={{ left: `${laneW * i}%` }} />)}</div>
        {course.map((row, i) => row.blocked.map((lane, k) => {
          const y = yOf(row.at)
          if (y < -12 || y > 112) return null
          const ob = looks[i][k]
          const url = art(`obstacles/${ob.id}`)
          return <span key={`${i}-${lane}`} className="run-ob" style={{ left: `${laneW * lane + laneW / 2}%`, top: `${y}%` }}>{url ? <img src={url} alt="" draggable={false} /> : ob.emoji}</span>
        }))}
        {(() => { const y = yOf(1); return y > -30 && y < 112 ? <span className="run-goal" style={{ top: `${y}%` }}>{art(`goal/${th.goal}`) ? <img src={art(`goal/${th.goal}`)} alt="" draggable={false} /> : th.goalEmoji}</span> : null })()}
        <span className={`run-player ${s.hitNow ? 'hit' : ''}`} style={{ left: `${laneW * s.lane + laneW / 2}%`, top: `${PLAYER_AT * 100}%` }}>
          {walker ? <img src={walker} alt="" draggable={false} /> : <span className={`run-walker f${Math.floor(s.p * 40) % 2}`}>🚶</span>}
        </span>
        {flash && <span className="run-dir" aria-live="polite">{flash === 'left' ? '⬅️' : '➡️'}</span>}
      </div>
      {finished && (
        <>
          <p className="mini-result">{arrived(s) ? t('minigame.run.success', { hits: s.hits, score }) : t('minigame.run.fail', { percent: Math.round(s.p * 100), score })}</p>
          <button type="button" className="cta photo-tap" onClick={() => onDone(score)}>{t('minigame.common.apply')}</button>
        </>
      )}
      {!finished && <button type="button" className="ghost" onClick={onSkip}>{t('minigame.common.skip')}</button>}
    </div>
  )
}
