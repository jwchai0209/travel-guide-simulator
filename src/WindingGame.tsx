import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { balance } from './data/balance'
import { angularDelta, newWind, scoreWind, stepWind } from './game/stickGames'
import type { Help } from './game/stickGames'
import { useMiniFx } from './miniFxContext'
import { t } from './strings'
import { withHelp } from './ui/helpText'
import { useSimLoop } from './ui/useSimLoop'

interface Props {
  rule: string
  help: Help | null
}

const B = balance.stick.winding
// 키보드로 감을 때의 각속도이다. 장력이 한계 아래에서 안정되는 값이다.
const KEY_OMEGA = 6.5

// 줄 감기. 릴 둘레를 따라 원을 그리며 줄을 감는다. 빨리 돌릴수록 장력이 올라 한계를 넘으면 줄이 풀린다. 쉬면 장력이 내려간다.
// 릴의 중심이 고정되어 있어 엄지가 릴 위에서 원을 그리면 된다. 키보드는 스페이스를 누르고 있으면 일정한 속도로 감긴다.
export default function WindingGame({ rule, help }: Props) {
  const fx = useMiniFx()
  const [init] = useState(newWind)
  const sim = useRef(init)
  const reel = useRef<HTMLDivElement>(null)
  const pointer = useRef<{ id: number; angle: number; at: number } | null>(null)
  // 마지막으로 잰 각속도이다. 손이 멈추면 0으로 떨어진다.
  const omega = useRef(0)
  const key = useRef(false)
  const [view, setView] = useState(init)
  const [spin, setSpin] = useState(0)
  const spinRef = useRef(0)
  const over = view.over || fx.expired
  useEffect(() => { fx.round(1, 1) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const down = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); key.current = true } }
    const up = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter') key.current = false }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])

  const angleOf = (e: PointerEvent) => {
    const r = reel.current?.getBoundingClientRect()
    return r ? Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) : 0
  }
  const onDown = (e: PointerEvent) => {
    if (pointer.current) return
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    pointer.current = { id: e.pointerId, angle: angleOf(e), at: performance.now() }
  }
  const onMove = (e: PointerEvent) => {
    const p = pointer.current
    if (!p || p.id !== e.pointerId) return
    const now = performance.now()
    const a = angleOf(e)
    const dt = Math.max(0.008, (now - p.at) / 1000)
    omega.current = Math.abs(angularDelta(p.angle, a)) / dt
    spinRef.current += angularDelta(p.angle, a)
    pointer.current = { id: p.id, angle: a, at: now }
  }
  const stop = (e: PointerEvent) => {
    if (pointer.current?.id === e.pointerId) { pointer.current = null; omega.current = 0 }
  }

  useSimLoop(!over, () => {
    // 손이 멈추면 각속도가 서서히 줄어든다.
    omega.current *= pointer.current ? 0.985 : 0.9
    const w = key.current ? KEY_OMEGA : Math.min(omega.current, B.omegaMax * 1.6)
    if (key.current) spinRef.current += KEY_OMEGA * (1 / 60)
    sim.current = stepWind(sim.current, w, help)
  }, () => { setSpin(spinRef.current); setView(sim.current) })

  const s = view
  const score = scoreWind(s)
  useEffect(() => {
    if (!over) return
    fx.end(s.p >= 100, { text: withHelp(t('minigame.winding.result', { percent: Math.round(s.p), slips: s.slips, score }), help), score })
  }, [over]) // eslint-disable-line react-hooks/exhaustive-deps
  const danger = s.tension > B.limit * 0.9
  return (
    <div className="mini-game stick-game">
      <p className="mini-rule">{rule}</p>
      <p className="mini-marks" aria-live="polite">{t('minigame.winding.status', { percent: Math.round(s.p), slips: s.slips })}</p>
      <div className="wind-bars" aria-hidden="true">
        <div className="wind-bar"><span className="wind-fill" style={{ width: `${s.p}%` }} /></div>
        <div className="wind-bar tension" data-danger={danger ? 'true' : 'false'}><span className="wind-fill" style={{ width: `${Math.min(1, s.tension / 1.2) * 100}%` }} /><i className="wind-limit" style={{ left: `${(B.limit / 1.2) * 100}%` }} /></div>
      </div>
      <div className="stick-scene wind-scene">
        <div ref={reel} className="wind-reel" role="group" aria-label={t('minigame.winding.reel_label')} data-track="winding.reel" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={stop} onPointerCancel={stop}>
          <span className="wind-handle" style={{ transform: `rotate(${spin}rad)` }}>🎣</span>
          <span className="wind-hint">{t('minigame.winding.hint')}</span>
        </div>
      </div>
    </div>
  )
}
