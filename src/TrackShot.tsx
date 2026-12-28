import { useEffect, useMemo, useRef, useState } from 'react'
import { balance } from './data/balance'
import { finishTrack, hitRadius, makeTrackCourse, newTrack, occluded, stepTrack, subjectAt, takeShot, walkerAt } from './game/stickGames'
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
  // 장소 스킨의 이모지이다.
  scene?: string
  subject?: string
}

const B = balance.stick

// 추적 셔터. 움직이는 피사체를 스틱으로 조준하고 잠금이 차면 손을 떼어 찍는다. 행인이 지나가며 가린다. 사진은 세 장까지이고 가장 좋은 한 장이 점수이다.
export default function TrackShot({ rule, seed, help, scene = '🏞️', subject = '🐈' }: Props) {
  const fx = useMiniFx()
  const course = useMemo(() => makeTrackCourse(seed), [seed])
  const [init] = useState(newTrack)
  const sim = useRef(init)
  const [view, setView] = useState(init)
  const [flash, setFlash] = useState(false)
  const [last, setLast] = useState<number | null>(null)
  const over = view.over || fx.expired
  const shoot = () => {
    if (sim.current.over) return
    const before = sim.current.best
    sim.current = takeShot(sim.current, course, help)
    setView(sim.current)
    setLast(sim.current.best >= before ? sim.current.best : before)
    setFlash(true)
    window.setTimeout(() => setFlash(false), 160)
    fx.roundResult(true)
  }
  const stick = useStick({ radius: B.radius, onRelease: shoot })
  useEffect(() => { fx.round(1, 1) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useSimLoop(!over, () => {
    const v = stick.value.current
    sim.current = stepTrack(sim.current, { x: v.x, y: v.y }, course, help)
    // 시간이 끝났는데 아직 안 찍었으면 그 순간의 조준점으로 찍힌 것으로 본다. 점수는 finishTrack 이 낸다.
  }, () => setView(sim.current))
  const s = view
  const score = finishTrack(s, course, help)
  useEffect(() => {
    if (!over) return
    fx.end(s.shots > 0, { text: withHelp(t('minigame.tracking.result', { shots: s.shots, score }), help), score })
  }, [over]) // eslint-disable-line react-hooks/exhaustive-deps
  const sub = subjectAt(course, s.t)
  const walker = walkerAt(course, s.t)
  const r = hitRadius(help)
  const blocked = occluded(course, s.t)
  return (
    <div className="mini-game stick-game">
      <p className="mini-rule">{rule}</p>
      <p className="mini-marks" aria-live="polite">{t('minigame.tracking.status', { shots: s.shots, max: B.tracking.maxShots, best: s.best })}</p>
      <div className="mini-timer" aria-hidden="true"><span style={{ width: `${Math.max(0, 1 - s.t / B.tracking.secs) * 100}%` }} /></div>
      <div className="stick-scene trk-scene" role="img" aria-label={t('minigame.tracking.scene_label')}>
        <span className="trk-bg" aria-hidden="true">{scene}</span>
        <span className="trk-subject" style={{ left: `${sub.x * 100}%`, top: `${sub.y * 100}%` }} aria-hidden="true">{subject}</span>
        <span className="trk-walker" style={{ left: `${walker.x * 100}%`, top: `${walker.y * 100}%` }} aria-hidden="true">🚶</span>
        <span className="trk-aim" data-locked={s.lock >= 1 ? 'true' : 'false'} data-blocked={blocked ? 'true' : 'false'} style={{ left: `${s.aim.x * 100}%`, top: `${s.aim.y * 100}%`, width: `${r * 200}%`, height: 0, paddingBottom: `${r * 200}%` }}>
          <i className="trk-lock" style={{ transform: `scale(${s.lock})` }} />
        </span>
        {flash && <span className="trk-flash" aria-hidden="true" />}
        {last !== null && <span className="trk-last" aria-live="polite">{t('minigame.tracking.last', { score: last })}</span>}
      </div>
      <StickArea padProps={stick.padProps} visual={stick.visual} hint={t('minigame.tracking.hint')} />
    </div>
  )
}
