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
import Sprite from './ui/Sprite'
import { npcSheet } from './data/sprites'
import type { NpcRole } from './data/sprites'

interface Props {
  rule: string
  seed: number
  help: Help | null
  // 장소 스킨의 바닥 색 이름이다. pier와 coast와 alley이다.
  theme?: string
  // 찾아갈 손님이다. 길 끝에 손님 그림으로 서 있다.
  guestId?: string
  // 길 끝에 서 있는 손님 시트이다. 정면 칸을 쓴다.
  guestSheets?: string[]
}

const B = balance.stick
const FLOOR: Record<string, string> = { pier: '#8a6a45', coast: '#5b6068', alley: '#8c8577' }
// 기존에 만들어 둔 위에서 본 걷기 그림이다. 가이드와 행인과 손님이 모두 여기서 나온다.
const files = import.meta.glob('../assets/minigame/runner/walker/*.{webp,png}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const walkerArt = (id: string, frame: number | 'stand'): string | undefined => {
  const name = frame === 'stand' ? `${id}-stand` : `${id}-walk-${frame}`
  return files[`../assets/minigame/runner/walker/${name}.webp`] ?? files[`../assets/minigame/runner/walker/${name}.png`]
}
// 행인은 정면에 가까운 걷기 칸(셋째에서 다섯째 칸)으로 가이드 쪽으로 걸어 내려온다.
const PED_ROLES: NpcRole[] = ['passerby', 'adult', 'elderly', 'passerby', 'job']
const FRONT_WALK: [number, number] = [2, 4]
// 길 위 고정 건물이다. 그림이 없어 이모지로 둔다.
const STATIC_ART = ['🏪', '🛖', '🗿', '🚧']
// 화면 위쪽으로 보이는 거리이다. 손님은 이만큼 앞에 서 있다.
const VIEW_AHEAD = 24
// 가이드가 서 있는 세로 위치(퍼센트)이다.
const ME_TOP = 68

// 연속 조향. 가이드가 캐리어를 끌고 인파를 헤치며 길 끝에서 기다리는 손님에게 간다. 앞으로는 저절로 가고 스틱 가로 값으로 옆으로 움직인다.
// 부딪히면 잠깐 느려질 뿐 끝나지 않는다. 바닥을 비스듬히 눕혀 멀리까지 보이게 했다.
export default function SteerRun({ rule, seed, help, theme = 'pier', guestId = 'family', guestSheets = [] }: Props) {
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
  // 가이드는 손님과 다른 인물이다. 행인은 가이드와 손님을 뺀 인물에서 고른다.
  const guide = guestId === 'solo-m' ? 'solo-f' : 'solo-m'
  // 화면에서 가로 위치는 비율이고 세로는 진행 거리 차이이다. 가이드는 화면 아래쪽 82퍼센트 자리에 서 있다.
  // 손님에 가까울수록 확대되고 앞이 덜 보여 어려워진다.
  const p = s.d / B.steer.length
  const zoom = 1 + (B.steer.zoomEnd - 1) * p
  const ahead = VIEW_AHEAD * (1 - (1 - B.steer.aheadEnd) * p)
  const top = (y: number) => ME_TOP - ((y - s.d) / ahead) * ME_TOP
  const goalTop = top(B.steer.length)
  const frame = 1 + (Math.floor(s.t * 9) % 4)
  const meImg = walkerArt(guide, frame)
  const goalImg = walkerArt(guestId, 'stand')
  const leftM = Math.max(0, Math.round(B.steer.length - s.d))
  return (
    <div className="mini-game stick-game">
      <p className="mini-rule">{rule}</p>
      <p className="mini-marks" aria-live="polite">{t('minigame.steer.status', { left: leftM, hits: s.hits })}</p>
      <div className="stick-scene steer-scene" role="img" aria-label={t('minigame.steer.scene_label')}>
        <div className="steer-plane" style={{ background: FLOOR[theme] ?? FLOOR.pier, transform: `rotateX(27deg) scale(${zoom.toFixed(3)})` }}>
          <i className="steer-lines" style={{ backgroundPositionY: `${(1.28 * ME_TOP * s.d / ahead).toFixed(2)}cqh` }} />
          {s.obstacles.map((o) => {
            const y = top(o.y)
            if (y < -12 || y > 112) return null
            if (o.kind === 'static') {
              return <span key={o.id} className={`steer-walker steer-static ${o.hit ? 'hit' : ''}`} style={{ left: `${o.x * 100}%`, top: `${y}%` }} aria-hidden="true">{STATIC_ART[o.id % STATIC_ART.length]}</span>
            }
            const sheet = npcSheet(PED_ROLES[o.id % PED_ROLES.length], String(o.id * 7 + 3))
            return (
              <span key={o.id} className={`steer-walker ${o.hit ? 'hit' : ''}`} style={{ left: `${o.x * 100}%`, top: `${y}%` }} aria-hidden="true">
                <Sprite sheet={sheet} anim="walk" range={FRONT_WALK} fps={5} phase={(o.id % 5) / 5} />
              </span>
            )
          })}
          {goalTop > -14 && (
            <span className="steer-goal" style={{ top: `${goalTop}%` }} aria-hidden="true">
              {guestSheets.length > 0 ? <span className="steer-goal-party">{guestSheets.map((sh) => <Sprite key={sh} sheet={sh} anim="talk" />)}</span> : goalImg ? <img src={goalImg} alt="" draggable={false} /> : '🧑‍🤝‍🧑'}
              <b className="steer-tag">{t('minigame.steer.guest_tag')}</b>
            </span>
          )}
          <span className="steer-case" data-slow={s.slowLeft > 0 ? 'true' : 'false'} style={{ left: `${s.x * 100}%`, top: `${ME_TOP + 8}%`, transform: `translate(-50%, 0) rotate(${(-s.vx * 24).toFixed(1)}deg)` }} aria-hidden="true">🧳</span>
          <span className="steer-me" data-slow={s.slowLeft > 0 ? 'true' : 'false'} style={{ left: `${s.x * 100}%`, top: `${ME_TOP}%` }} aria-hidden="true">
            {meImg ? <img src={meImg} alt="" draggable={false} /> : '🧑'}
          </span>
        </div>
        <span className="steer-dist" aria-hidden="true">{t('minigame.steer.dist', { left: leftM })}</span>
      </div>
      <StickArea padProps={stick.padProps} visual={stick.visual} hint={t('minigame.steer.hint')} />
    </div>
  )
}
