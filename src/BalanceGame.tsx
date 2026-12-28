import { useEffect, useMemo, useRef, useState } from 'react'
import { balance } from './data/balance'
import { balanceSafe, gustAhead, makeBalanceCourse, newBalance, scoreBalance, stepBalance, windAt } from './game/stickGames'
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
// 바람 막대가 가득 차는 세기이다. 돌풍이 가장 센 순간에 가깝다.
const WIND_FULL = B.balance.gustAmp + B.balance.disturbance * 0.5

// 균형. 흔들리는 기념품 쟁반이다. 스틱을 오른쪽으로 밀면 쟁반의 오른쪽이 내려가고 왼쪽으로 밀면 왼쪽이 내려간다.
// 가만히 두면 저절로 기울고 바람이 민다. 돌풍은 닿기 전에 방향이 미리 보인다.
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
  const ahead = gustAhead(course, s.t)
  const danger = Math.abs(s.theta) > safe
  const strength = Math.min(1, Math.abs(wind) / WIND_FULL)
  return (
    <div className="mini-game stick-game">
      <p className="mini-rule">{rule}</p>
      <p className="mini-marks" aria-live="polite">{t('minigame.balance.status', { safe: s.safeTime.toFixed(1), drops: s.drops, max: B.balance.maxDrops })}</p>
      <div className="bal-timerow" aria-hidden="true">
        <span className="bal-label">{t('minigame.balance.label_time')} {Math.ceil(left)}{t('minigame.balance.sec')}</span>
        <div className="mini-timer"><span style={{ width: `${(left / B.balance.secs) * 100}%` }} /></div>
      </div>
      <div className="stick-scene bal-scene" role="img" aria-label={t('minigame.balance.scene_label')}>
        <div className="bal-hud">
          {/* 기울기 막대. 흰 표시가 초록 구간 안에 있어야 한다. */}
          <div className="bal-row" data-kind="tilt">
            <span className="bal-label">{t('minigame.balance.label_tilt')}</span>
            <div className="bal-gauge" aria-hidden="true">
              <span className="bal-safe" style={{ width: `${safe * 100}%` }} />
              <span className="bal-mark" style={{ left: `${50 + (s.theta / B.balance.limit) * 50}%` }} data-danger={danger ? 'true' : 'false'} />
            </div>
          </div>
          {/* 바람 막대. 가운데에서 바람이 부는 쪽으로 차오르고 화살표가 방향과 세기를 보인다. */}
          <div className="bal-row" data-kind="wind">
            <span className="bal-label">{t('minigame.balance.label_wind')}</span>
            <div className="bal-windbar" aria-hidden="true">
              <span className="bal-windfill" style={{ left: wind >= 0 ? '50%' : `${50 - strength * 50}%`, width: `${strength * 50}%` }} />
              <i className="bal-windmid" />
              <b className="bal-windarrow" style={{ opacity: 0.35 + strength * 0.65 }}>{strength < 0.08 ? '' : wind >= 0 ? '▶'.repeat(1 + Math.round(strength * 2)) : '◀'.repeat(1 + Math.round(strength * 2))}</b>
            </div>
          </div>
        </div>
        <span className="bal-gustwarn" data-dir={ahead === 0 ? '' : ahead > 0 ? 'right' : 'left'} aria-live="polite">{ahead === 0 ? '' : ahead > 0 ? t('minigame.balance.gust_right') : t('minigame.balance.gust_left')}</span>
        <span className="bal-streaks" data-dir={wind >= 0 ? 'right' : 'left'} style={{ opacity: 0.2 + strength * 0.8 }} aria-hidden="true">{'💨 '.repeat(2 + Math.round(strength * 3))}</span>
        <div className="bal-plate" data-danger={danger ? 'true' : 'false'} style={{ transform: `translateX(${wind * 7}px) rotate(${s.theta * 24}deg)` }}>
          {ITEMS.slice(0, Math.max(0, B.balance.maxDrops - s.drops)).map((it) => <span key={it} className="bal-item">{it}</span>)}
        </div>
        <div className="bal-hands" aria-hidden="true">🧑‍🍳</div>
      </div>
      <StickArea padProps={stick.padProps} visual={stick.visual} hint={t('minigame.balance.hint')} />
    </div>
  )
}
