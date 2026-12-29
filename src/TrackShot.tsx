import { useEffect, useMemo, useRef, useState } from 'react'
import { balance } from './data/balance'
import { finishTrack, hitRadius, makeTrackCourse, newTrack, occluded, sharpOf, shotScore, stepTrack, subjectAt, takeShot, walkerAt } from './game/stickGames'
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
  // 장소 스킨의 이모지이다. 배경과 피사체는 서로 달라야 한다.
  scene?: string
  subject?: string
}

const B = balance.stick

// 추적 셔터. 움직이는 피사체를 스틱으로 조준한다. 정확히 겨누면 잠금이 차고 흐리던 피사체가 또렷해졌다 흐려졌다 한다.
// 가장 또렷할 때 셔터 단추를 눌러야 찍힌다. 행인이 지나가며 가린다. 사진은 세 장까지이고 가장 좋은 한 장이 점수이다.
export default function TrackShot({ rule, seed, help, scene = '🏞️', subject = '🐈' }: Props) {
  const fx = useMiniFx()
  const course = useMemo(() => makeTrackCourse(seed), [seed])
  const [init] = useState(newTrack)
  const sim = useRef(init)
  const [view, setView] = useState(init)
  const [flash, setFlash] = useState(false)
  const [last, setLast] = useState<{ score: number; good: boolean } | null>(null)
  const over = view.over || fx.expired
  const shoot = () => {
    if (sim.current.over) return
    const sc = shotScore(sim.current, course, help)
    sim.current = takeShot(sim.current, course, help)
    setView(sim.current)
    const good = sc >= B.tracking.goodScore
    setLast({ score: sc, good })
    setFlash(true)
    window.setTimeout(() => setFlash(false), 160)
    // 잘 찍힌 사진만 성공 표시를 낸다. 아무 데나 찍으면 실패 표시이다.
    fx.roundResult(good)
  }
  // 사진은 셔터 단추를 눌러야 찍힌다. 스틱은 조준만 맡는다.
  const stick = useStick({ radius: B.radius })
  useEffect(() => { fx.round(1, 1) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useSimLoop(!over, () => {
    const v = stick.value.current
    sim.current = stepTrack(sim.current, { x: v.x, y: v.y }, course, help)
  }, () => setView(sim.current))
  const s = view
  const score = finishTrack(s, course, help)
  useEffect(() => {
    if (!over) return
    fx.end(s.shots > 0, { text: withHelp(t('minigame.tracking.result', { shots: s.shots, score }), help), score })
  }, [over]) // eslint-disable-line react-hooks/exhaustive-deps
  const bg = scene === subject ? '🏞️' : scene
  const sub = subjectAt(course, s.t)
  const walker = walkerAt(course, s.t)
  const r = hitRadius(help)
  const blocked = occluded(course, s.t)
  const sharp = sharpOf(s)
  return (
    <div className="mini-game stick-game">
      <p className="mini-rule">{rule}</p>
      <p className="mini-marks" aria-live="polite">{t('minigame.tracking.status', { subject, shots: s.shots, max: B.tracking.maxShots, best: s.best })}</p>
      <div className="mini-timer" aria-hidden="true"><span style={{ width: `${Math.max(0, 1 - s.t / B.tracking.secs) * 100}%` }} /></div>
      <div className="stick-scene trk-scene" role="img" aria-label={t('minigame.tracking.scene_label')}>
        <span className="trk-bg" aria-hidden="true">{bg}</span>
        <span className="trk-target" style={{ left: `${sub.x * 100}%`, top: `${sub.y * 100}%` }} aria-hidden="true">{t('minigame.tracking.target')}</span>
        <span className="trk-subject" style={{ left: `${sub.x * 100}%`, top: `${sub.y * 100}%`, filter: `blur(${((1 - sharp) * 4).toFixed(1)}px)` }} aria-hidden="true">{subject}</span>
        <span className="trk-card" aria-hidden="true"><b>{subject}</b><i>{t('minigame.tracking.card')}</i></span>
        <span className="trk-walker" style={{ left: `${walker.x * 100}%`, top: `${walker.y * 100}%` }} aria-hidden="true">🚶</span>
        <span className="trk-aim" data-locked={s.lock >= 1 ? 'true' : 'false'} data-blocked={blocked ? 'true' : 'false'} style={{ left: `${s.aim.x * 100}%`, top: `${s.aim.y * 100}%`, width: `${r * 200}%`, height: 0, paddingBottom: `${r * 200}%`, borderWidth: `${2 + sharp * 4}px` }}>
          <i className="trk-lock" style={{ transform: `scale(${s.lock})` }} />
        </span>
        {s.lock >= 1 && <span className="trk-focus" aria-hidden="true"><i style={{ width: `${sharp * 100}%` }} /></span>}
        {flash && <span className="trk-flash" aria-hidden="true" />}
        {/* 좌하단은 가장 좋은 사진 점수를 지킨다. 색만 방금 찍은 사진이 잘 찍혔는지 알린다. */}
        {last !== null && <span className="trk-last" data-good={last.good ? 'true' : 'false'} aria-live="polite">{t('minigame.tracking.last', { score: s.best })}</span>}
      </div>
      <StickArea padProps={stick.padProps} visual={stick.visual} hint={t('minigame.tracking.hint')}>
        <button type="button" className="trk-shutter" data-ready={s.lock >= 1 ? 'true' : 'false'} aria-label={t('minigame.tracking.shutter')} data-track="track.shutter" onPointerDown={(e) => { e.stopPropagation(); shoot() }}>📷<small>{t('minigame.tracking.shutter')}</small></button>
      </StickArea>
    </div>
  )
}
