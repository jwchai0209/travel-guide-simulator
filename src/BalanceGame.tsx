import { useEffect, useMemo, useRef, useState } from 'react'
import { balance } from './data/balance'
import { balanceSafe, makeBalanceCourse, newBalance, scoreBalance, stepBalance, windAt } from './game/stickGames'
import type { Help } from './game/stickGames'
import { useMiniFx } from './miniFxContext'
import { t } from './strings'
import { withHelp } from './ui/helpText'
import StickArea from './ui/StickArea'
import { useSimLoop } from './ui/useSimLoop'
import { useStick } from './ui/useStick'

interface Props {
  rule: string
  seed: number
  help: Help | null
}

const B = balance.stick
const ITEMS = ['🍶', '🥤', '🍪']

// 균형. 흔들리는 기념품 쟁반이다. 스틱을 좌우로 움직여 쟁반이 기울지 않게 한다. 가만히 두면 저절로 기울고 바람이 민다.
export default function BalanceGame({ rule, seed, help }: Props) {
  const fx = useMiniFx()
  const course = useMemo(() => makeBalanceCourse(seed), [seed])
  const [init] = useState(newBalance)
  const sim = useRef(init)
  const [view, setView] = useState(init)
  const stick = useStick({ radius: B.radius })
  const over = view.over || fx.expired
  useEffect(() => { fx.round(1, 1) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useSimLoop(!over, () => { sim.current = stepBalance(sim.current, stick.value.current.x, course, help) }, () => setView(sim.current))
  const s = view
  const score = scoreBalance(s)
  const safe = balanceSafe(help)
  useEffect(() => {
    if (!over) return
    const text = withHelp(t('minigame.balance.result', { safe: s.safeTime.toFixed(1), drops: s.drops, score }), help)
    fx.end(s.t >= B.balance.secs && s.drops < B.balance.maxDrops, { text, score })
  }, [over]) // eslint-disable-line react-hooks/exhaustive-deps
  const left = Math.max(0, B.balance.secs - s.t)
  const wind = windAt(course, s.t)
  const danger = Math.abs(s.theta) > safe
  return (
    <div className="mini-game stick-game">
      <p className="mini-rule">{rule}</p>
      <p className="mini-marks" aria-live="polite">{t('minigame.balance.status', { safe: s.safeTime.toFixed(1), drops: s.drops, max: B.balance.maxDrops })}</p>
      <div className="mini-timer" aria-hidden="true"><span style={{ width: `${(left / B.balance.secs) * 100}%` }} /></div>
      <div className="stick-scene bal-scene" role="img" aria-label={t('minigame.balance.scene_label')}>
        <span className="bal-wind" style={{ opacity: Math.min(1, Math.abs(wind) / B.balance.disturbance + 0.15), transform: `scaleX(${wind >= 0 ? 1 : -1})` }} aria-hidden="true">💨</span>
        <div className="bal-gauge" aria-hidden="true">
          <span className="bal-safe" style={{ width: `${safe * 100}%` }} />
          <span className="bal-mark" style={{ left: `${50 + (s.theta / B.balance.limit) * 50}%` }} data-danger={danger ? 'true' : 'false'} />
        </div>
        <div className="bal-plate" data-danger={danger ? 'true' : 'false'} style={{ transform: `rotate(${s.theta * 24}deg)` }}>
          {ITEMS.slice(0, Math.max(0, B.balance.maxDrops - s.drops)).map((it) => <span key={it} className="bal-item">{it}</span>)}
        </div>
        <div className="bal-hands" aria-hidden="true">🧑‍🍳</div>
      </div>
      <StickArea padProps={stick.padProps} visual={stick.visual} hint={t('minigame.balance.hint')} />
    </div>
  )
}
