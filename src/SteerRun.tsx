import { useEffect, useMemo, useRef, useState } from 'react'
import { balance } from './data/balance'
import { makeSteerCourse, newSteer, scoreSteer, stepSteer } from './game/stickGames'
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
  // 장소 스킨의 바닥 색 이름이다. pier와 coast와 alley이다.
  theme?: string
}

const B = balance.stick
const FLOOR: Record<string, string> = { pier: '#8a6a45', coast: '#5b6068', alley: '#8c8577' }
const WALKERS = ['🚶', '🧍', '🚶‍♀️', '🧑‍🦯']
// 화면 위쪽으로 보이는 거리이다. 손님은 이만큼 앞에 서 있다.
const VIEW_AHEAD = 22

// 연속 조향. 인파 속에서 떨어진 손님에게 간다. 앞으로는 저절로 가고 스틱 가로 값으로 옆으로 움직인다. 부딪히면 잠깐 느려질 뿐 끝나지 않는다.
export default function SteerRun({ rule, seed, help, theme = 'pier' }: Props) {
  const fx = useMiniFx()
  const course = useMemo(() => makeSteerCourse(seed), [seed])
  const [init] = useState(() => newSteer(course))
  const sim = useRef(init)
  const [view, setView] = useState(init)
  const stick = useStick({ radius: B.radius })
  const over = view.over || fx.expired
  useEffect(() => { fx.round(1, 1) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useSimLoop(!over, () => { sim.current = stepSteer(sim.current, stick.value.current.x, help) }, () => setView(sim.current))
  const s = view
  const score = scoreSteer(s)
  useEffect(() => {
    if (!over) return
    fx.end(s.finishedAt !== null, { text: withHelp(t('minigame.steer.result', { percent: Math.round((s.d / B.steer.length) * 100), hits: s.hits, score }), help), score })
  }, [over]) // eslint-disable-line react-hooks/exhaustive-deps
  // 화면에서 가로 위치는 비율이고 세로는 진행 거리 차이이다. 플레이어는 화면 아래쪽 82퍼센트 자리에 서 있다.
  const top = (y: number) => 82 - ((y - s.d) / VIEW_AHEAD) * 82
  const goalTop = top(B.steer.length)
  return (
    <div className="mini-game stick-game">
      <p className="mini-rule">{rule}</p>
      <p className="mini-marks" aria-live="polite">{t('minigame.steer.status', { percent: Math.round((s.d / B.steer.length) * 100), hits: s.hits })}</p>
      <div className="stick-scene steer-scene" style={{ background: FLOOR[theme] ?? FLOOR.pier }} role="img" aria-label={t('minigame.steer.scene_label')}>
        {s.obstacles.map((o) => {
          const y = top(o.y)
          if (y < -10 || y > 110) return null
          return <span key={o.id} className={`steer-walker ${o.hit ? 'hit' : ''}`} style={{ left: `${o.x * 100}%`, top: `${y}%` }} aria-hidden="true">{WALKERS[o.id % WALKERS.length]}</span>
        })}
        {goalTop > -10 && <span className="steer-goal" style={{ top: `${goalTop}%` }} aria-hidden="true">🧑‍🤝‍🧑</span>}
        <span className="steer-me" data-slow={s.slowLeft > 0 ? 'true' : 'false'} style={{ left: `${s.x * 100}%` }} aria-hidden="true">🧳</span>
      </div>
      <StickArea padProps={stick.padProps} visual={stick.visual} hint={t('minigame.steer.hint')} />
    </div>
  )
}
