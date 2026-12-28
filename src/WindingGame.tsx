import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { balance } from './data/balance'
import { angularDelta, makeWindCourse, newWind, scoreWind, stepWind, surgeNow, surgeSoon } from './game/stickGames'
import type { Help } from './game/stickGames'
import { useMiniFx } from './miniFxContext'
import { t } from './strings'
import { withHelp } from './ui/helpText'
import { useSimLoop } from './ui/useSimLoop'

interface Props {
  rule: string
  seed: number
  help: Help | null
}

const B = balance.stick.winding
// 키보드로 감을 때의 각속도이다. 장력이 한계 아래에서 안정되는 값이다.
const KEY_OMEGA = 6.5

// 줄 감기. 릴 둘레를 따라 시계 방향으로 원을 그리며 줄을 감는다. 빨리 돌릴수록 장력이 올라간다.
// 물고기가 쉬다가 갑자기 당기는 순간이 있다. 그때 빨리 감고 있으면 장력이 한계를 넘어 줄이 풀리니 손을 멈춰야 한다. 당기기 전에 미리 알려 준다.
// 릴의 중심이 고정되어 있어 엄지가 릴 위에서 원을 그리면 된다. 키보드는 스페이스를 누르고 있으면 일정한 속도로 감긴다.
export default function WindingGame({ rule, seed, help }: Props) {
  const fx = useMiniFx()
  const course = useMemo(() => makeWindCourse(seed), [seed])
  const [init] = useState(newWind)
  const sim = useRef(init)
  const [view, setView] = useState(init)
  const reel = useRef<HTMLDivElement>(null)
  const pointer = useRef<{ id: number; angle: number; at: number } | null>(null)
  // 마지막으로 잰 각속도이다. 손이 멈추면 0으로 떨어진다.
  const omega = useRef(0)
  const key = useRef(false)
  const [spin, setSpin] = useState(0)
  const spinRef = useRef(0)
  // 지금 감고 있는지이다. 당기는 순간에 멈추지 않고 감고 있을 때만 릴이 떨린다.
  const winding = useRef(false)
  const [still, setStill] = useState(true)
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
    const d = angularDelta(p.angle, a)
    const dt = Math.max(0.008, (now - p.at) / 1000)
    // 시계 방향(화면에서 각도가 늘어나는 쪽)만 감긴다. 반대로 돌리면 감기지 않는다.
    omega.current = d > 0 ? d / dt : 0
    spinRef.current += d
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
    winding.current = w > B.omegaMax * 0.25
    sim.current = stepWind(sim.current, w, course, help)
  }, () => { setSpin(spinRef.current); setView(sim.current); setStill(!winding.current) })

  const s = view
  const score = scoreWind(s)
  useEffect(() => {
    if (!over) return
    fx.end(s.p >= 100, { text: withHelp(t('minigame.winding.result', { percent: Math.round(s.p), slips: s.slips, score }), help), score })
  }, [over]) // eslint-disable-line react-hooks/exhaustive-deps
  const danger = s.tension > B.limit * 0.9
  const pulling = surgeNow(course, s.t)
  const soon = !pulling && surgeSoon(course, s.t)
  return (
    <div className="mini-game stick-game">
      <p className="mini-rule">{rule}</p>
      <p className="mini-marks" aria-live="polite">{t('minigame.winding.status', { percent: Math.round(s.p), slips: s.slips })}</p>
      <div className="wind-bars" aria-hidden="true">
        <div className="wind-bar"><span className="wind-fill" style={{ width: `${s.p}%` }} /></div>
        <div className="wind-bar tension" data-danger={danger ? 'true' : 'false'}><span className="wind-fill" style={{ width: `${Math.min(1, s.tension / 1.2) * 100}%` }} /><i className="wind-limit" style={{ left: `${(B.limit / 1.2) * 100}%` }} /></div>
      </div>
      <div className="stick-scene wind-scene" data-fish={pulling ? 'pull' : soon ? 'soon' : 'rest'} data-shake={pulling && !still ? 'true' : 'false'}>
        <p className="wind-fish" aria-live="assertive">{pulling ? t('minigame.winding.surge_now') : soon ? t('minigame.winding.surge_soon') : t('minigame.winding.surge_rest')}</p>
        <div ref={reel} className="wind-reel" role="group" aria-label={t('minigame.winding.reel_label')} data-track="winding.reel" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={stop} onPointerCancel={stop}>
          <span className="wind-cw" aria-hidden="true">↻</span>
          <span className="wind-handle" style={{ transform: `rotate(${spin}rad)` }}>🎣</span>
          <span className="wind-hint">{t('minigame.winding.hint')}</span>
        </div>
      </div>
    </div>
  )
}
